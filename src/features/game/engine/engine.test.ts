import { describe, expect, it } from 'vitest'

import {
  behaviourStats,
  buildResult,
  buy,
  candleIndexAt,
  chooseRound,
  countSoldBottom,
  createWallet,
  finish,
  heldLine,
  heldTheHour,
  holdGainPct,
  isAliveToday,
  isBigMove,
  pathUpTo,
  pickDaily,
  pickPractice,
  priceAt,
  revealSentence,
  sell,
  shareText,
  sparkline,
  utcDate,
} from './index'
import type { Candle, Round, RoundResult, Trade } from './index'

const flat = (p: number, vol = 100): Candle => [p, p, p, p, vol]

function makeRound(candles: Candle[], over: Partial<Round> = {}): Round {
  const end = candles[candles.length - 1][3]
  return {
    version: 1,
    pool: 'pool1',
    created: '2026-12-12T05:15:17Z',
    token: { name: 'Test', symbol: 'TST', address: 'addr' },
    dex: 'PumpSwap',
    candles,
    hour: {
      end,
      high: Math.max(...candles.map((c) => c[1])),
      low: Math.min(...candles.map((c) => c[2])),
      volume_usd: 1,
      active_minutes: 60,
    },
    after: { h6: null, h24: null, h48: null, now: null },
    today: { checked: '2026-12-14T00:00:00Z', liquidity_usd: 6000, volume_24h_usd: 2000 },
    ...over,
  }
}

const sixty = (c: Candle) => Array.from({ length: 60 }, () => c)

describe('playback', () => {
  const up: Candle = [1, 2, 0.5, 1.5, 10]
  const down: Candle = [1.5, 2, 0.5, 1, 10]
  const candles = [up, down, ...Array.from({ length: 58 }, () => flat(1))]

  it('walks open, low, high, close for an up candle in four 250 ms steps', () => {
    expect([0, 249, 250, 499, 500, 749, 750, 999].map((t) => priceAt(candles, t))).toEqual([
      1, 1, 0.5, 0.5, 2, 2, 1.5, 1.5,
    ])
  })
  it('walks open, high, low, close for a down candle', () => {
    expect([1000, 1250, 1500, 1750].map((t) => priceAt(candles, t))).toEqual([1.5, 2, 0.5, 1])
  })
  it('clamps before the start and after the end', () => {
    expect(priceAt(candles, -5)).toBe(1)
    expect(priceAt(candles, 60000)).toBe(1)
    expect(priceAt(candles, 99999)).toBe(1)
    expect(candleIndexAt(59999)).toBe(59)
    expect(candleIndexAt(61000)).toBe(59)
  })
  it('builds the line up to a time', () => {
    const p = pathUpTo(candles, 600)
    expect(p.map((x) => x.t)).toEqual([0, 250, 500, 600])
    expect(p[3].price).toBe(2)
  })
  it('flags candles that move more than 10%', () => {
    expect(isBigMove([1, 1.2, 1, 1.11, 0])).toBe(true)
    expect(isBigMove([1, 1.2, 0.8, 0.89, 0])).toBe(true)
    expect(isBigMove([1, 1.2, 0.8, 1.1, 0])).toBe(false)
  })
})

describe('wallet', () => {
  it('buys with all cash minus 1% and sells minus 1%', () => {
    let w = createWallet()
    w = buy(w, 2, 1000)
    expect(w.cash).toBe(0)
    expect(w.units).toBeCloseTo(49.5)
    w = sell(w, 4, 5000)
    expect(w.cash).toBeCloseTo(49.5 * 4 * 0.99)
    expect(w.trades).toHaveLength(1)
    expect(w.trades[0]).toMatchObject({ buyMs: 1000, sellMs: 5000, buyPrice: 2, sellPrice: 4 })
    expect(w.trades[0].pnlPct).toBeCloseTo(((49.5 * 4 * 0.99) / 100) * 100 - 100)
  })
  it('ignores a second buy and a sell while out', () => {
    const w = buy(createWallet(), 1, 0)
    expect(buy(w, 5, 100)).toBe(w)
    expect(sell(createWallet(), 1, 0).trades).toHaveLength(0)
  })
  it('allows re-entry with the proceeds', () => {
    let w = buy(createWallet(), 1, 0)
    w = sell(w, 1, 1000)
    expect(w.cash).toBeCloseTo(98.01)
    w = buy(w, 1, 2000)
    w = sell(w, 1, 3000)
    expect(w.cash).toBeCloseTo(100 * 0.99 ** 4)
    expect(w.trades).toHaveLength(2)
  })
  it('reports the live gain of a hold', () => {
    const w = buy(createWallet(), 1, 0)
    expect(holdGainPct(w, 1)).toBeCloseTo(-1.99)
    expect(holdGainPct(createWallet(), 1)).toBeNull()
  })
  it('sells at the last price when still holding at the end', () => {
    const w = finish(buy(createWallet(), 1, 0), 3, 60000)
    expect(w.openBuy).toBeNull()
    expect(w.trades[0]).toMatchObject({ sellMs: 60000, sellPrice: 3 })
    expect(w.cash).toBeCloseTo(100 * 0.99 * 3 * 0.99)
  })
})

