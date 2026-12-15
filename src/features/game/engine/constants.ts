export const ROUND_CANDLES = 60
export const CANDLE_MS = 1000
export const ROUND_MS = ROUND_CANDLES * CANDLE_MS
export const STEP_MS = CANDLE_MS / 4
export const START_CASH = 100
/** Cost taken on every buy and every sell. */
export const FEE_RATE = 0.01
export const MIN_ROUNDS_FOR_REPORT = 3
/** Leaving the app for longer than this ends a round without saving it. */
export const ABANDON_AFTER_MS = 3000
