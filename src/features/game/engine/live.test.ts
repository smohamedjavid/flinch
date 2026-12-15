import { describe, expect, it } from 'vitest'

import { liveRows, parseLivePool } from './index'

const body = (price: string | null, liq: string | null, vol: string | null) => ({
  data: {
    attributes: {
      base_token_price_usd: price,
      reserve_in_usd: liq,
      volume_usd: { h24: vol },
    },
  },
})

describe('parseLivePool', () => {
  it('reads the fields of the pool endpoint', () => {
    const live = parseLivePool(body('0.0000128', '0.0017', '194830.2566'), 0.00000428)
    expect(live?.priceUsd).toBeCloseTo(0.0000128, 10)
    expect(live?.liquidityUsd).toBeCloseTo(0.0017, 6)
    expect(live?.volume24hUsd).toBeCloseTo(194830.2566, 3)
    expect(live?.multiple).toBeCloseTo(2.9907, 3)
  })

  it('has no multiple without the first price, but keeps liquidity and volume', () => {
    const live = parseLivePool(body('0.5', '1000', '20'))
    expect(live?.multiple).toBeNull()
    expect(live?.liquidityUsd).toBe(1000)
    expect(parseLivePool(body('0.5', '1000', '20'), 0)?.multiple).toBeNull()
    expect(parseLivePool(body('0.5', '1000', '20'), Number.NaN)?.multiple).toBeNull()
  })

  it('has no multiple when the price is missing or zero', () => {
    expect(parseLivePool(body(null, '10', '10'), 1)?.multiple).toBeNull()
    expect(parseLivePool(body('0', '10', '10'), 1)?.multiple).toBeNull()
  })

  it('returns null for anything that is not the response', () => {
    for (const bad of [
      null,
      undefined,
      5,
      'x',
      {},
      { data: {} },
      { errors: [{ status: '404' }] },
      body(null, null, null),
    ]) {
      expect(parseLivePool(bad, 1)).toBeNull()
    }
    expect(parseLivePool(body('abc', '-5', 'x'), 1)).toBeNull()
  })
})

describe('liveRows', () => {
  const at = Date.UTC(2026, 11, 15, 1, 23, 45)

  it('prints the multiple, liquidity, volume and the time', () => {
    const rows = liveRows({ priceUsd: 1, multiple: 1.04, liquidityUsd: 12_300, volume24hUsd: 44_000 }, at)
    expect(rows).toEqual({
      multiple: '×1.04',
      liquidity: '$12,300',
      volume: '$44,000',
      note: null,
      stamp: 'Live from the GeckoTerminal API at 01:23 UTC.',
    })
  })

  it('never prints zero liquidity as a known amount, and flags the disagreement', () => {
    const rows = liveRows({ priceUsd: 1, multiple: null, liquidityUsd: 0, volume24hUsd: 194_830 }, at)
    expect(rows.liquidity).toBe('none reported')
    expect(rows.multiple).toBeNull()
    expect(rows.note).toContain('do not agree')
    expect(rows.liquidity).not.toContain('$0')
  })
})
