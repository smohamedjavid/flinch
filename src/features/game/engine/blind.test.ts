import { describe, expect, it } from 'vitest'

import {
  FALL_BUZZ_MS,
  feelAtStep,
  feelStep,
  patternMs,
  RISE_TAPS,
  ROUND_OVER_PATTERN,
  ROUND_STEPS,
  STEP_MS,
  stepIndexAt,
  TAP_GAP_MS,
  TAP_MS,
} from './index'
import type { Candle } from './index'

const taps = (pattern: number[]) => pattern.filter((_, i) => i % 2 === 1).length

describe('feelStep', () => {
  it('is silent when the price is flat', () => {
    expect(feelStep(1, 1).pattern).toEqual([])
    expect(feelStep(1, 1.004).kind).toBe('flat')
    expect(feelStep(1, 0.996).kind).toBe('flat')
    expect(feelStep(0, 1).kind).toBe('flat')
  })

  it('makes a rise short taps, with more taps for a bigger rise', () => {
    const sizes = [1.008, 1.02, 1.05, 1.08, 1.5]
    const counts = sizes.map((to) => taps(feelStep(1, to).pattern))
    expect(counts).toEqual(RISE_TAPS)
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThan(counts[i - 1])
    for (const to of sizes) {
      const f = feelStep(1, to)
      expect(f.kind).toBe('rise')
      expect(f.pattern[0]).toBe(0)
      expect(f.pattern.filter((_, i) => i % 2 === 1).every((ms) => ms === TAP_MS)).toBe(true)
      expect(f.pattern.filter((_, i) => i % 2 === 0 && i > 0).every((ms) => ms === TAP_GAP_MS)).toBe(true)
    }
  })

  it('makes a fall one long buzz, longer for a bigger fall', () => {
    const sizes = [0.992, 0.98, 0.95, 0.92, 0.6]
    const buzzes = sizes.map((to) => feelStep(1, to).pattern)
    expect(buzzes.map((p) => p.length)).toEqual([2, 2, 2, 2, 2])
    expect(buzzes.map((p) => p[1])).toEqual(FALL_BUZZ_MS)
    for (let i = 1; i < buzzes.length; i++) expect(buzzes[i][1]).toBeGreaterThan(buzzes[i - 1][1])
    // Even the smallest fall is longer than a single tap, so the two cannot be mixed up.
    expect(FALL_BUZZ_MS[0]).toBeGreaterThan(TAP_MS * 2)
  })

  it('makes a move of more than 10% unmistakable, and exactly 10% not', () => {
    expect(feelStep(1, 1.1).big).toBe(false)
    expect(feelStep(1, 0.9).big).toBe(false)
    const up = feelStep(1, 1.11)
    const down = feelStep(1, 0.89)
    expect(up.big && down.big).toBe(true)
    expect(taps(up.pattern)).toBe(RISE_TAPS[RISE_TAPS.length - 1])
    expect(down.pattern[1]).toBe(FALL_BUZZ_MS[FALL_BUZZ_MS.length - 1])
    expect(down.pattern[1]).toBeGreaterThan(FALL_BUZZ_MS[3] + 50)
  })

  it('keeps every pattern inside the 250 ms step it describes', () => {
    for (const to of [1.006, 1.02, 1.05, 1.08, 1.12, 2, 50, 0.994, 0.98, 0.95, 0.92, 0.8, 0.01]) {
      expect(patternMs(feelStep(1, to).pattern)).toBeLessThanOrEqual(STEP_MS)
    }
  })

  it('tells a rise from a fall by its shape, never by size alone', () => {
    for (const size of [0.01, 0.02, 0.05, 0.08, 0.3]) {
      const rise = feelStep(1, 1 + size)
      const fall = feelStep(1, 1 - size)
      expect(taps(rise.pattern)).toBeGreaterThan(1 - 1)
      expect(taps(fall.pattern)).toBe(1)
      expect(rise.pattern).not.toEqual(fall.pattern)
    }
    // The smallest rise is one tap, the smallest fall is one longer pulse.
    expect(feelStep(1, 1.007).pattern).toEqual([0, TAP_MS])
    expect(feelStep(1, 0.993).pattern).toEqual([0, FALL_BUZZ_MS[0]])
  })

  it('has a round-over pattern unlike any step', () => {
    for (const to of [1.02, 1.5, 0.98, 0.5]) expect(feelStep(1, to).pattern).not.toEqual(ROUND_OVER_PATTERN)
    expect(taps(ROUND_OVER_PATTERN)).toBe(3)
  })
})

describe('feelAtStep', () => {
  const flat = (p: number): Candle => [p, p, p, p, 1]
  // Up candle: open 1, low 0.85, high 1.3, close 1.2 gives steps 1 -> 0.85 -> 1.3 -> 1.2.
  const candles: Candle[] = [[1, 1.3, 0.85, 1.2, 10], ...Array.from({ length: 59 }, () => flat(1.2))]

  it('counts 240 steps, 4 per candle', () => {
    expect(ROUND_STEPS).toBe(240)
    expect(stepIndexAt(0)).toBe(0)
    expect(stepIndexAt(249)).toBe(0)
    expect(stepIndexAt(250)).toBe(1)
    expect(stepIndexAt(59_999)).toBe(239)
    expect(stepIndexAt(60_000)).toBe(239)
  })

  it('feels the move into each step from the price before it', () => {
    expect(feelAtStep(candles, 0).kind).toBe('flat')
    const low = feelAtStep(candles, 1)
    expect(low.kind).toBe('fall')
    expect(low.big).toBe(true)
    const high = feelAtStep(candles, 2)
    expect(high.kind).toBe('rise')
    expect(high.big).toBe(true)
    const close = feelAtStep(candles, 3)
    expect(close.kind).toBe('fall')
    expect(close.big).toBe(false)
    expect(feelAtStep(candles, 4).kind).toBe('flat')
    expect(feelAtStep(candles, 240).kind).toBe('flat')
  })

  it('is silent for a round that never moves', () => {
    const still = Array.from({ length: 60 }, () => flat(1))
    for (let s = 0; s < ROUND_STEPS; s++) expect(feelAtStep(still, s).pattern).toEqual([])
  })
})
