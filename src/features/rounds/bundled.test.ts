import { describe, expect, it } from 'vitest'

import { decodeResult, encodeResult, pickDaily, replayCash, ROUND_MS } from '../game/engine'
import type { Round } from '../game/engine'
import bundle from './bundled/rounds.json'

const rounds = bundle.rounds as unknown as Round[]
const daily = bundle.daily as Record<string, string>

function play(round: Round, trades: { buyMs: number; sellMs: number }[]) {
  const text = encodeResult({ dateUtc: '2026-12-15', pool: round.pool, mode: 'practice', trades: trades as never })
  const decoded = decodeResult(text)
  if (!decoded) throw new Error(`could not encode ${round.pool}`)
  return replayCash(round, decoded)
}

describe('every bundled round', () => {
  it('has 60 candles with positive prices and high at or above low', () => {
    for (const r of rounds) {
      expect(r.candles.length, r.pool).toBe(60)
      for (const [o, h, l, c] of r.candles) {
        expect(Math.min(o, h, l, c), r.pool).toBeGreaterThan(0)
        expect(h, r.pool).toBeGreaterThanOrEqual(l)
      }
    }
  })

  it('gives a finite, non-negative result for holding the hour and for trading in and out', () => {
    const inAndOut = Array.from({ length: 10 }, (_, i) => ({ buyMs: i * 6000 + 500, sellMs: i * 6000 + 3500 }))
    for (const r of rounds) {
      for (const trades of [[{ buyMs: 0, sellMs: ROUND_MS }], inAndOut]) {
        const cash = play(r, trades)
        expect(cash, r.pool).not.toBeNull()
        expect(Number.isFinite(cash), r.pool).toBe(true)
        expect(cash as number, r.pool).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('has a first price in USD when it has one, and a base58 pool address the live call accepts', () => {
    for (const r of rounds) {
      if (r.first_price_usd !== undefined) {
        expect(Number.isFinite(r.first_price_usd), r.pool).toBe(true)
        expect(r.first_price_usd, r.pool).toBeGreaterThan(0)
      }
      expect(r.pool, r.pool).toMatch(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
    }
  })

  it('has unique pools, and unique 8-character prefixes for the board', () => {
    expect(new Set(rounds.map((r) => r.pool)).size).toBe(rounds.length)
    expect(new Set(rounds.map((r) => r.pool.slice(0, 8))).size).toBe(rounds.length)
  })
})

describe('the daily map', () => {
  it('names a bundled round for each day and never repeats one', () => {
    const pools = rounds.map((r) => r.pool)
    const used = Object.values(daily)
    expect(new Set(used).size).toBe(used.length)
    for (const [date, pool] of Object.entries(daily)) {
      expect(pools, date).toContain(pool)
      expect(pickDaily(pools, daily, date)).toBe(pool)
    }
  })
})
