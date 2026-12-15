import { FEE_RATE, ROUND_MS, START_CASH } from './constants'
import { countSoldBottom } from './stats'
import type { Candle, Round, RoundMode, RoundResult } from './types'
import type { WalletState } from './wallet'
import { finish } from './wallet'

/** "Held the whole hour": 100 x hour.end, minus the two 1% costs. */
export function heldTheHour(hourEnd: number): number {
  return START_CASH * hourEnd * (1 - FEE_RATE) * (1 - FEE_RATE)
}

/** "Never touched it": the starting cash. */
export function neverTouched(): number {
  return START_CASH
}

export function buildResult(
  round: Round,
  wallet: WalletState,
  meta: { mode: RoundMode; dateUtc: string; playedAt: number },
): RoundResult {
  const candles: Candle[] = round.candles
  const done = finish(wallet, candles[candles.length - 1][3], ROUND_MS)
  return {
    pool: round.pool,
    mode: meta.mode,
    dateUtc: meta.dateUtc,
    playedAt: meta.playedAt,
    finalCash: done.cash,
    trades: done.trades,
    endMultiple: round.hour.end,
    heldHour: heldTheHour(round.hour.end),
    neverTouched: neverTouched(),
    soldBottom: countSoldBottom(done.trades, candles),
    token: { name: round.token.name, symbol: round.token.symbol },
  }
}
