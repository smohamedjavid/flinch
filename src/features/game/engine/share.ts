import { CANDLE_MS, ROUND_CANDLES } from './constants'
import type { Candle, Trade } from './types'

const BLOCKS = '▁▂▃▄▅▆▇█'
export const STRIP_WIDTH = 20

/** 20-character sparkline of the hour (closes, 3 candles per character), scaled between its own low and high. */
export function sparkline(candles: Candle[]): string {
  const per = ROUND_CANDLES / STRIP_WIDTH
  const vals: number[] = []
  for (let i = 0; i < STRIP_WIDTH; i++) {
    const slice = candles.slice(Math.floor(i * per), Math.floor((i + 1) * per))
    vals.push(slice[slice.length - 1][3])
  }
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
  return vals.map((v) => BLOCKS[hi === lo ? 0 : Math.min(7, Math.floor(((v - lo) / (hi - lo)) * 8))]).join('')
}

/** Second line: ▔ where the player held during that stretch, space where not. */
export function heldLine(trades: Trade[]): string {
  const per = (ROUND_CANDLES * CANDLE_MS) / STRIP_WIDTH
  let out = ''
  for (let i = 0; i < STRIP_WIDTH; i++) {
    const from = i * per
    const to = from + per
    out += trades.some((t) => t.buyMs < to && t.sellMs > from) ? '▔' : ' '
  }
  return out
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function shortDate(dateUtc: string): string {
  const [, m, d] = dateUtc.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]}`
}

/** The share text. No token name: other players have not played that round yet. */
export function shareText(args: {
  dateUtc: string
  candles: Candle[]
  trades: Trade[]
  finalCash: number
  heldHour: number
}): string {
  const money = (x: number) => `$${Math.round(x)}`
  return [
    `Flinch · ${shortDate(args.dateUtc)}`,
    sparkline(args.candles),
    heldLine(args.trades),
    `${money(100)} → ${money(args.finalCash)} · held the hour: ${money(args.heldHour)}`,
  ].join('\n')
}
