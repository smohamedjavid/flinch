import { useEffect, useState } from 'react'

import type { Round } from '../game/engine/types'
import { fetchLivePool } from './live-pool'
import type { Live } from './live-pool'

/** The live numbers for a round's pool, or null while loading and after any failure. */
export function useLivePool(round: Round | undefined): Live | null {
  const [live, setLive] = useState<Live | null>(null)
  const pool = round?.pool
  const first = round?.first_price_usd
  useEffect(() => {
    if (!pool) return
    let cancelled = false
    void fetchLivePool(pool, first).then((l) => {
      if (!cancelled) setLive(l)
    })
    return () => {
      cancelled = true
    }
  }, [pool, first])
  return live
}
