import assert from 'node:assert/strict'
import { createServer, type RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test, type TestContext } from 'node:test'
import { pool, Tmdb } from '../src/tmdb.ts'
import { findTitle } from '../src/watchlist.ts'

async function serve(t: TestContext, listener: RequestListener) {
  const server = createServer(listener).listen(0)
  await new Promise(resolve => server.once('listening', resolve))
  t.after(() => server.close())
  const waits: number[] = []
  const tmdb = new Tmdb({
    apiKey: 'secret-key', baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requestsPerSecond: 1000, sleep: async ms => { waits.push(ms) },
  })
  return { tmdb, waits }
}

test('waits as long as a 429 asks, then succeeds', async t => {
  let calls = 0
  const { tmdb, waits } = await serve(t, (_, res) => {
    if (++calls === 1) res.writeHead(429, { 'retry-after': '3' }).end()
    else res.end('{"ok":true}')
  })
  assert.deepEqual(await tmdb.get('/movie/1'), { ok: true })
  assert.deepEqual(waits, [3000])
})

test('a 404 is null; a lasting failure throws and never shows the key', async t => {
  const { tmdb } = await serve(t, (req, res) => { res.writeHead(req.url?.startsWith('/gone') ? 404 : 500).end() })
  assert.equal(await tmdb.get('/gone'), null)
  await assert.rejects(tmdb.get('/movie/1'), (error: Error) => {
    assert.match(error.message, /\/movie\/1 failed: HTTP 500/)
    assert.doesNotMatch(error.message, /secret-key/)
    return true
  })
})

test('a network failure never shows the key', async () => {
  const tmdb = new Tmdb({ apiKey: 'secret-key', baseUrl: 'http://127.0.0.1:1', sleep: async () => {}, requestsPerSecond: 1000 })
  await assert.rejects(tmdb.get('/movie/1'), (error: Error) => !error.message.includes('secret-key'))
})

test('a bad key fails at once instead of retrying', async t => {
  let calls = 0
  const { tmdb } = await serve(t, (_, res) => { calls++; res.writeHead(401).end() })
  await assert.rejects(tmdb.get('/movie/1'))
  assert.equal(calls, 1)
})

test('a token goes in the header, not the URL', async t => {
  let seen: (string | undefined)[] = []
  const server = createServer((req, res) => { seen = [req.url, req.headers.authorization]; res.end('{}') }).listen(0)
  await new Promise(resolve => server.once('listening', resolve))
  t.after(() => server.close())
  await new Tmdb({ token: 'abc', baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }).get('/x', { page: 1 })
  assert.deepEqual(seen, ['/x?page=1', 'Bearer abc'])
})

test('requests are spaced out even when many callers ask at once', async t => {
  const { tmdb } = await serve(t, (_, res) => { res.end('{}') })
  const slow = new Tmdb({ apiKey: 'k', baseUrl: 'http://127.0.0.1:1', requestsPerSecond: 50, maxAttempts: 1 })
  const started = Date.now()
  await pool([1, 2, 3, 4, 5, 6], 6, async () => { await slow.get('/x').catch(() => {}) })
  assert.ok(Date.now() - started >= 95, 'six requests at 50 a second need five 20 ms gaps')
  assert.deepEqual(await tmdb.get('/x'), {})
})

test('matches by name and year, never just the first result', async t => {
  const { tmdb } = await serve(t, (_, res) => {
    res.end(JSON.stringify({ results: [
      { id: 1, name: 'Outside the Wire', first_air_date: '2021-01-15' },
      { id: 2, name: 'The Wire', first_air_date: '2021-01-01' },
      { id: 1438, name: 'The Wire', first_air_date: '2002-06-02' },
    ] }))
  })
  assert.equal(await findTitle(tmdb, { kind: 'tv', title: 'The Wire', year: 2002 }), 'tv/1438')
  assert.equal(await findTitle(tmdb, { kind: 'tv', title: 'The Wire', year: 1990 }), null)
})

test('accents, punctuation and original titles still match', async t => {
  const { tmdb } = await serve(t, (_, res) => {
    res.end(JSON.stringify({ results: [{ id: 7, title: 'Blue Is the Warmest Colour', original_title: "La Vie d'Adèle", release_date: '2013-10-09' }] }))
  })
  assert.equal(await findTitle(tmdb, { kind: 'movie', title: "La vie d'Adele", year: 2013 }), 'movie/7')
})
