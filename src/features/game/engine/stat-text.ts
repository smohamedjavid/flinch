import { MIN_ROUNDS_FOR_REPORT } from './constants'
import { dollars } from './format'
import type { BehaviourStats } from './stats'

const sec = (x: number) => `${x.toFixed(1)} seconds`

/** Each behaviour stat as one plain sentence with its number. Empty until enough rounds are played. */
export function statSentences(s: BehaviourStats): string[] {
  if (!s.ready) return []
  const hold =
    s.avgLossHoldSec === null || s.avgWinHoldSec === null
      ? s.avgLossHoldSec === null
        ? s.avgWinHoldSec === null
          ? 'You made no trades yet.'
          : `You made no losing trades. Winning trades were held ${sec(s.avgWinHoldSec)} on average.`
        : `You made no winning trades. Losing trades were held ${sec(s.avgLossHoldSec)} on average.`
      : `Losing trades were held ${sec(s.avgLossHoldSec)} on average, winning trades ${sec(s.avgWinHoldSec)}.`
  const low =
    s.avgResultBelowHalf === null
      ? 'No token ended its hour below ×0.5 yet.'
      : `On tokens that ended the hour below ×0.5 you averaged ${dollars(s.avgResultBelowHalf)} (${s.roundsBelowHalf} ${s.roundsBelowHalf === 1 ? 'round' : 'rounds'}).`
  const high =
    s.avgResultAboveDouble === null
      ? 'No token ended its hour above ×2 yet.'
      : `On tokens that ended the hour above ×2 you averaged ${dollars(s.avgResultAboveDouble)} (${s.roundsAboveDouble} ${s.roundsAboveDouble === 1 ? 'round' : 'rounds'}).`
  return [
    hold,
    `You went back in ${s.avgReentries.toFixed(1)} times per round on average.`,
    low,
    high,
    `You sold the bottom ${s.soldBottom} ${s.soldBottom === 1 ? 'time' : 'times'}: the price was 20% higher within the next 5 candles.`,
  ]
}

export function progressLine(played: number): string {
  return `${Math.min(played, MIN_ROUNDS_FOR_REPORT)} of ${MIN_ROUNDS_FOR_REPORT} rounds so far`
}

/** What to say under the report, or in place of it: it appears early and gets sharper with more rounds. */
export function reportNote(played: number): string {
  return played < MIN_ROUNDS_FOR_REPORT
    ? `The report shows up at ${MIN_ROUNDS_FOR_REPORT} and gets sharper with more rounds.`
    : `Based on ${played} ${played === 1 ? 'round' : 'rounds'}. It gets sharper with more rounds.`
}
