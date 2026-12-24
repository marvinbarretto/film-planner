import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

let db: DatabaseSync | undefined;

/** Opens the film graph on first use, read-only. film-data builds the file; nothing here writes to it. */
export function openDb(): DatabaseSync {
  if (db) return db;
  const path = resolve(/* turbopackIgnore: true */ process.env.FILMS_DB ?? "../film-data/out/films.db");
  if (!existsSync(path)) {
    throw new Error(`No film data at ${path}. Put films.db there, or build it: see film-data/README.md.`);
  }
  db = new DatabaseSync(path, { readOnly: true });
  return db;
}