describe('result', () => {
  const candles = [...Array.from({ length: 59 }, () => flat(1)), flat(2)]
  const round = makeRound(candles)
  it('auto-sells and compares against holding and never touching', () => {
    const w = buy(createWallet(), 1, 0)
    const r = buildResult(round, w, { mode: 'daily', dateUtc: '2026-12-14', playedAt: 1 })
    expect(r.trades).toHaveLength(1)
    expect(r.trades[0].sellMs).toBe(60000)
    expect(r.finalCash).toBeCloseTo(100 * 0.99 * 2 * 0.99)
    expect(r.heldHour).toBeCloseTo(100 * 2 * 0.99 * 0.99)
    expect(r.neverTouched).toBe(100)
    expect(r.token).toEqual({ name: 'Test', symbol: 'TST' })
  })
  it('heldTheHour takes both costs', () => {
    expect(heldTheHour(1)).toBeCloseTo(98.01)
    expect(heldTheHour(0.5)).toBeCloseTo(49.005)
  })
  it('a player who never bought ends with 100', () => {
    const r = buildResult(round, createWallet(), { mode: 'practice', dateUtc: '2026-12-14', playedAt: 1 })
    expect(r.finalCash).toBe(100)
    expect(r.trades).toEqual([])
  })
})

describe('behaviour stats', () => {
  const trade = (buyMs: number, sellMs: number, pnlPct: number): Trade => ({
    buyMs,
    sellMs,
    buyPrice: 1,
    sellPrice: 1,
    pnlPct,
  })
  const res = (over: Partial<RoundResult>): RoundResult => ({
    pool: 'p',
    mode: 'practice',
    dateUtc: '2026-12-14',
    playedAt: 0,
    finalCash: 100,
    trades: [],
    endMultiple: 1,
    heldHour: 98,
    neverTouched: 100,
    soldBottom: 0,
    token: { name: 'a', symbol: 'a' },
    ...over,
  })

  it('needs 3 rounds', () => {
    expect(behaviourStats(Array.from({ length: 2 }, () => res({}))).ready).toBe(false)
    expect(behaviourStats(Array.from({ length: 3 }, () => res({}))).ready).toBe(true)
  })
  it('averages hold time of losing and winning trades', () => {
    const s = behaviourStats([
      res({ trades: [trade(0, 4000, -5), trade(5000, 15000, 10)] }),
      res({ trades: [trade(0, 8000, -1), trade(10000, 12000, 3)] }),
    ])
    expect(s.avgLossHoldSec).toBe(6)
    expect(s.avgWinHoldSec).toBe(6)
  })
  it('gives null hold averages when there are none', () => {
    const s = behaviourStats([res({})])
    expect(s.avgLossHoldSec).toBeNull()
    expect(s.avgWinHoldSec).toBeNull()
  })
  it('averages re-entries per round', () => {
    const s = behaviourStats([
      res({ trades: [trade(0, 1, 1), trade(2, 3, 1), trade(4, 5, 1)] }),
      res({ trades: [trade(0, 1, 1)] }),
      res({}),
    ])
    expect(s.avgReentries).toBeCloseTo(2 / 3)
  })
  it('averages results on tokens that ended below 0.5 and above 2', () => {
    const s = behaviourStats([
      res({ endMultiple: 0.3, finalCash: 60 }),
      res({ endMultiple: 0.1, finalCash: 80 }),
      res({ endMultiple: 3, finalCash: 150 }),
      res({ endMultiple: 1, finalCash: 10 }),
    ])
    expect(s.avgResultBelowHalf).toBe(70)
    expect(s.roundsBelowHalf).toBe(2)
    expect(s.avgResultAboveDouble).toBe(150)
    expect(s.roundsAboveDouble).toBe(1)
  })
  it('counts sold the bottom: price 20% higher within the next 5 candles', () => {
    const candles: Candle[] = [
      ...Array.from({ length: 10 }, () => flat(1)),
      [1, 1.25, 1, 1.25, 1],
      ...Array.from({ length: 49 }, () => flat(1)),
    ]
    const hit: Trade = { buyMs: 0, sellMs: 7500, buyPrice: 1, sellPrice: 1, pnlPct: 0 } // candle 7; candle 10 is within 5
    const miss: Trade = { buyMs: 0, sellMs: 3000, buyPrice: 1, sellPrice: 1, pnlPct: 0 } // candle 3; next five are 4..8
    const late: Trade = { buyMs: 0, sellMs: 20000, buyPrice: 1, sellPrice: 1, pnlPct: 0 }
    expect(countSoldBottom([hit, miss, late], candles)).toBe(1)
  })
})

