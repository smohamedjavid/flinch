import { useStore } from '@nanostores/react'
import { useEffect, useState } from 'react'

import { catalogStore } from '@/features/rounds/rounds-loader'
import { dailyResultFor, resultsStore, streakOf } from './data-access/results-store'
import { pickDaily, utcDate } from './engine/daily'

/** Today's round, whether it is played, and the streak. Re-reads the UTC date on every render. */
export function useToday() {
  const catalog = useStore(catalogStore)
  const results = useStore(resultsStore)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  const date = utcDate(now)
  const pool = pickDaily(
    catalog.rounds.map((r) => r.pool),
    catalog.daily,
    date,
  )
  return {
    date,
    round: catalog.rounds.find((r) => r.pool === pool) ?? null,
    played: dailyResultFor(results, date) ?? null,
    streak: streakOf(results, date),
    results,
  }
}
