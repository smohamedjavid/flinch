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

/** A random pool not among the most recently played; falls back to anything but the last one. */
export function pickPractice(pools: string[], recentPools: string[], rand: () => number = Math.random): string | null {
  if (pools.length === 0) return null
  const recent = recentPools.slice(0, Math.min(10, pools.length - 1))
  let pool = pools.filter((p) => !recent.includes(p))
  if (pool.length === 0) pool = pools
  return pool[Math.floor(rand() * pool.length) % pool.length]
}
