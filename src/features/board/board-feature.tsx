import { useStore } from '@nanostores/react'
import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Linking, Pressable, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { resultsStore } from '@/features/game/data-access/results-store'
import { pickDaily, utcDate } from '@/features/game/engine/daily'
import { dollars } from '@/features/game/engine/format'
import { decodeResult, replayCash } from '@/features/game/engine/replay'
import { shortDate } from '@/features/game/engine/share'
import { usePalette } from '@/features/game/ui/palette'
import { Body, Button, Credit, Heading, Num, Row, Rule, Screen } from '@/features/game/ui/ui'
import { useToday } from '@/features/game/use-game-state'
import { catalogStore } from '@/features/rounds/rounds-loader'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { boardAddress, explorerTxUrl, parseMemoField } from './board-chain'

interface Entry {
  tx: string
  cash: number
}

const DAY_MS = 86_400_000
const shiftDay = (date: string, days: number) => utcDate(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS)
const isDate = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)

/** The day's board: every post tagged with the day's address, each recomputed on this phone from its trades. */
export function BoardFeature() {
  const params = useLocalSearchParams<{ date?: string }>()
  const router = useRouter()
  const p = usePalette()
  const today = useToday().date
  const [date, setDate] = useState(isDate(params.date) && params.date <= today ? params.date : today)
  const { client, cluster } = useAppCluster()
  const catalog = useStore(catalogStore)
  const results = useStore(resultsStore)

  const pool = pickDaily(
    catalog.rounds.map((r) => r.pool),
    catalog.daily,
    date,
  )
  const round = catalog.rounds.find((r) => r.pool === pool) ?? null
  const mine = new Set(results.filter((r) => r.dateUtc === date && r.postTx).map((r) => r.postTx!))

  const query = useQuery({
    queryKey: ['flinch-board', cluster.id, cluster.url, date],
    queryFn: async () =>
      await client.rpc.getSignaturesForAddress(boardAddress(date), { commitment: 'confirmed', limit: 1000 }).send(),
    retry: 1,
  })

  const entries = useMemo<Entry[]>(() => {
    if (!round || !query.data) return []
    const out: Entry[] = []
    for (const s of query.data) {
      if (s.err) continue
      for (const text of parseMemoField(s.memo)) {
        const d = decodeResult(text)
        if (!d || d.mode !== 'daily' || d.dateUtc !== date) continue
        const cash = replayCash(round, d)
        if (cash === null) continue
        out.push({ tx: s.signature, cash })
        break
      }
    }
    return out.sort((a, b) => b.cash - a.cash)
  }, [round, query.data, date])

  return (
    <Screen>
      <Heading size={48}>Board</Heading>
      <Row>
        <Body>{date === today ? "Today's token" : shortDate(date)}</Body>
        <Body muted>
          {date} UTC · {cluster.label}
        </Body>
      </Row>
      <Row style={{ gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button label="Previous day" kind="outline" onPress={() => setDate(shiftDay(date, -1))} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Next day" kind="outline" disabled={date >= today} onPress={() => setDate(shiftDay(date, 1))} />
        </View>
      </Row>

      <Rule />
      {!round ? (
        <Body>
          This phone does not have the round for {shortDate(date)}, so it cannot check the results for that day.
        </Body>
      ) : query.isPending ? (
        <Body muted>Reading the board from {cluster.label}…</Body>
      ) : query.isError ? (
        <View style={{ gap: 10 }}>
          <Body>Could not read the board. Check the connection and try again.</Body>
          <Body muted style={{ fontSize: 12 }}>
            {query.error instanceof Error ? query.error.message.split('\n')[0] : 'Network or RPC error.'}
          </Body>
          <Button label="Try again" onPress={() => void query.refetch()} />
        </View>
      ) : entries.length === 0 ? (
        <View style={{ gap: 10 }}>
          <Body>No results posted for this day on {cluster.label} yet.</Body>
          <Button label="Check again" kind="outline" onPress={() => void query.refetch()} />
        </View>
      ) : (
        <View>
          {entries.map((e, i) => (
            <Pressable
              key={e.tx}
              accessibilityRole="link"
              accessibilityLabel={`Rank ${i + 1}, ${dollars(e.cash)}${mine.has(e.tx) ? ', yours' : ''}. Opens the transaction.`}
              onPress={() => void Linking.openURL(explorerTxUrl(e.tx, cluster.id, cluster.url)).catch(() => undefined)}
              style={{ minHeight: 52, justifyContent: 'center', borderBottomWidth: 1, borderColor: p.rule }}
            >
              <Row style={{ alignItems: 'center' }}>
                <Num size={16} muted style={{ width: 36 }}>
                  {i + 1}
                </Num>
                <View style={{ flex: 1 }}>
                  <Body>
                    {ellipsify(e.tx, 4)}
                    {mine.has(e.tx) ? ' · yours' : ''}
                  </Body>
                </View>
                <Num size={16}>{dollars(e.cash)}</Num>
              </Row>
            </Pressable>
          ))}
          <View style={{ marginTop: 10 }}>
            <Button
              label={query.isFetching ? 'Refreshing…' : 'Refresh'}
              kind="outline"
              disabled={query.isFetching}
              onPress={() => void query.refetch()}
            />
          </View>
        </View>
      )}

      <Rule />
      <Body muted>
        Results are replays recomputed on this phone from the buys and sells in each post; the number is never taken
        from the post. The board cannot tell whether someone had seen the chart before.
      </Body>
      <Button label="Back" kind="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <Credit />
    </Screen>
  )
}
