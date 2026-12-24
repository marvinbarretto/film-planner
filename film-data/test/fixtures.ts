import type { RawTitle } from '../src/parse.ts'

export const person = (id: number, name: string) => ({ id, name, profile_path: null })

export function film(id: number, title: string, credits: RawTitle['credits'] = {}, extra: Partial<RawTitle> = {}): RawTitle {
  return { id, title, release_date: '2000-01-01', vote_count: 100, vote_average: 7, credits, ...extra }
}
