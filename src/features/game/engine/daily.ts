import type { RoundMode } from './types'

/** YYYY-MM-DD in UTC. */
export function utcDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

/** 32-bit FNV-1a. */
export function hashString(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

/** Pool for a UTC date: the one named in `daily`, else a hash pick from the sorted list. Null when there are no rounds. */
export function pickDaily(pools: string[], daily: Record<string, string> | undefined, date: string): string | null {
  const named = daily?.[date]
  if (named && pools.includes(named)) return named
  if (pools.length === 0) return null
  const sorted = [...pools].sort()
  return sorted[hashString(date) % sorted.length]
}

/**
 * A random pool not among the most recently played, and never one of `exclude` (today's daily pool, so practice
 * cannot give the daily answer away). Falls back to anything allowed but the last one. Null when nothing is allowed.
 */
export function pickPractice(
  pools: string[],
  recentPools: string[],
  rand: () => number = Math.random,
  exclude: string[] = [],
): string | null {
  const allowed = pools.filter((p) => !exclude.includes(p))
  if (allowed.length === 0) return null
  const recent = recentPools.slice(0, Math.min(10, allowed.length - 1))
  let pool = allowed.filter((p) => !recent.includes(p))
  if (pool.length === 0) pool = allowed
  return pool[Math.floor(rand() * pool.length) % pool.length]
}

/**
 * The round to play now and the UTC date to stamp on its result. The date is read once, here, when the round is
 * chosen, so a round that crosses UTC midnight is still saved under the day it started. Practice and blind never
 * draw today's daily pool.
 */
export function chooseRound(args: {
  mode: RoundMode
  pools: string[]
  daily: Record<string, string> | undefined
  playedPools: string[]
  nowMs: number
  rand?: () => number
}): { pool: string | null; dateUtc: string } {
  const dateUtc = utcDate(args.nowMs)
  const todays = pickDaily(args.pools, args.daily, dateUtc)
  if (args.mode === 'daily') return { pool: todays, dateUtc }
  const pool = pickPractice(args.pools, args.playedPools, args.rand, todays ? [todays] : [])
  return { pool, dateUtc }
}
