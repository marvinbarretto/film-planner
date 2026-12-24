const NO_AVAILABILITY = { providers: [], prime: false, free_any: false }

// Year from the sheet, else from TMDb's release date. Null when neither is known.
export function filmYear(film) {
  if (/^\d{4}/.test(film.year || '')) return film.year.slice(0, 4)
  return film.release_date ? film.release_date.slice(0, 4) : null
}

// Identity for de-duplicating. Films TMDb couldn't match all have a null tmdb_id,
// so they fall back to their title; otherwise they would collapse into one film.
export function filmKey(film) {
  return film.tmdb_id ?? `unmatched:${film.title.trim().toLowerCase()}`
}

export function filmAvailability(film, country) {
  return film.availability?.[country] || NO_AVAILABILITY
}

export function matchesSearch(film, query) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return [
    film.title,
    film.suggested_by,
    film.director,
    film.collection_meta?.director, // Criterion films only carry it here
    ...(film.cast || []),
    ...(film.genres || [])
  ].some(value => value?.toLowerCase().includes(needle))
}
