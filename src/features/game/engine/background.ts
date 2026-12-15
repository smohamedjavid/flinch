import { ABANDON_AFTER_MS } from './constants'

/** True when the app was away from the screen for long enough that the round no longer counts. */
export function shouldAbandon(awayMs: number): boolean {
  return awayMs > ABANDON_AFTER_MS
}
