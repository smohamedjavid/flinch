import { atom } from 'nanostores'

import { readJson, writeJson } from '../game/data-access/storage'
import type { Round } from '../game/engine/types'
import { bundledDaily, bundledRounds } from './bundled'
import { FETCH_TIMEOUT_MS, ROUNDS_BASE_URL } from './rounds-config'

const INDEX_KEY = 'flinch.rounds.index.v1'
const roundKey = (pool: string) => `flinch.rounds.round.${pool}`

export interface Catalog {
  rounds: Round[]
  daily: Record<string, string>
}

interface RemoteIndex {
  rounds: string[]
  daily?: Record<string, string>
}

function isRound(x: unknown): x is Round {
  const r = x as Round
  return (
    !!r && typeof r.pool === 'string' && Array.isArray(r.candles) && r.candles.length === 60 && !!r.hour && !!r.token
  )
}

function merge(extra: Round[], daily: Record<string, string>): Catalog {
  const byPool = new Map<string, Round>()
  for (const r of bundledRounds) byPool.set(r.pool, r)
  for (const r of extra) byPool.set(r.pool, r)
  return { rounds: [...byPool.values()], daily: { ...bundledDaily, ...daily } }
}

function fromCache(): Catalog {
  const idx = readJson<RemoteIndex | null>(INDEX_KEY, null)
  const cached = (idx?.rounds ?? []).map((p) => readJson<Round | null>(roundKey(p), null)).filter(isRound)
  return merge(cached, idx?.daily ?? {})
}

/** What the app plays from right now: bundled rounds plus anything cached from the last successful fetch. */
export const catalogStore = atom<Catalog>(fromCache())

async function getJson(url: string): Promise<unknown> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS)
  try {
    const res = await fetch(url, { signal: ctl.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

/** Fetches the hosted index and rounds, caches them, and updates the catalog. Any failure keeps what is already there. */
export async function refreshCatalog(base: string = ROUNDS_BASE_URL): Promise<void> {
  if (!base) return
  try {
    const root = base.replace(/\/+$/, '')
    const index = (await getJson(`${root}/index.json`)) as RemoteIndex
    if (!index || !Array.isArray(index.rounds)) return
    const have = new Set(bundledRounds.map((r) => r.pool))
    const loaded: Round[] = []
    for (const pool of index.rounds) {
      const cached = readJson<Round | null>(roundKey(pool), null)
      if (isRound(cached)) {
        loaded.push(cached)
        continue
      }
      if (have.has(pool)) continue
      const round = await getJson(`${root}/${pool}.json`)
      if (isRound(round)) {
        writeJson(roundKey(pool), round)
        loaded.push(round)
      }
    }
    writeJson(INDEX_KEY, { rounds: index.rounds, daily: index.daily ?? {} })
    catalogStore.set(merge(loaded, index.daily ?? {}))
  } catch {
    // Offline or a bad file: keep playing from the bundled and cached rounds.
  }
}
