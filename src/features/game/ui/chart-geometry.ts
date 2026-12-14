import { priceAt } from '../engine/playback'
import type { PathPoint } from '../engine/playback'
import type { Candle } from '../engine/types'

export interface Domain {
  /** ln(price) bounds. */
  lo: number
  hi: number
}

export interface Hold {
  from: number
  to: number
}

const PAD = 0.18
const MIN_SPAN = 0.6
/** The chart stops at 98% down. A token that goes to nothing runs along the bottom instead of flattening the rest. */
const FLOOR = Math.log(0.02)
const ln = (price: number) => Math.max(FLOOR, Math.log(Math.max(price, 1e-300)))

/** Target bounds that fit every price drawn so far and every entry line. */
export function targetDomain(points: PathPoint[], entries: number[]): Domain {
  let lo = 0
  let hi = 0
  for (const p of points) {
    const v = ln(p.price)
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  for (const e of entries) {
    const v = ln(e)
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  lo -= PAD
  hi += PAD
  if (hi - lo < MIN_SPAN) {
    const mid = (hi + lo) / 2
    lo = mid - MIN_SPAN / 2
    hi = mid + MIN_SPAN / 2
  }
  return { lo, hi }
}

/** Moves the visible scale toward the target. It only ever widens: easing outward, never shrinking back. */
export function widen(current: Domain | null, target: Domain, smooth: boolean): Domain {
  if (!current) return target
  if (!smooth) return { lo: Math.min(current.lo, target.lo), hi: Math.max(current.hi, target.hi) }
  const k = 0.18
  return {
    lo: target.lo < current.lo ? current.lo + (target.lo - current.lo) * k : current.lo,
    hi: target.hi > current.hi ? current.hi + (target.hi - current.hi) * k : current.hi,
  }
}

export interface Frame {
  width: number
  height: number
  domain: Domain
  xMaxMs: number
}

const TOP = 14
const BOTTOM = 14

export const xOf = (f: Frame, ms: number) => (ms / f.xMaxMs) * f.width
export const yOf = (f: Frame, price: number) => {
  const span = f.domain.hi - f.domain.lo
  const inner = f.height - TOP - BOTTOM
  return TOP + inner - ((ln(price) - f.domain.lo) / span) * inner
}

const fmt = (n: number) => n.toFixed(1)

export function linePath(f: Frame, pts: PathPoint[]): string {
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${fmt(xOf(f, p.t))} ${fmt(yOf(f, p.price))}`).join(' ')
}

/** Points of the price line between two times, with exact end points. */
export function slice(candles: Candle[], pts: PathPoint[], from: number, to: number): PathPoint[] {
  const out: PathPoint[] = [{ t: from, price: priceAt(candles, from) }]
  for (const p of pts) if (p.t > from && p.t < to) out.push(p)
  out.push({ t: to, price: priceAt(candles, to) })
  return out
}

/** Closed shape under the line for one held stretch, down to the bottom of the frame. */
export function bandPath(f: Frame, candles: Candle[], pts: PathPoint[], hold: Hold): string {
  const s = slice(candles, pts, hold.from, hold.to)
  const bottom = f.height - BOTTOM
  const top = s.map((p) => `${fmt(xOf(f, p.t))} ${fmt(yOf(f, p.price))}`).join(' L')
  return `M${fmt(xOf(f, s[0].t))} ${fmt(bottom)} L${top} L${fmt(xOf(f, s[s.length - 1].t))} ${fmt(bottom)} Z`
}
