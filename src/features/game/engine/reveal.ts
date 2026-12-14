import type { Round } from './types'

const pct = (x: number) => `${Math.round(x)}%`

/** "Alive today": liquidity at least $5,000 and 24 hour volume at least $1,000. */
export function isAliveToday(today: Round['today']): boolean {
  return (today.liquidity_usd ?? 0) >= 5000 && (today.volume_24h_usd ?? 0) >= 1000
}

/** One plain past-tense fact about the hour, chosen by fixed rules, first match wins. No advice. */
export function revealSentence(round: Round): string {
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
