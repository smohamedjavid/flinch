import { useStore } from '@nanostores/react'
import { signature as toSignature } from '@solana/kit'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Linking, Pressable, TextInput, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { resultsStore } from '@/features/game/data-access/results-store'
import { pickDaily, utcDate } from '@/features/game/engine/daily'
import { dollars } from '@/features/game/engine/format'
import { decodeResult, replayCash } from '@/features/game/engine/replay'
import { shortDate } from '@/features/game/engine/share'
import type { Round } from '@/features/game/engine/types'
import { fonts, usePalette } from '@/features/game/ui/palette'
import { Body, Button, Credit, Heading, Num, Row, Rule, Screen } from '@/features/game/ui/ui'
import { useToday } from '@/features/game/use-game-state'
import { catalogStore } from '@/features/rounds/rounds-loader'
import { useWalletName } from '@/features/wallet/ui/signed-by'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import {
  BOARD_LOOKUP_LIMIT,
  boardAddress,
  boardRows,
  checkSignedShare,
  explorerTxUrl,
  feePayerOf,
  parseMemoField,
  payerLookupCount,
  type BoardEntry,
  type BoardRow,
  type SignedCheck,
} from './board-chain'
import { postsOf } from './result-posts'

const DAY_MS = 86_400_000
const shiftDay = (date: string, days: number) => utcDate(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS)
const isDate = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)

/** The day's board: every post tagged with the day's address, each recomputed on this phone from its trades. */
export function BoardFeature() {
  const params = useLocalSearchParams<{ date?: string }>()
  const router = useRouter()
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
  const mine = new Set(results.filter((r) => r.dateUtc === date).flatMap((r) => postsOf(r).map((p) => p.tx)))
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ['flinch-board', cluster.id, cluster.url, date],
    queryFn: async () =>
      await client.rpc.getSignaturesForAddress(boardAddress(date), { commitment: 'confirmed', limit: 1000 }).send(),
    retry: 1,
  })

  const entries = useMemo<BoardEntry[]>(() => {
    if (!round || !query.data) return []
    const out: BoardEntry[] = []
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

  // Who posted: the fee payer of each of the best posts, enough to fill the rows after repeat wallets are dropped,
  // at most BOARD_LOOKUP_LIMIT. A failed read (rate limit) leaves the row without a name.
  const payerKey = (tx: string) => ['flinch-fee-payer', cluster.id, cluster.url, tx]
  const known: Record<string, string | undefined> = {}
  for (const e of entries.slice(0, BOARD_LOOKUP_LIMIT)) {
    known[e.tx] = queryClient.getQueryData<string | null>(payerKey(e.tx)) ?? undefined
  }
  const top = entries.slice(0, payerLookupCount(entries, known))
  const payerQueries = useQueries({
    queries: top.map((e) => ({
      queryKey: payerKey(e.tx),
      queryFn: async () =>
        feePayerOf(
          await client.rpc
            .getTransaction(toSignature(e.tx), {
              commitment: 'confirmed',
              encoding: 'json',
              maxSupportedTransactionVersion: 0,
            })
            .send(),
        ) ?? null,
      staleTime: Infinity,
      retry: 1,
      retryDelay: 2000,
    })),
  })
  const payers: Record<string, string | undefined> = {}
  top.forEach((e, i) => {
    payers[e.tx] = payerQueries[i]?.data ?? undefined
  })
  const rows = boardRows(entries, payers)
  const unmatched = rows.some((r) => !r.payer) && !payerQueries.some((q) => q.isFetching)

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
          {rows.map((r, i) => (
            <BoardLine
              key={r.tx}
              rank={i + 1}
              row={r}
              mine={mine.has(r.tx)}
              url={explorerTxUrl(r.tx, cluster.id, cluster.url)}
            />
          ))}
          {rows.length < entries.length ? (
            <Body muted style={{ marginTop: 10 }}>
              Showing the best {rows.length} of {entries.length} posts.
            </Body>
          ) : null}
          {unmatched ? (
            <Body muted style={{ marginTop: 10 }}>
              Some posts could not be matched to a wallet, so one wallet may show more than once.
            </Body>
          ) : null}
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
        from the post. A wallet shows once, with its best result. The board cannot tell whether someone had seen the
        chart before.
      </Body>
      <CheckSigned />
      <Button label="Back" kind="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <Credit />
    </Screen>
  )
}

