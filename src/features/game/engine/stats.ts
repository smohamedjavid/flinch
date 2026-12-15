import { CANDLE_MS, MIN_ROUNDS_FOR_REPORT } from './constants'
import type { Candle, RoundResult, Trade } from './types'

/** Sold, and the price was 20% higher within the next 5 candles. */
export function countSoldBottom(trades: Trade[], candles: Candle[]): number {
  let n = 0
  for (const t of trades) {
    const idx = Math.floor(t.sellMs / CANDLE_MS)
    const next = candles.slice(idx + 1, idx + 6)
    if (next.some((c) => c[1] >= t.sellPrice * 1.2)) n++
  }
  return n
}

const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

export interface BehaviourStats {
  rounds: number
  ready: boolean
  /** Seconds. */
  avgLossHoldSec: number | null
  avgWinHoldSec: number | null
  avgReentries: number
  avgResultBelowHalf: number | null
  roundsBelowHalf: number
  avgResultAboveDouble: number | null
  roundsAboveDouble: number
  soldBottom: number
}

/** Blind rounds are left out: the player could not see the chart, so holds and re-entries say nothing about habits. */
export function behaviourStats(allResults: RoundResult[]): BehaviourStats {
  const results = allResults.filter((r) => r.mode !== 'blind')
  const all = results.flatMap((r) => r.trades)
  const hold = (t: Trade) => (t.sellMs - t.buyMs) / 1000
  const below = results.filter((r) => r.endMultiple < 0.5)
  const above = results.filter((r) => r.endMultiple > 2)
  return {
    rounds: results.length,
    ready: results.length >= MIN_ROUNDS_FOR_REPORT,
    avgLossHoldSec: mean(all.filter((t) => t.pnlPct < 0).map(hold)),
    avgWinHoldSec: mean(all.filter((t) => t.pnlPct >= 0).map(hold)),
    avgReentries: mean(results.map((r) => Math.max(0, r.trades.length - 1))) ?? 0,
    avgResultBelowHalf: mean(below.map((r) => r.finalCash)),
    roundsBelowHalf: below.length,
    avgResultAboveDouble: mean(above.map((r) => r.finalCash)),
    roundsAboveDouble: above.length,
    soldBottom: results.reduce((a, r) => a + r.soldBottom, 0),
  }
}
