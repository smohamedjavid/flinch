import { ROUND_MS } from './constants'
import { priceAt } from './playback'
import { buildResult } from './result'
import type { Round, RoundResult } from './types'
import { buy, createWallet, sell } from './wallet'

/**
 * Canonical result string: a replay, not a claim.
 *
 *   flinch:1:<YYYY-MM-DD>:<pool prefix, 8 chars>:<d|p>:<trades>
 *
 * <trades> is "-" for no trades, else "buy.sell" pairs joined by ",", each time in whole
 * milliseconds from the start of the round, written in base 36. Anyone with the public round
 * data can recompute the final cash with replayCash().
 */
export const RESULT_PREFIX = 'flinch'
export const RESULT_VERSION = '1'
/** Longest canonical string accepted, in bytes (the string is ASCII only). */
export const MAX_RESULT_BYTES = 400
export const POOL_PREFIX_LENGTH = 8

export interface DecodedResult {
  dateUtc: string
  /** First 8 characters of the pool address. */
  poolPrefix: string
  mode: 'daily' | 'practice'
  trades: { buyMs: number; sellMs: number }[]
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const POOL_RE = /^[0-9A-Za-z]{1,8}$/
const TIME_RE = /^[0-9a-z]{1,4}$/

function isValidDate(d: string): boolean {
  if (!DATE_RE.test(d)) return false
  const ms = Date.parse(`${d}T00:00:00Z`)
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === d
}

/** Trades must sit inside the round, in order, and not overlap. */
function validTrades(trades: { buyMs: number; sellMs: number }[]): boolean {
  let last = 0
  for (const t of trades) {
    if (!Number.isInteger(t.buyMs) || !Number.isInteger(t.sellMs)) return false
    if (t.buyMs < last || t.sellMs < t.buyMs || t.sellMs > ROUND_MS) return false
    last = t.sellMs
  }
  return true
}

/** The canonical string for a result, or null when it cannot be written (too many trades, odd pool id). */
export function encodeResult(result: Pick<RoundResult, 'dateUtc' | 'pool' | 'mode' | 'trades'>): string | null {
  const poolPrefix = result.pool.slice(0, POOL_PREFIX_LENGTH)
  if (!POOL_RE.test(poolPrefix) || !isValidDate(result.dateUtc)) return null
  // Price only changes on 250 ms steps, so dropping fractions of a millisecond never changes the replay.
  const trades = result.trades.map((t) => ({ buyMs: Math.floor(t.buyMs), sellMs: Math.floor(t.sellMs) }))
  if (!validTrades(trades)) return null
  const body =
    trades.length === 0 ? '-' : trades.map((t) => `${t.buyMs.toString(36)}.${t.sellMs.toString(36)}`).join(',')
  const text = [
    RESULT_PREFIX,
    RESULT_VERSION,
    result.dateUtc,
    poolPrefix,
    result.mode === 'daily' ? 'd' : 'p',
    body,
  ].join(':')
  return text.length <= MAX_RESULT_BYTES ? text : null
}

/** Parses a canonical string. Returns null on anything malformed; never throws. */
export function decodeResult(text: unknown): DecodedResult | null {
  try {
    if (typeof text !== 'string' || text.length > MAX_RESULT_BYTES) return null
    const parts = text.split(':')
    if (parts.length !== 6) return null
    const [prefix, version, dateUtc, poolPrefix, mode, body] = parts
    if (prefix !== RESULT_PREFIX || version !== RESULT_VERSION) return null
    if (!isValidDate(dateUtc) || !POOL_RE.test(poolPrefix)) return null
    if (mode !== 'd' && mode !== 'p') return null
    const trades: DecodedResult['trades'] = []
    if (body !== '-') {
      for (const pair of body.split(',')) {
        const [b, s, extra] = pair.split('.')
        if (extra !== undefined || !TIME_RE.test(b ?? '') || !TIME_RE.test(s ?? '')) return null
        trades.push({ buyMs: parseInt(b, 36), sellMs: parseInt(s, 36) })
      }
    }
    if (!validTrades(trades)) return null
    return { dateUtc, poolPrefix, mode: mode === 'd' ? 'daily' : 'practice', trades }
  } catch {
    return null
  }
}

/**
 * Recomputes final cash from a decoded replay with the game's own rules: each buy and sell at the
 * price playing at that moment, anything still held sold at the end. Null when the replay is for another pool.
 */
export function replayCash(round: Round, decoded: DecodedResult): number | null {
  if (!round.pool.startsWith(decoded.poolPrefix)) return null
  let w = createWallet()
  for (const t of decoded.trades) {
    w = buy(w, priceAt(round.candles, t.buyMs), t.buyMs)
    w = sell(w, priceAt(round.candles, t.sellMs), t.sellMs)
  }
  return buildResult(round, w, { mode: decoded.mode, dateUtc: decoded.dateUtc, playedAt: 0 }).finalCash
}