describe('reveal sentence', () => {
  const base = (): Candle[] => sixty([1, 1.1, 0.95, 1.05, 100])
  it('gave back from the high', () => {
    const c = base()
    c[10] = [1, 4, 1, 4, 100]
    c[59] = [1, 1, 0.76, 0.76, 100]
    expect(revealSentence(makeRound(c))).toBe('It gave back 81% from its high inside the first hour.')
  })
  it('trading dried up', () => {
    const c = sixty([1, 1.1, 0.95, 1.05, 100])
    for (let i = 45; i < 60; i++) c[i] = [1.05, 1.1, 1, 1.05, 9]
    for (let i = 0; i < 15; i++) c[i] = [1.05, 1.1, 1, 1.05, 100]
    expect(revealSentence(makeRound(c))).toBe(
      'Trading dried up: the last 15 minutes had 9% of the volume of the first 15.',
    )
  })
  it('never went below the start', () => {
    const c = sixty([1, 1.2, 1, 1.1, 100])
    expect(revealSentence(makeRound(c))).toBe('It never went below where it started.')
  })
  it('more than doubled', () => {
    const c = sixty([1, 2.3, 0.9, 2.2, 100])
    c[59] = [2.2, 2.4, 2.1, 2.2, 100]
    expect(revealSentence(makeRound(c))).toBe('It more than doubled: the hour ended at ×2.2.')
  })
  it('lost more than half', () => {
    const c = sixty([1, 1.0, 0.4, 0.45, 100])
    c[0] = [1, 1, 0.4, 0.45, 100]
    expect(revealSentence(makeRound(c))).toBe('It lost more than half: the hour ended at ×0.45.')
  })
  it('falls back to the plain range', () => {
    const c = sixty([1, 1.3, 0.8, 1.1, 100])
    expect(revealSentence(makeRound(c))).toBe('The hour ended at ×1.10, with a low of ×0.80 and a high of ×1.30.')
  })
  it('never gives advice', () => {
    expect(revealSentence(makeRound(base()))).not.toMatch(/should|buy|sell/i)
  })
})

describe('alive today', () => {
  const t = (l: number | null, v: number | null) => ({ checked: 'x', liquidity_usd: l, volume_24h_usd: v })
  it('needs liquidity of 5000 and volume of 1000', () => {
    expect(isAliveToday(t(5000, 1000))).toBe(true)
    expect(isAliveToday(t(4999, 1000))).toBe(false)
    expect(isAliveToday(t(5000, 999))).toBe(false)
    expect(isAliveToday(t(null, null))).toBe(false)
  })
})

describe('share text', () => {
  it('makes a 20 character sparkline and held line without a token name', () => {
    const candles: Candle[] = Array.from({ length: 60 }, (_, i) => flat(1 + i))
    const s = sparkline(candles)
    expect(s).toHaveLength(20)
    expect(s[0]).toBe('▁')
    expect(s[19]).toBe('█')
    const trades: Trade[] = [{ buyMs: 0, sellMs: 6000, buyPrice: 1, sellPrice: 2, pnlPct: 1 }]
    expect(heldLine(trades)).toBe('▔▔' + ' '.repeat(18))
    const text = shareText({ dateUtc: '2026-12-14', candles, trades, finalCash: 143.2, heldHour: 36.4 })
    const lines = text.split('\n')
    expect(lines[0]).toBe('Flinch · 14 Dec')
    expect(lines[3]).toBe('$100 → $143 · held the hour: $36')
    expect(text).not.toContain('Test')
  })
})

