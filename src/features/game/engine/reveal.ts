import { dollars, preciseMultiple } from './format'
import { shortDate } from './share'
import type { Round } from './types'

const pct = (x: number) => `${Math.round(x)}%`

/** "Alive": liquidity at least $5,000 and 24 hour volume at least $1,000. */
export function isAliveToday(today: Round['today']): boolean {
  return (today.liquidity_usd ?? 0) >= 5000 && (today.volume_24h_usd ?? 0) >= 1000
}

/** Liquidity reported as (almost) nothing while real volume went through the pool: the two facts disagree. */
export function liquidityDisagrees(liquidity: number | null, volume: number | null): boolean {
  return liquidity !== null && liquidity < 1 && volume !== null && volume >= 1000
}

/**
 * What the check found, as facts. When liquidity and volume disagree, no verdict is given.
 * Null when neither number is known.
 */
export function aliveLine(today: Round['today']): string | null {
  const liq = today.liquidity_usd
  const vol = today.volume_24h_usd
  if (liq === null && vol === null) return null
  if (liquidityDisagrees(liq, vol)) {
    return `The pool reported no liquidity, yet ${dollars(vol as number)} traded through it in the 24 hours before the check. The two do not agree.`
  }
  const traded = vol === null ? null : `${dollars(vol)} traded in 24 hours`
  if (isAliveToday(today)) return `Still trading when checked: ${dollars(liq as number)} of liquidity, ${traded}.`
  const liquid = liq === null ? null : liq >= 1 ? `${dollars(liq)} of liquidity` : 'no liquidity reported'
  const lead = vol !== null && vol >= 1000 ? 'Thin when checked' : 'Quiet when checked'
  return `${lead}: ${[liquid, traded].filter(Boolean).join(', ')}.`
}

export interface AfterRow {
  label: string
  /** A multiple of the first price, or "-" when it is not known. */
  value: string
  /** Why a value is missing, only when that is known and helps. */
  note?: string
}

const HOUR_MS = 3_600_000

/** The three "afterwards" rows of the reveal, labelled with what they really are. */
export function afterRows(round: Round): AfterRow[] {
  const created = Date.parse(round.created)
  const checked = Date.parse(round.today.checked)
  const known = (x: number | null) => (x === null ? '-' : preciseMultiple(x))
  const row = (hours: number, value: number | null): AfterRow => {
    const tooYoung =
      value === null && Number.isFinite(created) && Number.isFinite(checked) && created + hours * HOUR_MS > checked
    return {
      label: `${hours} hours after`,
      value: known(value),
      ...(tooYoung ? { note: `not ${hours} hours old when this was checked` } : {}),
    }
  }
  const day = round.today.checked.slice(0, 10)
  return [
    row(6, round.after.h6),
    row(24, round.after.h24),
    {
      label: `When checked, ${/^\d{4}-\d{2}-\d{2}$/.test(day) ? shortDate(day) : 'date unknown'}`,
      value: known(round.after.now),
    },
  ]
}

function hourSentence(round: Round): string {
  const c = round.candles
  const high = Math.max(...c.map((x) => x[1]))
  const low = Math.min(...c.map((x) => x[2]))
  const end = c[c.length - 1][3]
  const first15 = c.slice(0, 15).reduce((a, x) => a + x[4], 0)
  const last15 = c.slice(-15).reduce((a, x) => a + x[4], 0)

  if (high >= 1.5 && end <= high * 0.5) {
    return `It gave back ${pct((1 - end / high) * 100)} from its high inside the first hour.`
  }
  if (first15 > 0 && last15 / first15 < 0.25) {
    return `Trading dried up: the last 15 minutes had ${pct((last15 / first15) * 100)} of the volume of the first 15.`
  }
  if (low >= 1) return 'It never went below where it started.'
  if (end >= 2) return `It more than doubled: the hour ended at ×${end.toFixed(1)}.`
  if (end <= 0.5) return `It lost more than half: the hour ended at ×${end.toFixed(2)}.`
  return `The hour ended at ×${end.toFixed(2)}, with a low of ×${low.toFixed(2)} and a high of ×${high.toFixed(2)}.`
}

/** A later price this far from the end of the hour (down 30% or up 40%) is worth a sentence. */
const MATTERS_DOWN = 0.7
const MATTERS_UP = 1.4

/** What happened after the hour, when it moved a lot. Null when the later prices stayed near the end of the hour. */
export function afterSentence(round: Round): string | null {
  const end = round.candles[round.candles.length - 1][3]
  const day = round.today.checked.slice(0, 10)
  const checkedOn = /^\d{4}-\d{2}-\d{2}$/.test(day) ? `When checked on ${shortDate(day)}` : 'When checked'
  const later: [string, number | null][] = [
    ['Six hours later', round.after.h6],
    ['A day later', round.after.h24],
    [checkedOn, round.after.now],
  ]
  let best: { label: string; v: number; size: number } | null = null
  for (const [label, v] of later) {
    if (v === null || !(v > 0) || !(end > 0)) continue
    const ratio = v / end
    if (ratio > MATTERS_DOWN && ratio < MATTERS_UP) continue
    const size = Math.abs(Math.log(ratio))
    if (!best || size > best.size) best = { label, v, size }
  }
  if (!best) return null
  const ratio = best.v / end
  const change = ratio < 1 ? `down ${pct((1 - ratio) * 100)}` : `up ${pct((ratio - 1) * 100)}`
  return `${best.label} it was at ${preciseMultiple(best.v)}, ${change} from ${preciseMultiple(end)} at the end of the hour.`
}

/** One plain past-tense fact about the hour, chosen by fixed rules, first match wins, then what came after. No advice. */
export function revealSentence(round: Round): string {
  const after = afterSentence(round)
  return after ? `${hourSentence(round)} ${after}` : hourSentence(round)
}
