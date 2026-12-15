import { parseLivePool } from '../game/engine/live'
import type { LivePool } from '../game/engine/live'

/** CoinGecko's public onchain host. No API key: it is keyless, and the app never holds a key. */
export const LIVE_HOST = 'https://api.geckoterminal.com/api/v2'
export const LIVE_TIMEOUT_MS = 6000
export const LIVE_TTL_MS = 5 * 60 * 1000

const POOL_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function poolUrl(pool: string): string {
  return `https://www.geckoterminal.com/solana/pools/${pool}`
}

export interface Live {
  data: LivePool
  fetchedAt: number
}

interface Options {
  fetchFn?: typeof fetch
  now?: () => number
  timeoutMs?: number
  ttlMs?: number
}

const cache = new Map<string, Live>()
const inflight = new Map<string, Promise<Live | null>>()

export function clearLiveCache() {
  cache.clear()
  inflight.clear()
}

async function load(pool: string, firstPriceUsd: number | undefined, o: Options): Promise<Live | null> {
  const fetchFn = o.fetchFn ?? fetch
  const now = o.now ?? Date.now
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), o.timeoutMs ?? LIVE_TIMEOUT_MS)
  try {
    const res = await fetchFn(`${LIVE_HOST}/networks/solana/pools/${pool}`, {
      headers: { accept: 'application/json' },
      signal: ctl.signal,
    })
    if (!res.ok) return null
    const data = parseLivePool(await res.json(), firstPriceUsd)
    return data ? { data, fetchedAt: now() } : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * The pool as it is right now, from one keyless call. Cached for 5 minutes per pool, and a call already on its
 * way is shared. Null on any failure (offline, timeout after 6 seconds, rate limit, odd response): the reveal
 * then keeps the baked numbers and says nothing. Failures are not cached.
 */
export async function fetchLivePool(pool: string, firstPriceUsd?: number, o: Options = {}): Promise<Live | null> {
  if (!POOL_RE.test(pool)) return null
  const now = (o.now ?? Date.now)()
  const hit = cache.get(pool)
  if (hit && now - hit.fetchedAt < (o.ttlMs ?? LIVE_TTL_MS)) return hit
  const pending = inflight.get(pool)
  if (pending) return pending
  const p = load(pool, firstPriceUsd, o).then((live) => {
    inflight.delete(pool)
    if (live) cache.set(pool, live)
    return live
  })
  inflight.set(pool, p)
  return p
}