function BoardLine({ rank, row, mine, url }: { rank: number; row: BoardRow; mine: boolean; url: string }) {
  const p = usePalette()
  const name = useWalletName(row.payer)
  const label = row.payer ? name : ellipsify(row.tx, 4)
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Rank ${rank}, ${label}, ${dollars(row.cash)}${mine ? ', yours' : ''}. Opens the transaction.`}
      onPress={() => void Linking.openURL(url).catch(() => undefined)}
      style={{ minHeight: 52, justifyContent: 'center', borderBottomWidth: 1, borderColor: p.rule }}
    >
      <Row style={{ alignItems: 'center' }}>
        <Num size={16} muted style={{ width: 36 }}>
          {rank}
        </Num>
        <View style={{ flex: 1 }}>
          <Body>
            {label}
            {mine ? ' · yours' : ''}
          </Body>
        </View>
        <Num size={16}>{dollars(row.cash)}</Num>
      </Row>
    </Pressable>
  )
}

/** Paste a shared signed result; the signature is checked on this phone and the result replayed. */
function CheckSigned() {
  const p = usePalette()
  const catalog = useStore(catalogStore)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [check, setCheck] = useState<SignedCheck | null>(null)

  const run = async () => {
    setBusy(true)
    try {
      setCheck(await checkSignedShare(text))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ gap: 10 }}>
      <Body>Check a signed result</Body>
      <Body muted>Paste the text someone shared from Flinch. The signature is checked on this phone.</Body>
      <TextInput
        accessibilityLabel="Signed result text"
        value={text}
        onChangeText={(t) => {
          setText(t)
          setCheck(null)
        }}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Paste here"
        placeholderTextColor={p.muted}
        style={{
          minHeight: 96,
          borderWidth: 2,
          borderColor: p.fg,
          padding: 10,
          color: p.fg,
          fontFamily: fonts.mono,
          fontSize: 12,
          textAlignVertical: 'top',
        }}
      />
      <Button
        label={busy ? 'Checking…' : 'Check'}
        kind="outline"
        disabled={busy || text.trim().length === 0}
        onPress={() => void run()}
      />
      {check ? <CheckOutcome check={check} rounds={catalog.rounds} /> : null}
    </View>
  )
}

function CheckOutcome({ check, rounds }: { check: SignedCheck; rounds: Round[] }) {
  const signer = check.status === 'valid' ? check.signed.signer : undefined
  const name = useWalletName(signer)
  if (check.status === 'unreadable') {
    return <Body>Could not find a Flinch result, a wallet and a signature in that text.</Body>
  }
  if (check.status === 'cannot-check') return <Body>This phone cannot check signatures.</Body>
  if (check.status === 'invalid') {
    return <Body>The signature does not match this result and this wallet.</Body>
  }
  const decoded = decodeResult(check.signed.canonical)
  const round = decoded ? rounds.find((r) => r.pool.startsWith(decoded.poolPrefix)) : undefined
  const cash = decoded && round ? replayCash(round, decoded) : null
  return (
    <View style={{ gap: 4 }}>
      <Body>The signature is good. Signed by {name}.</Body>
      {decoded && cash !== null ? (
        <Body muted>
          {decoded.mode === 'daily' ? 'Daily round' : 'Practice round'}, {shortDate(decoded.dateUtc)}. Replayed on this
          phone: {dollars(cash)}.
        </Body>
      ) : (
        <Body muted>This phone does not have that round, so it cannot replay it.</Body>
      )}
    </View>
  )
}
