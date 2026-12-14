import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'

import {
  boardSeed,
  buildResult,
  buy,
  createWallet,
  decodeResult,
  encodeResult,
  finish,
  MAX_RESULT_BYTES,
  priceAt,
  replayCash,
  sell,
  sha256,
} from './index'
import type { Candle, Round } from './index'

const POOL = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU'

function makeRound(candles: Candle[]): Round {
  return {
    version: 1,
    pool: POOL,
    created: '2026-12-12T05:15:17Z',
    token: { name: 'Test', symbol: 'TST', address: 'addr' },
    dex: 'PumpSwap',
    candles,
    hour: { end: candles[59][3], high: 3, low: 0.4, volume_usd: 1, active_minutes: 60 },
    after: { h6: null, h24: null, h48: null, now: null },
    today: { checked: '2026-12-14T00:00:00Z', liquidity_usd: 6000, volume_24h_usd: 2000 },
  }
}

// A bumpy hour so every step price differs.
const candles: Candle[] = Array.from({ length: 60 }, (_, i) => {
  const o = 1 + Math.sin(i / 3) * 0.5
  const c = 1 + Math.sin((i + 1) / 3) * 0.5
  return [o, Math.max(o, c) * 1.07, Math.min(o, c) * 0.93, c, 10]
})
const round = makeRound(candles)

/** Plays a round the way use-round-run does: buy and sell at the price playing at that millisecond. */
function play(times: [number, number | null][]) {
  let w = createWallet()
  for (const [b, s] of times) {
    w = buy(w, priceAt(candles, b), b)
    if (s !== null) w = sell(w, priceAt(candles, s), s)
  }
  w = finish(w, priceAt(candles, 60_000), 60_000)
  return buildResult(round, w, { mode: 'daily', dateUtc: '2026-12-15', playedAt: 1 })
}

describe('canonical result string', () => {
  const sample = play([
    [1234, 5321],
    [9000, 17_777],
    [30_001, 41_250],
    [52_000, null],
  ])

  it('has a fixed, readable shape', () => {
    const text = encodeResult(sample)
    expect(text).toBe('flinch:1:2026-12-15:7xKXtg2C:d:ya.43t,6y0.dpt,n5d.vtu,144g.1aao')
  })

  it('round trips', () => {
    const decoded = decodeResult(encodeResult(sample))
    expect(decoded).toEqual({
      dateUtc: '2026-12-15',
      poolPrefix: '7xKXtg2C',
      mode: 'daily',
      trades: sample.trades.map((t) => ({ buyMs: t.buyMs, sellMs: t.sellMs })),
    })
  })

  it('writes a no-trade practice round', () => {
    const r = { ...play([]), mode: 'practice' as const }
    const text = encodeResult(r)
    expect(text).toBe('flinch:1:2026-12-15:7xKXtg2C:p:-')
    expect(decodeResult(text)?.trades).toEqual([])
  })

  it('recomputes the same final cash from the replay', () => {
    const decoded = decodeResult(encodeResult(sample))!
    expect(replayCash(round, decoded)).toBe(sample.finalCash)
    const none = decodeResult(encodeResult(play([])))!
    expect(replayCash(round, none)).toBe(100)
  })

  it('refuses a replay for another pool', () => {
    const decoded = decodeResult(encodeResult(sample))!
    expect(replayCash({ ...round, pool: 'Other111111111' }, decoded)).toBeNull()
  })

  it('returns null for malformed input and never throws', () => {
    const bad: unknown[] = [
      null,
      undefined,
      42,
      '',
      'hello',
      'flinch:2:2026-12-15:7xKXtg2C:d:-',
      'flinch:1:2026-13-15:7xKXtg2C:d:-',
      'flinch:1:2026-02-30:7xKXtg2C:d:-',
      'flinch:1:2026-12-15:7xKX-g2C:d:-',
      'flinch:1:2026-12-15:7xKXtg2C:x:-',
      'flinch:1:2026-12-15:7xKXtg2C:d:',
      'flinch:1:2026-12-15:7xKXtg2C:d:ya',
      'flinch:1:2026-12-15:7xKXtg2C:d:ya.43t.1',
      'flinch:1:2026-12-15:7xKXtg2C:d:43t.ya',
      'flinch:1:2026-12-15:7xKXtg2C:d:ya.43t,10.20',
      'flinch:1:2026-12-15:7xKXtg2C:d:0.zzzz',
      'flinch:1:2026-12-15:7xKXtg2C:d:YA.43T',
      'flinch:1:2026-12-15:7xKXtg2C:d:-:extra',
      'flinch:1:2026-12-15:7xKXtg2C:d:' + 'a.b,'.repeat(200) + 'a.b',
    ]
    for (const b of bad) expect(decodeResult(b)).toBeNull()
  })

  it('returns null when a round has too many trades to fit', () => {
    const times: [number, number][] = Array.from({ length: 50 }, (_, i) => [i * 1100 + 10, i * 1100 + 600])
    const big = play(times)
    expect(big.trades.length).toBe(50)
    expect(encodeResult(big)).toBeNull()
    const ok = play(times.slice(0, 30))
    const text = encodeResult(ok)!
    expect(text.length).toBeLessThanOrEqual(MAX_RESULT_BYTES)
    expect(replayCash(round, decodeResult(text)!)).toBe(ok.finalCash)
  })
})

describe('board key', () => {
  it('sha256 matches node crypto', () => {
    for (const s of ['', 'abc', 'flinch:board:v1:2026-12-15', 'x'.repeat(55), 'y'.repeat(64), 'z'.repeat(200)]) {
      const want = createHash('sha256').update(s).digest('hex')
      expect(Buffer.from(sha256(new TextEncoder().encode(s))).toString('hex')).toBe(want)
    }
  })
  it('seed is sha256 of the versioned day string', () => {
    const want = createHash('sha256').update('flinch:board:v1:2026-12-15').digest('hex')
    expect(Buffer.from(boardSeed('2026-12-15')).toString('hex')).toBe(want)
    expect(boardSeed('2026-12-16')).not.toEqual(boardSeed('2026-12-15'))
  })
})
