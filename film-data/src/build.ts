import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createDb, titleSaver } from './db.ts'
import { APPEND, parseTitle, type Kind, type RawTitle, type TitleId } from './parse.ts'
import { writeReport } from './report.ts'
import { addSearch } from './search.ts'
import { pool, Tmdb } from './tmdb.ts'
import { findTitle, readWatchlist } from './watchlist.ts'

// TMDb's discover list stops at page 500, 20 titles a page: the 10,000 most-voted films.
const MOVIE_PAGES = Number(process.env.MOVIE_PAGES ?? 500)
const TV_PAGES = Number(process.env.TV_PAGES ?? 50)
const MIN_VOTES_IN_FILMOGRAPHY = 20
const MAX_FAILED_SHARE = 0.01
const CONCURRENCY = 20
const OUT = new URL('../out/', import.meta.url).pathname

const tmdb = new Tmdb({ token: process.env.TMDB_TOKEN, apiKey: process.env.TMDB_API_KEY })
const watchlist = readWatchlist()

mkdirSync(OUT, { recursive: true })
rmSync(`${OUT}films.partial.db`, { force: true })
const db = createDb(`${OUT}films.partial.db`)
const save = titleSaver(db)
const attempted = new Set<TitleId>()
const missing: TitleId[] = []
const failed: string[] = []

async function fetchTitles(label: string, ids: Iterable<TitleId>) {
  const todo = [...new Set(ids)].filter(id => !attempted.has(id))
  const started = Date.now()
  let done = 0
  db.exec('BEGIN')
  await pool(todo, CONCURRENCY, async id => {
    attempted.add(id)
    try {
      const kind = id.split('/')[0] as Kind
      const raw = await tmdb.get<RawTitle>(`/${id}`, { append_to_response: APPEND[kind], language: 'en-US' })
      if (raw) save(parseTitle(kind, raw))
      else missing.push(id)
    } catch (error) {
      failed.push(`${id}: ${error instanceof Error ? error.message : error}`)
    }
    if (++done % 1000 === 0) console.log(`  ${done} of ${todo.length}`)
  })
  db.exec('COMMIT')
  console.log(`${label}: ${todo.length} titles in ${Math.round((Date.now() - started) / 1000)}s`)
}

// Pass 1: the best-known films and series, whole cast and key crew.
async function popular(kind: Kind, pages: number): Promise<TitleId[]> {
  const ids: TitleId[] = []
  await pool(Array.from({ length: pages }, (_, i) => i + 1), CONCURRENCY, async page => {
    const answer = await tmdb.get<{ results: { id: number }[] }>(`/discover/${kind}`, {
      sort_by: 'vote_count.desc', include_adult: 'false', page,
    })
    for (const result of answer?.results ?? []) ids.push(`${kind}/${result.id}`)
  })
  return ids
}
await fetchTitles('Pass 1, films', await popular('movie', MOVIE_PAGES))
await fetchTitles('Pass 1, series', await popular('tv', TV_PAGES))
const inPass1 = new Set(attempted)

// Pass 2: fill the gaps. First the watchlist titles too obscure for pass 1...
const newIds: { title: string; id: TitleId }[] = []
const unmatched: string[] = []
const wanted: TitleId[] = []
for (const entry of watchlist.titles) {
  const id = entry.id ?? await findTitle(tmdb, entry)
  if (id) wanted.push(id)
  else unmatched.push(`${entry.title} (${entry.year}, ${entry.kind})`)
  if (id && !entry.id) newIds.push({ title: entry.title, id })
}
await fetchTitles('Pass 2, watchlist', wanted)
const watch = db.prepare('INSERT OR IGNORE INTO watchlist (title_id) SELECT id FROM titles WHERE id = ?')
for (const id of wanted) watch.run(id)

// ...then everything else directed by the people who directed them.
const directors = db.prepare(`SELECT DISTINCT person_id AS id FROM credits
  JOIN watchlist USING (title_id) JOIN titles ON titles.id = title_id
  WHERE role = 'director' AND kind = 'movie'`).all() as { id: number }[]
const filmographies: TitleId[] = []
await pool(directors, CONCURRENCY, async ({ id }) => {
  const answer = await tmdb.get<{ crew: { id: number; job: string; vote_count: number }[] }>(`/person/${id}/movie_credits`)
  for (const film of answer?.crew ?? []) {
    if (film.job === 'Director' && film.vote_count >= MIN_VOTES_IN_FILMOGRAPHY) filmographies.push(`movie/${film.id}`)
  }
})
await fetchTitles('Pass 2, filmographies', filmographies)

// A half-empty graph looks just like films that have gone, so fail loudly instead of publishing one.
if (failed.length > attempted.size * MAX_FAILED_SHARE) {
  console.error(`${failed.length} of ${attempted.size} titles failed, for example:\n${failed.slice(0, 5).join('\n')}`)
  process.exit(1)
}

const setMeta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)')
setMeta.run('built_at', new Date().toISOString())
setMeta.run('source', 'TMDb (themoviedb.org); where to watch by JustWatch')
addSearch(db)
db.exec('ANALYZE; VACUUM')

const report = writeReport(db, {
  requests: tmdb.requests,
  pass1: inPass1.size,
  pass2: attempted.size - inPass1.size,
  missing, failed, newIds, unmatched,
  pending: watchlist.pending.map(row => row.sheetTitle),
  watchlist: watchlist.titles,
})
db.close()
renameSync(`${OUT}films.partial.db`, `${OUT}films.db`)
writeFileSync(`${OUT}report.md`, report)
console.log(`\n${report}`)
