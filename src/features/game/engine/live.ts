import { clockUtc, dollars, preciseMultiple } from './format'
import { liquidityDisagrees } from './reveal'

/** What the pool looks like right now, from CoinGecko's public onchain host. */
export interface LivePool {
  priceUsd: number | null
  /** Price as a multiple of the round's first price. Null when the round does not hold its first price. */
  multiple: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
}

function num(x: unknown): number | null {
  const n = typeof x === 'string' || typeof x === 'number' ? Number(x) : NaN
  return Number.isFinite(n) && n >= 0 ? n : null
}

/**
 * Reads GET /networks/solana/pools/<pool>. Null when the body is not that response or holds none of the numbers.
 * The multiple is price over the round's first price, the same convention the baked rounds use.
 */
export function parseLivePool(body: unknown, firstPriceUsd?: number): LivePool | null {
  const a = (body as { data?: { attributes?: Record<string, unknown> } } | null)?.data?.attributes
  if (!a || typeof a !== 'object') return null
  const priceUsd = num(a.base_token_price_usd)
  const liquidityUsd = num(a.reserve_in_usd)
  const volume24hUsd = num((a.volume_usd as Record<string, unknown> | undefined)?.h24)
  if (priceUsd === null && liquidityUsd === null && volume24hUsd === null) return null
  const first =
    typeof firstPriceUsd === 'number' && Number.isFinite(firstPriceUsd) && firstPriceUsd > 0 ? firstPriceUsd : null
  const multiple = priceUsd !== null && priceUsd > 0 && first !== null ? priceUsd / first : null
  return { priceUsd, multiple, liquidityUsd, volume24hUsd }
}

export interface LiveRows {
  /** "×1.04", or null when it cannot be computed for this round. */
  multiple: string | null
  liquidity: string
  volume: string
  /** Set when liquidity and volume disagree. */
  note: string | null
  stamp: string
}

/** The live numbers as the reveal prints them. Zero liquidity is never printed as a known amount. */
export function liveRows(live: LivePool, fetchedAtMs: number): LiveRows {
  const { liquidityUsd: liq, volume24hUsd: vol } = live
  return {
    multiple: live.multiple === null ? null : preciseMultiple(live.multiple),
    liquidity: liq === null ? '-' : liq < 1 ? 'none reported' : dollars(liq),
    volume: vol === null ? '-' : dollars(vol),
    note: liquidityDisagrees(liq, vol)
      ? 'Liquidity is reported as none while volume is not. The two do not agree.'
      : null,
    stamp: `Live from the GeckoTerminal API at ${clockUtc(fetchedAtMs)}.`,
  }
}
