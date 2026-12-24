import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import type { Title } from './parse.ts'

export function createDb(path: string): DatabaseSync {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'))
  return db
}

export function titleSaver(db: DatabaseSync): (title: Title) => void {
  const title = db.prepare(`INSERT INTO titles (id, kind, name, original_name, language, year, release_date, runtime,
      overview, rating, votes, poster_path, backdrop_path, trailer_key, imdb_id, wikidata_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
  const person = db.prepare('INSERT OR IGNORE INTO people (id, name, photo_path) VALUES (?, ?, ?)')
  const credit = db.prepare('INSERT INTO credits (title_id, person_id, role, character, billing) VALUES (?, ?, ?, ?, ?)')
  const genre = db.prepare('INSERT INTO title_genres (title_id, genre) VALUES (?, ?)')
  const keyword = db.prepare('INSERT OR IGNORE INTO keywords (id, name) VALUES (?, ?)')
  const titleKeyword = db.prepare('INSERT OR IGNORE INTO title_keywords (title_id, keyword_id) VALUES (?, ?)')
  const offer = db.prepare('INSERT INTO availability (title_id, service, kind) VALUES (?, ?, ?)')

  return t => {
    title.run(t.id, t.kind, t.name, t.originalName, t.language, t.year, t.releaseDate, t.runtime,
      t.overview, t.rating, t.votes, t.posterPath, t.backdropPath, t.trailerKey, t.imdbId, t.wikidataId)
    for (const c of t.credits) {
      person.run(c.person.id, c.person.name, c.person.photo)
      credit.run(t.id, c.person.id, c.role, c.character, c.billing)
    }
    for (const g of t.genres) genre.run(t.id, g)
    for (const k of t.keywords) {
      keyword.run(k.id, k.name)
      titleKeyword.run(t.id, k.id)
    }
    for (const o of t.offers) offer.run(t.id, o.service, o.kind)
  }
}
