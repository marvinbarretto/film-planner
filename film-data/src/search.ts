import type { DatabaseSync } from 'node:sqlite'

/** "L.A. Confidential" is also "LA Confidential", and "Spider-Man" is also "SpiderMan". */
const squash = (text: string) => text.replace(/[.'’·-]/g, '')

/**
 * Two full-text indexes, one for titles and one for people. They ignore accents and match the
 * start of a word, so "amel" finds Amélie. `also` holds other ways someone might type the name.
 */
export function addSearch(db: DatabaseSync): void {
  db.function('squash', { deterministic: true }, text => squash(String(text ?? '')))
  const options = `tokenize = 'unicode61 remove_diacritics 2', prefix = '1 2 3'`
  db.exec(`
    BEGIN;
    DROP TABLE IF EXISTS title_search;
    DROP TABLE IF EXISTS person_search;
    CREATE VIRTUAL TABLE title_search USING fts5(name, also, title_id UNINDEXED, ${options});
    CREATE VIRTUAL TABLE person_search USING fts5(name, also, person_id UNINDEXED, weight UNINDEXED, ${options});

    INSERT INTO title_search (name, also, title_id)
      SELECT name, concat_ws(' ', squash(name), original_name, squash(original_name)), id FROM titles;

    -- Weight puts the Nolan you meant first: the votes on everything they made or had a main part in.
    INSERT INTO person_search (name, also, person_id, weight)
      SELECT p.name, squash(p.name), p.id, coalesce(sum(t.votes), 0)
      FROM people p
      LEFT JOIN credits c ON c.person_id = p.id AND (c.billing IS NULL OR c.billing < 5)
      LEFT JOIN titles t ON t.id = c.title_id
      GROUP BY p.id;
    COMMIT;
  `)
}
