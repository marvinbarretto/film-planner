export type Kind = 'movie' | 'tv'
export type TitleId = `${Kind}/${number}`
export type Role =
  | 'actor' | 'director' | 'creator' | 'writer' | 'author'
  | 'cinematographer' | 'composer' | 'editor' | 'designer' | 'producer'
export type OfferKind = 'subscription' | 'free' | 'ads' | 'rent' | 'buy'

export interface Person { id: number; name: string; photo: string | null }
export interface Credit { person: Person; role: Role; character: string | null; billing: number | null }

export interface Title {
  id: TitleId
  kind: Kind
  name: string
  originalName: string | null
  language: string | null
  year: number | null
  releaseDate: string | null
  runtime: number | null
  overview: string | null
  rating: number | null
  votes: number
  posterPath: string | null
  backdropPath: string | null
  trailerKey: string | null
  imdbId: string | null
  wikidataId: string | null
  genres: string[]
  keywords: { id: number; name: string }[]
  credits: Credit[]
  offers: { service: string; kind: OfferKind }[]
}

// The crew jobs worth tapping through. TMDb lists hundreds; a stunt driver link is noise.
const ROLE_BY_JOB: Record<string, Role> = {
  'Director': 'director',
  'Screenplay': 'writer', 'Writer': 'writer', 'Story': 'writer', 'Teleplay': 'writer', 'Co-Writer': 'writer',
  'Novel': 'author', 'Book': 'author', 'Short Story': 'author', 'Comic Book': 'author',
  'Graphic Novel': 'author', 'Theatre Play': 'author', 'Author': 'author',
  'Director of Photography': 'cinematographer',
  'Original Music Composer': 'composer', 'Music': 'composer',
  'Editor': 'editor',
  'Production Design': 'designer',
  'Producer': 'producer',
}

// Long-running series credit thousands of guests; keep the ones people would recognise it by.
const MAX_TV_CAST = 50

const OFFER_KINDS: Record<string, OfferKind> = {
  flatrate: 'subscription', free: 'free', ads: 'ads', rent: 'rent', buy: 'buy',
}

interface RawPerson { id: number; name: string; profile_path?: string | null }
interface RawCast extends RawPerson { character?: string; roles?: { character?: string }[]; order?: number }
interface RawCrew extends RawPerson { job?: string; jobs?: { job: string }[] }

/** The parts of TMDb's /movie/{id} and /tv/{id} answers that we read. */
export interface RawTitle {
  id: number
  title?: string; name?: string
  original_title?: string; original_name?: string
  original_language?: string
  release_date?: string; first_air_date?: string
  runtime?: number | null; episode_run_time?: number[]
  overview?: string
  vote_average?: number; vote_count?: number
  poster_path?: string | null; backdrop_path?: string | null
  genres?: { name: string }[]
  created_by?: RawPerson[]
  credits?: { cast?: RawCast[]; crew?: RawCrew[] }
  aggregate_credits?: { cast?: RawCast[]; crew?: RawCrew[] }
  keywords?: { keywords?: { id: number; name: string }[]; results?: { id: number; name: string }[] }
  external_ids?: { imdb_id?: string | null; wikidata_id?: string | null }
  videos?: { results?: { site: string; type: string; key: string }[] }
  'watch/providers'?: { results?: Record<string, Record<string, unknown>> }
}

export const APPEND: Record<Kind, string> = {
  movie: 'credits,keywords,external_ids,videos,watch/providers',
  tv: 'aggregate_credits,keywords,external_ids,videos,watch/providers',
}

export function parseTitle(kind: Kind, raw: RawTitle): Title {
  const releaseDate = raw.release_date || raw.first_air_date || null
  const videos = raw.videos?.results?.filter(v => v.site === 'YouTube') ?? []
  const trailer = videos.find(v => v.type === 'Trailer') ?? videos.find(v => v.type === 'Teaser')
  return {
    id: `${kind}/${raw.id}`,
    kind,
    name: raw.title ?? raw.name ?? '',
    originalName: raw.original_title ?? raw.original_name ?? null,
    language: raw.original_language ?? null,
    year: releaseDate ? Number(releaseDate.slice(0, 4)) : null,
    releaseDate,
    // TMDb writes an unknown runtime as 0. For many series it knows only the last episode's, and finales
    // run long (94 minutes for The Wire), so those stay unknown.
    runtime: raw.runtime || raw.episode_run_time?.[0] || null,
    overview: raw.overview || null,
    rating: raw.vote_count ? raw.vote_average ?? null : null,
    votes: raw.vote_count ?? 0,
    posterPath: raw.poster_path ?? null,
    backdropPath: raw.backdrop_path ?? null,
    trailerKey: trailer?.key ?? null,
    imdbId: raw.external_ids?.imdb_id || null,
    wikidataId: raw.external_ids?.wikidata_id || null,
    genres: [...new Set(raw.genres?.map(g => g.name))],
    keywords: raw.keywords?.keywords ?? raw.keywords?.results ?? [],
    credits: parseCredits(kind, raw),
    offers: parseOffers(raw, 'GB'),
  }
}

function parseCredits(kind: Kind, raw: RawTitle): Credit[] {
  // Series credits sit under a different key, with one entry per person across all episodes.
  const source = raw.aggregate_credits ?? raw.credits
  // One credit per person and role: an actor playing two parts is still one link.
  const credits = new Map<string, Credit>()
  const add = (raw: RawPerson, role: Role, character: string | null = null, billing: number | null = null) => {
    const existing = credits.get(`${raw.id}:${role}`)
    if (!existing) {
      const person = { id: raw.id, name: raw.name, photo: raw.profile_path ?? null }
      credits.set(`${raw.id}:${role}`, { person, role, character, billing })
    } else if (character && existing.character !== character) {
      existing.character = existing.character ? `${existing.character} / ${character}` : character
    }
  }

  const cast = [...(source?.cast ?? [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
  for (const [billing, member] of (kind === 'tv' ? cast.slice(0, MAX_TV_CAST) : cast).entries()) {
    const character = member.character || member.roles?.map(r => r.character).filter(Boolean).join(' / ')
    add(member, 'actor', character || null, billing)
  }
  for (const member of raw.created_by ?? []) add(member, 'creator')
  for (const member of source?.crew ?? []) {
    for (const job of member.jobs?.map(j => j.job) ?? [member.job ?? '']) {
      const role = ROLE_BY_JOB[job]
      if (role) add(member, role)
    }
  }
  return [...credits.values()]
}

// JustWatch often files iPlayer under subscriptions.
const ALWAYS_FREE = new Set(['BBC iPlayer'])

function parseOffers(raw: RawTitle, country: string): Title['offers'] {
  const offers = raw['watch/providers']?.results?.[country] ?? {}
  const found = new Map<string, Title['offers'][number]>()
  for (const [key, kind] of Object.entries(OFFER_KINDS)) {
    for (const { provider_name: service } of (offers[key] ?? []) as { provider_name: string }[]) {
      const offer = { service, kind: ALWAYS_FREE.has(service) ? 'free' as const : kind }
      found.set(`${service}:${offer.kind}`, offer)
    }
  }
  return [...found.values()]
}
