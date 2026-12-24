import type { DatabaseSync } from 'node:sqlite'

/** A step is a title or a person; credits join one to the other. */
export type Step = { type: 'title'; id: string; name: string } | { type: 'person'; id: number; name: string }

/**
 * The fewest taps from one title to another, going title → person → title.
 * `maxBilling` ignores bit parts, so the links are ones people would recognise.
 */
export function shortestPath(db: DatabaseSync, from: string, to: string, maxBilling = 9): Step[] | null {
  const worthATap = '(billing IS NULL OR billing <= ?)'
  const peopleOf = db.prepare(`SELECT DISTINCT person_id AS id FROM credits WHERE title_id = ? AND ${worthATap}`)
  const titlesOf = db.prepare(`SELECT DISTINCT title_id AS id FROM credits WHERE person_id = ? AND ${worthATap}`)
  const cameFrom = new Map<string | number, string | number | null>([[from, null]])
  let edge: (string | number)[] = [from]

  while (edge.length > 0 && !cameFrom.has(to)) {
    const next: (string | number)[] = []
    for (const node of edge) {
      const links = (typeof node === 'string' ? peopleOf : titlesOf).all(node, maxBilling) as { id: string | number }[]
      for (const { id } of links) {
        if (cameFrom.has(id)) continue
        cameFrom.set(id, node)
        next.push(id)
      }
    }
    edge = next
  }
  if (!cameFrom.has(to)) return null

  const titleName = db.prepare('SELECT name FROM titles WHERE id = ?')
  const personName = db.prepare('SELECT name FROM people WHERE id = ?')
  const steps: Step[] = []
  for (let node: string | number | null | undefined = to; node != null; node = cameFrom.get(node)) {
    steps.unshift(typeof node === 'string'
      ? { type: 'title', id: node, name: (titleName.get(node) as { name: string }).name }
      : { type: 'person', id: node, name: (personName.get(node) as { name: string }).name })
  }
  return steps
}
