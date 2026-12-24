// Adds the search index to a films.db that is already built. A full build does this itself.
import { DatabaseSync } from 'node:sqlite'
import { addSearch } from './search.ts'

const db = new DatabaseSync(new URL('../out/films.db', import.meta.url).pathname)
addSearch(db)
db.exec('VACUUM')
db.close()
