import type { RoundResult } from '../engine/types'

/**
 * Called once, after the result is saved, when a round ends and before the reveal screen opens.
 * Deliberately empty: signing and posting a result only happen when the player presses a button
 * on the reveal screen, never automatically.
 */
export function onRoundFinished(result: RoundResult): void {
  void result
}
