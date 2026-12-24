import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseTitle } from '../src/parse.ts'
import { film, person } from './fixtures.ts'

test('keeps the crew worth tapping through and drops the rest', () => {
  const title = parseTitle('movie', film(1, 'Blade Runner', {
    crew: [
      { ...person(1, 'Ridley Scott'), job: 'Director' },
      { ...person(2, 'Philip K. Dick'), job: 'Novel' },
      { ...person(3, 'A. Stunt'), job: 'Stunts' },
    ],
  }))
  assert.deepEqual(title.credits.map(c => [c.person.name, c.role]), [['Ridley Scott', 'director'], ['Philip K. Dick', 'author']])
})

test('one person can hold two roles, but each role only once', () => {
  const title = parseTitle('movie', film(1, 'Clerks', {
    cast: [{ ...person(1, 'Kevin Smith'), character: 'Silent Bob', order: 4 }],
    crew: [
      { ...person(1, 'Kevin Smith'), job: 'Director' },
      { ...person(1, 'Kevin Smith'), job: 'Writer' },
      { ...person(1, 'Kevin Smith'), job: 'Screenplay' },
    ],
  }))
  assert.deepEqual(title.credits.map(c => c.role), ['actor', 'director', 'writer'])
})

test('an actor playing two parts is one credit with both characters', () => {
  const title = parseTitle('movie', film(1, 'Dr. Strangelove', {
    cast: [
      { ...person(1, 'Peter Sellers'), character: 'Mandrake', order: 0 },
      { ...person(1, 'Peter Sellers'), character: 'Dr. Strangelove', order: 1 },
    ],
  }))
  assert.equal(title.credits.length, 1)
  assert.equal(title.credits[0]?.character, 'Mandrake / Dr. Strangelove')
})

test('reads a series: aggregate credits, creator, tv keywords, and no runtime from the finale', () => {
  const title = parseTitle('tv', {
    id: 1438, name: 'The Wire', first_air_date: '2002-06-02', runtime: undefined, episode_run_time: [],
    ...{ last_episode_to_air: { runtime: 93 } }, vote_count: 10, vote_average: 8.6,
    created_by: [person(1, 'David Simon')],
    aggregate_credits: {
      cast: [{ ...person(2, 'Dominic West'), roles: [{ character: 'Jimmy McNulty' }], order: 0 }],
      crew: [{ ...person(3, 'Ernest Dickerson'), jobs: [{ job: 'Director' }] }],
    },
    keywords: { results: [{ id: 5, name: 'baltimore' }] },
  })
  assert.equal(title.id, 'tv/1438')
  assert.equal(title.year, 2002)
  assert.equal(title.runtime, null)
  assert.deepEqual(title.keywords, [{ id: 5, name: 'baltimore' }])
  assert.deepEqual(title.credits.map(c => [c.person.name, c.role, c.character]), [
    ['Dominic West', 'actor', 'Jimmy McNulty'], ['David Simon', 'creator', null], ['Ernest Dickerson', 'director', null],
  ])
})

test('keeps free and paid services apart, and reads only the UK', () => {
  const title = parseTitle('movie', film(1, 'Children of Men', {}, {
    'watch/providers': { results: {
      GB: { link: 'x', flatrate: [{ provider_name: 'Netflix' }, { provider_name: 'BBC iPlayer' }], free: [{ provider_name: 'BBC iPlayer' }], rent: [{ provider_name: 'Apple TV' }] },
      US: { flatrate: [{ provider_name: 'Hulu' }] },
    } },
  }))
  assert.deepEqual(title.offers, [
    { service: 'Netflix', kind: 'subscription' }, { service: 'BBC iPlayer', kind: 'free' }, { service: 'Apple TV', kind: 'rent' },
  ])
})

test('unknown values become null, not zero or empty text', () => {
  const title = parseTitle('movie', { id: 1, title: 'Lost', release_date: '', runtime: 0, overview: '', vote_count: 0, vote_average: 0 })
  assert.deepEqual([title.year, title.runtime, title.overview, title.rating], [null, null, null, null])
})
