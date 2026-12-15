import { beforeEach, describe, expect, it, vi } from 'vitest'

import { clearLiveCache, fetchLivePool, LIVE_HOST, LIVE_TTL_MS, poolUrl } from './live-pool'

const POOL = '4ad99mqnBBwKFvDZgsmmWNzv4rFELheV1RFHwFwSp8JM'
const okBody = {
  data: {
    attributes: {
      base_token_price_usd: '0.00001284',
      reserve_in_usd: '5000',
      volume_usd: { h24: '194830.25' },
    },
  },
}
const respond = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 429, json: async () => body }) as Response

beforeEach(() => clearLiveCache())

describe('fetchLivePool', () => {
  it('makes one keyless call to the public onchain host and computes the multiple', async () => {
    const fetchFn = vi.fn(async () => respond(okBody))
    const live = await fetchLivePool(POOL, 0.00000428, { fetchFn: fetchFn as never, now: () => 1000 })
    expect(fetchFn).toHaveBeenCalledTimes(1)
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(`${LIVE_HOST}/networks/solana/pools/${POOL}`)
    expect(url.startsWith('https://api.geckoterminal.com/api/v2/')).toBe(true)
    expect(JSON.stringify(init)).not.toMatch(/x-cg|api[-_]?key/i)
    expect(live?.fetchedAt).toBe(1000)
    expect(live?.data.multiple).toBeCloseTo(3, 1)
  })

  it('caches per pool for 5 minutes', async () => {
    const fetchFn = vi.fn(async () => respond(okBody))
    let t = 0
    const o = { fetchFn: fetchFn as never, now: () => t }
    await fetchLivePool(POOL, 1, o)
    t = LIVE_TTL_MS - 1
    await fetchLivePool(POOL, 1, o)
    expect(fetchFn).toHaveBeenCalledTimes(1)
    t = LIVE_TTL_MS + 1
    await fetchLivePool(POOL, 1, o)
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  it('shares a call that is already on its way', async () => {
    const fetchFn = vi.fn(async () => respond(okBody))
    const o = { fetchFn: fetchFn as never }
    await Promise.all([fetchLivePool(POOL, 1, o), fetchLivePool(POOL, 1, o)])
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  it('returns null and does not cache a failure', async () => {
    const fail = vi.fn(async () => respond({}, false))
    expect(await fetchLivePool(POOL, 1, { fetchFn: fail as never })).toBeNull()
    const offline = vi.fn(async () => {
      throw new TypeError('Network request failed')
    })
    expect(await fetchLivePool(POOL, 1, { fetchFn: offline as never })).toBeNull()
    const junk = vi.fn(async () => respond({ nothing: true }))
    expect(await fetchLivePool(POOL, 1, { fetchFn: junk as never })).toBeNull()
    const ok = vi.fn(async () => respond(okBody))
    expect(await fetchLivePool(POOL, 1, { fetchFn: ok as never })).not.toBeNull()
    expect(ok).toHaveBeenCalledTimes(1)
  })

  it('gives up after the timeout', async () => {
    const hang = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_res, rej) => {
          init.signal?.addEventListener('abort', () => rej(new Error('aborted')))
        }),
    )
    const started = Date.now()
    const live = await fetchLivePool(POOL, 1, { fetchFn: hang as never, timeoutMs: 30 })
    expect(live).toBeNull()
    expect(Date.now() - started).toBeLessThan(1000)
  })

  it('does not call out for something that is not a pool address', async () => {
    const fetchFn = vi.fn(async () => respond(okBody))
    expect(await fetchLivePool('../../x?y=1', 1, { fetchFn: fetchFn as never })).toBeNull()
    expect(fetchFn).not.toHaveBeenCalled()
  })
})

describe('poolUrl', () => {
  it('points at the pool page on GeckoTerminal', () => {
    expect(poolUrl(POOL)).toBe(`https://www.geckoterminal.com/solana/pools/${POOL}`)
  })
})
