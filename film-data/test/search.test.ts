import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDb, titleSaver } from '../src/db.ts'
import { parseTitle } from '../src/parse.ts'
import { addSearch } from '../src/search.ts'
import { film, person } from './fixtures.ts'

test('finds names without their accents, dots or hyphens, and ranks people by what they made', () => {
  const db = createDb(':memory:')
  const save = titleSaver(db)
  const crew = [{ ...person(1, 'Christopher Nolan'), job: 'Director' }]
  save(parseTitle('movie', film(1, 'Amélie', { crew }, { vote_count: 9000 })))
  save(parseTitle('movie', film(2, 'L.A. Confidential')))
  save(parseTitle('movie', film(3, 'Spider-Man', { cast: [{ ...person(2, 'Nolan North'), order: 40 }] })))
  addSearch(db)
  addSearch(db) // running it again replaces the index
  const titles = (match: string) =>
    db.prepare('SELECT name FROM title_search WHERE title_search MATCH ?').all(match).map(row => row.name)
  assert.deepEqual(titles('"amel"*'), ['Amélie'])
  assert.deepEqual(titles('"la"* "conf"*'), ['L.A. Confidential'])
  assert.deepEqual(titles('"spiderman"*'), ['Spider-Man'])
  assert.deepEqual(
    db.prepare('SELECT name FROM person_search WHERE person_search MATCH ? ORDER BY weight DESC').all('"nolan"*').map(row => row.name),
    ['Christopher Nolan', 'Nolan North'])
})
