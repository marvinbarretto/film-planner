// npm run path -- "Interstellar" "L.A. Confidential"
import { DatabaseSync } from 'node:sqlite'
import { shortestPath } from './graph.ts'

const [from, to] = process.argv.slice(2)
if (!from || !to) {
  console.error('Usage: npm run path -- "One title" "Another title"')
  process.exit(1)
}
const db = new DatabaseSync(new URL('../out/films.db', import.meta.url).pathname, { readOnly: true })

function findId(name: string): string {
  const row = db.prepare('SELECT id FROM titles WHERE name = ? COLLATE NOCASE ORDER BY votes DESC').get(name)
  if (!row) {
    console.error(`No title called "${name}"`)
    process.exit(1)
  }
  return row.id as string
}

const steps = shortestPath(db, findId(from), findId(to))
console.log(steps ? steps.map(step => step.name).join(' → ') : 'No path between them')
