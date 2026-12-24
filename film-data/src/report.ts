import type { DatabaseSync } from 'node:sqlite'
import { shortestPath } from './graph.ts'
import type { TitleId } from './parse.ts'
import type { WatchlistEntry } from './watchlist.ts'

export interface BuildFacts {
  requests: number
  pass1: number
  pass2: number
  missing: TitleId[]
  failed: string[]
  newIds: { title: string; id: TitleId }[]
  unmatched: string[]
  pending: string[]
  watchlist: WatchlistEntry[]
}

// What counts as a gap, and the test for it.
const GAPS: [label: string, sql: string][] = [
  ['No director or creator', "NOT EXISTS (SELECT 1 FROM credits WHERE title_id = t.id AND role IN ('director', 'creator'))"],
  ['No cast', "NOT EXISTS (SELECT 1 FROM credits WHERE title_id = t.id AND role = 'actor')"],
  ['No keywords', 'NOT EXISTS (SELECT 1 FROM title_keywords WHERE title_id = t.id)'],
  ['No overview', 'overview IS NULL'],
  ['No runtime', 'runtime IS NULL'],
  ['No poster', 'poster_path IS NULL'],
  ['No trailer', 'trailer_key IS NULL'],
  ['No IMDb id (joins MovieLens)', 'imdb_id IS NULL'],
  ['No Wikidata id', 'wikidata_id IS NULL'],
  ['Nowhere to watch in the UK', 'NOT EXISTS (SELECT 1 FROM availability WHERE title_id = t.id)'],
]

const SAMPLE_PATHS = [['Interstellar', 'L.A. Confidential'], ['The Wire', 'Trainspotting'], ['Paris, Texas', 'Clerks']] as const

export function writeReport(db: DatabaseSync, facts: BuildFacts): string {
  const number = (sql: string, ...params: (string | number)[]) => Number(Object.values(db.prepare(sql).get(...params) ?? { n: 0 })[0])
  const all = <T>(sql: string) => db.prepare(sql).all() as T[]
  const share = (part: number, whole: number) => `${part.toLocaleString('en-GB')} (${whole ? Math.round((part / whole) * 100) : 0}%)`
  const n = (value: number) => value.toLocaleString('en-GB')

  const titles = number('SELECT count(*) FROM titles')
  const listed = number('SELECT count(*) FROM watchlist')
  const megabytes = (number('PRAGMA page_count') * number('PRAGMA page_size')) / 1e6

  const reach = all<{ name: string; taps: number }>(`
    SELECT name, (
      SELECT count(DISTINCT there.title_id) FROM credits here JOIN credits there USING (person_id)
      WHERE here.title_id = t.id AND there.title_id <> t.id
        AND coalesce(here.billing, 0) <= 9 AND coalesce(there.billing, 0) <= 9
    ) AS taps
    FROM watchlist JOIN titles t ON t.id = title_id ORDER BY taps`)
  const deadEnds = reach.filter(title => title.taps === 0)

  const lines = [
    '# Film graph build',
    '',
    `${n(facts.requests)} TMDb requests. Pass 1 asked for ${n(facts.pass1)} titles, pass 2 for ${n(facts.pass2)} more. `
      + `${facts.failed.length} failed and ${facts.missing.length} no longer exist. The file is ${megabytes.toFixed(0)} MB.`,
    '',
    '| What | Count |', '|---|---|',
    `| Films | ${n(number("SELECT count(*) FROM titles WHERE kind = 'movie'"))} |`,
    `| Series | ${n(number("SELECT count(*) FROM titles WHERE kind = 'tv'"))} |`,
    `| People | ${n(number('SELECT count(*) FROM people'))} |`,
    `| People linking two or more titles | ${n(number('SELECT count(*) FROM (SELECT 1 FROM credits GROUP BY person_id HAVING count(DISTINCT title_id) > 1)'))} |`,
    `| Credits | ${n(number('SELECT count(*) FROM credits'))} |`,
    `| Keywords on two or more titles | ${n(number('SELECT count(*) FROM (SELECT 1 FROM title_keywords GROUP BY keyword_id HAVING count(*) > 1)'))} |`,
    '',
    '## The watchlist in the graph',
    '',
    `${listed} titles. ${deadEnds.length} are dead ends. `
      + `The middle one has ${n(reach[Math.floor(reach.length / 2)]?.taps ?? 0)} other titles one person away (director, writer, key crew or top-10 cast).`,
    '',
    `Least connected: ${reach.slice(0, 12).map(title => `${title.name} (${title.taps})`).join(', ')}`,
    '',
    ...SAMPLE_PATHS.flatMap(([from, to]) => {
      const id = (name: string) => db.prepare('SELECT id FROM titles WHERE name = ? ORDER BY votes DESC').get(name)?.id as string | undefined
      const [a, b] = [id(from), id(to)]
      const path = a && b ? shortestPath(db, a, b) : null
      return path ? [`- ${path.map(step => step.name).join(' → ')}`] : [`- No path from ${from} to ${to}`]
    }),
    '',
    '## Gaps',
    '',
    '| Gap | Whole graph | Watchlist |', '|---|---|---|',
    ...GAPS.map(([label, sql]) => `| ${label} | ${share(number(`SELECT count(*) FROM titles t WHERE ${sql}`), titles)} `
      + `| ${share(number(`SELECT count(*) FROM titles t JOIN watchlist ON title_id = t.id WHERE ${sql}`), listed)} |`),
    '',
    '## Watchlist matches to check',
    '',
    'Stored id → what TMDb calls it, where the name or year differs from ours:',
    '',
    ...facts.watchlist.flatMap(entry => {
      const id = entry.id ?? facts.newIds.find(found => found.title === entry.title)?.id
      const row = id && db.prepare('SELECT name, year FROM titles WHERE id = ?').get(id) as { name: string; year: number } | undefined
      if (!row) return []
      return row.name === entry.title && row.year === entry.year ? [] : [`- ${entry.title} (${entry.year}) → ${id} ${row.name} (${row.year})`]
    }),
    '',
    `New ids to save in watchlist.json: ${facts.newIds.map(({ title, id }) => `${title} = ${id}`).join('; ') || 'none'}`,
    '',
    `No confident match: ${facts.unmatched.join('; ') || 'none'}`,
    '',
    `Waiting for an answer: ${facts.pending.join('; ') || 'none'}`,
  ]
  if (facts.failed.length) lines.push('', '## Failed', '', ...facts.failed.slice(0, 20).map(line => `- ${line}`))
  return `${lines.join('\n')}\n`
}
