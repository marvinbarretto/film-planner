import { readFileSync } from 'node:fs'
import type { Kind, TitleId } from './parse.ts'
import type { Tmdb } from './tmdb.ts'

export interface Wanted { kind: Kind; title: string; year: number }
export interface WatchlistEntry extends Wanted {
  /** Null until TMDb has matched it once. After that the id is the match, for good. */
  id: TitleId | null
  sheetTitles: string[]
}
export interface Watchlist {
  titles: WatchlistEntry[]
  /** Rows whose title is still in doubt. They stay out of the graph until someone settles them. */
  pending: { sheetTitle: string; candidates: Wanted[] }[]
}

export function readWatchlist(): Watchlist {
  return JSON.parse(readFileSync(new URL('../watchlist.json', import.meta.url), 'utf8'))
}

interface SearchResult {
  id: number
  title?: string; name?: string
  original_title?: string; original_name?: string
  release_date?: string; first_air_date?: string
}

const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/**
 * Finds a title's id, or null when nothing fits. The old app took the first search result
 * whatever it was, which is how The Wire became a 2021 film. This wants the same name, within a year.
 */
export async function findTitle(tmdb: Tmdb, wanted: Wanted): Promise<TitleId | null> {
  const found = await tmdb.get<{ results: SearchResult[] }>(`/search/${wanted.kind}`, { query: wanted.title })
  const match = found?.results.find(result => {
    const names = [result.title, result.name, result.original_title, result.original_name]
    const year = Number((result.release_date || result.first_air_date || '').slice(0, 4))
    return names.some(name => name && plain(name) === plain(wanted.title)) && Math.abs(year - wanted.year) <= 1
  })
  return match ? `${wanted.kind}/${match.id}` : null
}
