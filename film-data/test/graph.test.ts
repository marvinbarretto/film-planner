import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDb, titleSaver } from '../src/db.ts'
import { shortestPath } from '../src/graph.ts'
import { parseTitle } from '../src/parse.ts'
import { film, person } from './fixtures.ts'

const nolan = { ...person(1, 'Christopher Nolan'), job: 'Director' }
const pearce = (order: number) => ({ ...person(2, 'Guy Pearce'), order })

function graph(pearceBilling: number) {
  const db = createDb(':memory:')
  const save = titleSaver(db)
  save(parseTitle('movie', film(1, 'Interstellar', { crew: [nolan] })))
  save(parseTitle('movie', film(2, 'Memento', {
    crew: [nolan],
    cast: Array.from({ length: pearceBilling }, (_, i) => ({ ...person(100 + i, `Extra ${i}`), order: i })).concat(pearce(pearceBilling) as never),
  })))
  save(parseTitle('movie', film(3, 'L.A. Confidential', { cast: [pearce(0)] })))
  save(parseTitle('movie', film(4, 'Alone', {})))
  return db
}

test('walks from film to person to film', () => {
  const steps = shortestPath(graph(0), 'movie/1', 'movie/3')
  assert.deepEqual(steps?.map(s => s.name), ['Interstellar', 'Christopher Nolan', 'Memento', 'Guy Pearce', 'L.A. Confidential'])
})

test('ignores bit parts, and says so when there is no path', () => {
  assert.equal(shortestPath(graph(15), 'movie/1', 'movie/3'), null)
  assert.equal(shortestPath(graph(0), 'movie/1', 'movie/4'), null)
})