describe('daily and practice picks', () => {
  const pools = ['c', 'a', 'b']
  it('uses the named pool, else a stable hash pick', () => {
    expect(pickDaily(pools, { '2026-12-14': 'b' }, '2026-12-14')).toBe('b')
    const a = pickDaily(pools, undefined, '2026-12-14')
    expect(a).toBe(pickDaily(['a', 'b', 'c'], {}, '2026-12-14'))
    expect(pools).toContain(a)
    expect(pickDaily(pools, { '2026-12-14': 'zzz' }, '2026-12-14')).toBe(a)
    expect(pickDaily([], undefined, '2026-12-14')).toBeNull()
  })
  it('practice skips recent rounds when it can', () => {
    for (let i = 0; i < 20; i++) expect(pickPractice(pools, ['a', 'b'], () => i / 20)).toBe('c')
    expect(pickPractice(['a'], ['a'])).toBe('a')
  })
  it('practice never draws an excluded pool, such as the daily one', () => {
    for (let i = 0; i < 30; i++) expect(pickPractice(pools, [], () => i / 30, ['b'])).not.toBe('b')
    expect(pickPractice(['a'], [], Math.random, ['a'])).toBeNull()
    expect(pickPractice(['a', 'b'], ['b'], () => 0, ['a'])).toBe('b')
  })
  it('chooses the daily pool for daily, and anything but it for practice and blind', () => {
    const daily = { '2026-12-15': 'b' }
    const now = Date.UTC(2026, 11, 15, 1, 0)
    expect(chooseRound({ mode: 'daily', pools, daily, playedPools: [], nowMs: now })).toEqual({
      pool: 'b',
      dateUtc: '2026-12-15',
    })
    for (const mode of ['practice', 'blind'] as const) {
      for (let i = 0; i < 30; i++) {
        const got = chooseRound({ mode, pools, daily, playedPools: [], nowMs: now, rand: () => i / 30 })
        expect(got.pool).not.toBe('b')
        expect(got.dateUtc).toBe('2026-12-15')
      }
    }
  })
  it('stamps the day the round was chosen, even a second before midnight', () => {
    const late = Date.UTC(2026, 11, 15, 23, 59, 59)
    const got = chooseRound({
      mode: 'daily',
      pools,
      daily: { '2026-12-15': 'a', '2026-12-16': 'b' },
      playedPools: [],
      nowMs: late,
    })
    expect(got).toEqual({ pool: 'a', dateUtc: '2026-12-15' })
  })
  it('formats UTC dates', () => {
    expect(utcDate(Date.UTC(2026, 11, 14, 23, 59))).toBe('2026-12-14')
  })
})

describe('stat sentences', () => {
  const stats = (over = {}) => ({
    rounds: 12,
    ready: true,
    avgLossHoldSec: 14.25,
    avgWinHoldSec: 6,
    avgReentries: 1.3,
    avgResultBelowHalf: 62,
    roundsBelowHalf: 4,
    avgResultAboveDouble: null,
    roundsAboveDouble: 0,
    soldBottom: 1,
    ...over,
  })
  it('is empty before 3 rounds and counts progress', async () => {
    const { statSentences, progressLine } = await import('./index')
    expect(statSentences(stats({ ready: false }))).toEqual([])
    expect(progressLine(2)).toBe('2 of 3 rounds so far')
    expect(progressLine(9)).toBe('3 of 3 rounds so far')
  })
  it('is ready from the third round, and says it gets sharper', async () => {
    const { behaviourStats, reportNote } = await import('./index')
    const r = (mode: RoundResult['mode']) =>
      ({ mode, trades: [], endMultiple: 1, finalCash: 100, soldBottom: 0 }) as unknown as RoundResult
    expect(behaviourStats([r('daily'), r('practice')]).ready).toBe(false)
    expect(behaviourStats([r('daily'), r('practice'), r('practice')]).ready).toBe(true)
    expect(reportNote(1)).toBe('The report shows up at 3 and gets sharper with more rounds.')
    expect(reportNote(5)).toBe('Based on 5 rounds. It gets sharper with more rounds.')
  })
  it('leaves blind rounds out of the report', async () => {
    const { behaviourStats } = await import('./index')
    const r = (mode: RoundResult['mode']) =>
      ({ mode, trades: [], endMultiple: 1, finalCash: 100, soldBottom: 0 }) as unknown as RoundResult
    const s = behaviourStats([r('blind'), r('blind'), r('blind'), r('daily')])
    expect(s.rounds).toBe(1)
    expect(s.ready).toBe(false)
  })
  it('gives one sentence per stat with its number', async () => {
    const { statSentences } = await import('./index')
    const s = statSentences(stats())
    expect(s).toHaveLength(5)
    expect(s[0]).toContain('14.3 seconds')
    expect(s[2]).toContain('$62')
    expect(s[3]).toContain('No token')
    expect(s[4]).toContain('1 time:')
  })
})
