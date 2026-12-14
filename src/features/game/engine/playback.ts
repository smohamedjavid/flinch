import { CANDLE_MS, ROUND_CANDLES, ROUND_MS, STEP_MS } from './constants'
import type { Candle } from './types'

/** The four prices a candle visits, in order: open, low, high, close when it closed up, otherwise open, high, low, close. */
export function candleWaypoints(c: Candle): [number, number, number, number] {
  const [open, high, low, close] = c
  return close >= open ? [open, low, high, close] : [open, high, low, close]
}

/** Index of the candle playing at this elapsed time, clamped to the round. */
export function candleIndexAt(elapsedMs: number): number {
  const i = Math.floor(elapsedMs / CANDLE_MS)
  return Math.min(Math.max(i, 0), ROUND_CANDLES - 1)
}

/** Price at an elapsed time. Each candle is four equal 250 ms steps, each holding one waypoint. */
export function priceAt(candles: Candle[], elapsedMs: number): number {
  if (elapsedMs >= ROUND_MS) return candles[candles.length - 1][3]
  const ms = Math.max(elapsedMs, 0)
  const i = candleIndexAt(ms)
  const step = Math.min(3, Math.floor((ms - i * CANDLE_MS) / STEP_MS))
  return candleWaypoints(candles[i])[step]
}

export interface PathPoint {
  t: number
  price: number
}

/** The price line up to an elapsed time: one point at the start of every step, plus the live point. */
export function pathUpTo(candles: Candle[], elapsedMs: number): PathPoint[] {
  const end = Math.min(Math.max(elapsedMs, 0), ROUND_MS)
  const out: PathPoint[] = []
  for (let t = 0; t <= end && t < ROUND_MS; t += STEP_MS) {
    out.push({ t, price: priceAt(candles, t) })
  }
  const last = out[out.length - 1]
  if (!last || last.t < end) out.push({ t: end, price: priceAt(candles, end) })
  return out
}

/** Percent move of a candle, open to close, as a fraction. */
export function candleMove(c: Candle): number {
  return c[0] === 0 ? 0 : c[3] / c[0] - 1
}

/** A candle that moved more than 10% either way. */
export function isBigMove(c: Candle): boolean {
  return Math.abs(candleMove(c)) > 0.1 + 1e-9
}
