/** [open, high, low, close, volumeUsd], prices as multiples of the round's first price. */
export type Candle = [number, number, number, number, number]

export interface Round {
  version: number
  pool: string
  created: string
  token: { name: string; symbol: string; address: string }
  dex: string
  candles: Candle[]
  hour: { end: number; high: number; low: number; volume_usd: number; active_minutes: number }
  after: { h6: number | null; h24: number | null; h48: number | null; now: number | null }
  today: { checked: string; liquidity_usd: number | null; volume_24h_usd: number | null }
}

export interface Trade {
  buyMs: number
  sellMs: number
  buyPrice: number
  sellPrice: number
  /** Percent change of the money put in, after the 1% cost on each side. */
  pnlPct: number
}

export interface RoundResult {
  pool: string
  mode: 'daily' | 'practice'
  /** UTC date the round was played, YYYY-MM-DD. */
  dateUtc: string
  playedAt: number
  finalCash: number
  trades: Trade[]
  /** Final price of the hour as a multiple of the first price. */
  endMultiple: number
  /** 100 x hour.end minus the two 1% costs. */
  heldHour: number
  neverTouched: number
  /** Times the player sold and the price was 20% higher within the next 5 candles. */
  soldBottom: number
  token: { name: string; symbol: string }
  /** Wallet signature (base58) over resultMessage(canonical string). Absent on unsigned and older results. */
  signature?: string
  /** Address that signed. */
  signer?: string
  /** The exact text the wallet signed. */
  signedText?: string
  /** Transaction signature of the board post. */
  postTx?: string
  /** Cluster id the post went to, e.g. "solana:devnet". */
  postCluster?: string
  /** RPC url of that cluster at the time, for explorer links on custom clusters. */
  postClusterUrl?: string
}
