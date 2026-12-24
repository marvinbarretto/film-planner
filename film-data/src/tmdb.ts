export interface TmdbOptions {
  /** TMDb's "API Read Access Token". Preferred: it travels in a header, so never in a URL or a log. */
  token?: string
  /** The older "API Key", which the weekly GitHub job already has. */
  apiKey?: string
  baseUrl?: string
  requestsPerSecond?: number
  maxAttempts?: number
  /** Injected by tests so retries don't really wait. */
  sleep?: (ms: number) => Promise<void>
}

export type Params = Record<string, string | number>

const realSleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

export class Tmdb {
  requests = 0
  #options: Required<Omit<TmdbOptions, 'token' | 'apiKey'>>
  #headers: Record<string, string> = {}
  #auth: Record<string, string> = {}
  #nextSlot = 0

  constructor({ token, apiKey, ...options }: TmdbOptions) {
    if (token) this.#headers = { authorization: `Bearer ${token}` }
    else if (apiKey) this.#auth = { api_key: apiKey }
    else throw new Error('Set TMDB_TOKEN or TMDB_API_KEY first')
    this.#options = {
      baseUrl: 'https://api.themoviedb.org/3',
      requestsPerSecond: 10,
      maxAttempts: 5,
      sleep: realSleep,
      ...options,
    }
  }

  /** Returns null for a 404. Any other failure is retried, then thrown: never swallowed into empty data. */
  async get<T>(path: string, params: Params = {}): Promise<T | null> {
    const { baseUrl, maxAttempts, sleep } = this.#options
    const query = new URLSearchParams(this.#auth)
    for (const [key, value] of Object.entries(params)) query.set(key, String(value))

    let problem = ''
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      await this.#takeSlot()
      this.requests++
      let waitMs = 1000 * 2 ** (attempt - 1)
      try {
        const response = await fetch(`${baseUrl}${path}?${query}`, {
          headers: this.#headers, signal: AbortSignal.timeout(20_000),
        })
        if (response.ok) return (await response.json()) as T
        if (response.status === 404) return null
        problem = `HTTP ${response.status}`
        if (response.status !== 429 && response.status < 500) break // a bad key won't get better
        const retryAfter = Number(response.headers.get('retry-after'))
        if (retryAfter > 0) waitMs = retryAfter * 1000
      } catch (error) {
        // Only the error's name: its message can hold the URL, and the URL holds the key.
        problem = error instanceof Error ? error.name : 'network error'
      }
      if (attempt < maxAttempts) await sleep(waitMs)
    }
    throw new Error(`TMDb ${path} failed: ${problem}`)
  }

  /** Spaces request starts evenly, however many callers are waiting. */
  async #takeSlot() {
    const now = Date.now()
    const slot = Math.max(now, this.#nextSlot)
    this.#nextSlot = slot + 1000 / this.#options.requestsPerSecond
    if (slot > now) await realSleep(slot - now)
  }
}

/** Runs `work` over every item, at most `size` at a time. */
export async function pool<T>(items: readonly T[], size: number, work: (item: T) => Promise<void>) {
  const queue = items.values()
  await Promise.all(Array.from({ length: size }, async () => {
    for (const item of queue) await work(item)
  }))
}
