import { atom } from 'nanostores'

import type { RoundResult } from '../engine/types'
import { readJson, writeJson } from './storage'

const KEY = 'flinch.results.v1'

/** Newest first. */
export const resultsStore = atom<RoundResult[]>(readJson<RoundResult[]>(KEY, []))

export function saveResult(result: RoundResult) {
  const next = [result, ...resultsStore.get()]
  resultsStore.set(next)
  writeJson(KEY, next)
}

/** Adds fields (a signature, a post) to one saved result. Results are matched by pool and playedAt. */
export function updateResult(pool: string, playedAt: number, patch: Partial<RoundResult>) {
  const next = resultsStore.get().map((r) => (r.pool === pool && r.playedAt === playedAt ? { ...r, ...patch } : r))
  resultsStore.set(next)
  writeJson(KEY, next)
}

export function dailyResultFor(results: RoundResult[], dateUtc: string): RoundResult | undefined {
  return results.find((r) => r.mode === 'daily' && r.dateUtc === dateUtc)
}

function previousDay(dateUtc: string): string {
  return new Date(Date.parse(`${dateUtc}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
}

/** Days in a row with a played daily round, counting back from today (or from yesterday if today is not played yet). */
export function streakOf(results: RoundResult[], today: string): number {
  const days = new Set(results.filter((r) => r.mode === 'daily').map((r) => r.dateUtc))
  let day = days.has(today) ? today : previousDay(today)
  let n = 0
  while (days.has(day)) {
    n++
    day = previousDay(day)
  }
  return n
}
