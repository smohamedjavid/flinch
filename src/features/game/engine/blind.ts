import { CANDLE_MS, ROUND_CANDLES, STEP_MS } from './constants'
import { priceAt } from './playback'
import type { Candle } from './types'

/**
 * Blind round: the price is felt, not seen. Price moves on a 250 ms step, so each step gets one vibration
 * pattern that has to fit inside it.
 *
 *   rise  short, crisp taps. More taps for a bigger step.
 *   fall  one long buzz. Longer for a bigger step.
 *   flat  nothing.
 *   a step of more than 10% is unmistakable: seven taps packed into the whole step, or a buzz that fills it.
 *
 * A pattern is in the format of react-native's Vibration.vibrate on Android: [wait, on, off, on, ...].
 */

export const STEPS_PER_CANDLE = CANDLE_MS / STEP_MS
export const ROUND_STEPS = ROUND_CANDLES * STEPS_PER_CANDLE

/** A step smaller than this is silence. */
export const FLAT_BELOW = 0.005
/** A step bigger than this is the unmistakable one. */
export const BIG_STEP = 0.1

export const TAP_MS = 15
export const TAP_GAP_MS = 22
/** Upper edge of each size band, as a fraction. Index = band. The last band is anything above BIG_STEP. */
const BAND_EDGES = [0.01, 0.03, 0.06, BIG_STEP]
/** Taps for a rise in each band, small to big. */
export const RISE_TAPS = [1, 2, 3, 4, 7]
/** Buzz length in ms for a fall in each band, small to big. */
export const FALL_BUZZ_MS = [40, 80, 120, 160, 240]

export type FeelKind = 'flat' | 'rise' | 'fall'

export interface Feel {
  kind: FeelKind
  /** 0 (smallest felt step) to 4 (more than 10%). -1 for flat. */
  band: number
  big: boolean
  pattern: number[]
}

const FLAT: Feel = { kind: 'flat', band: -1, big: false, pattern: [] }

/** Size band of a step of this size (a fraction, always positive). */
function bandOf(size: number): number {
  if (size > BIG_STEP + 1e-9) return BAND_EDGES.length
  const i = BAND_EDGES.findIndex((edge) => size <= edge + 1e-9)
  return i === -1 ? BAND_EDGES.length : i
}

export function risePattern(taps: number): number[] {
  const out = [0]
  for (let i = 0; i < taps; i++) out.push(TAP_MS, ...(i < taps - 1 ? [TAP_GAP_MS] : []))
  return out
}

/** What a move from one price to the next feels like. Prices are multiples of the first price. */
export function feelStep(from: number, to: number): Feel {
  if (!(from > 0) || !(to > 0)) return FLAT
  const change = to / from - 1
  const size = Math.abs(change)
  if (size < FLAT_BELOW) return FLAT
  const band = bandOf(size)
  const big = band === BAND_EDGES.length
  if (change > 0) return { kind: 'rise', band, big, pattern: risePattern(RISE_TAPS[band]) }
  return { kind: 'fall', band, big, pattern: [0, FALL_BUZZ_MS[band]] }
}

/** Index of the 250 ms step playing at this elapsed time, 0 to 239. */
export function stepIndexAt(elapsedMs: number): number {
  const i = Math.floor(Math.max(elapsedMs, 0) / STEP_MS)
  return Math.min(i, ROUND_STEPS - 1)
}

/** The feel of one step of a round: the move from the price before it to the price in it. The first step is flat. */
export function feelAtStep(candles: Candle[], step: number): Feel {
  if (step <= 0 || step >= ROUND_STEPS) return FLAT
  return feelStep(priceAt(candles, (step - 1) * STEP_MS), priceAt(candles, step * STEP_MS))
}

/** How long a pattern runs, in ms. */
export function patternMs(pattern: number[]): number {
  return pattern.reduce((a, b) => a + b, 0)
}

/** Played when the round ends: three even pulses, unlike any step. */
export const ROUND_OVER_PATTERN = [0, 90, 80, 90, 80, 90]
