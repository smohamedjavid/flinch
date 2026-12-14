import { useStore } from '@nanostores/react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Share, View } from 'react-native'
import type { LayoutChangeEvent } from 'react-native'

import { ResultWalletPanel } from '@/features/board/result-wallet-panel'
import { catalogStore } from '@/features/rounds/rounds-loader'
import { resultsStore } from './data-access/results-store'
import { ROUND_MS } from './engine/constants'
import { dollars, launchStamp, multiple } from './engine/format'
import { pathUpTo } from './engine/playback'
import { isAliveToday, revealSentence } from './engine/reveal'
import { shareText } from './engine/share'
import { targetDomain } from './ui/chart-geometry'
import { TapeChart } from './ui/tape-chart'
import { Body, Button, Credit, Heading, Num, Row, Rule, Screen } from './ui/ui'

const known = (x: number | null) => (x === null ? 'not yet known' : multiple(x))

export function RevealFeature() {
  const { pool, playedAt } = useLocalSearchParams<{ pool: string; playedAt: string }>()
  const router = useRouter()
  const results = useStore(resultsStore)
  const catalog = useStore(catalogStore)
  const [width, setWidth] = useState(0)
  const result = results.find((r) => r.pool === pool && String(r.playedAt) === playedAt)
  const round = catalog.rounds.find((r) => r.pool === pool)

  if (!result || !round) {
    return (
      <Screen>
        <Heading>Round not found</Heading>
        <Button label="Done" onPress={() => router.replace('/')} />
      </Screen>
    )
  }

  const points = pathUpTo(round.candles, ROUND_MS)
  const domain = targetDomain(points, [])
  const holds = result.trades.map((t) => ({ from: t.buyMs, to: t.sellMs }))
  const marks = result.trades.flatMap((t) => [t.buyMs, t.sellMs])
  const alive = isAliveToday(round.today)
  const liquidity = round.today.liquidity_usd
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)

  const share = () =>
    Share.share({
      message: shareText({
        dateUtc: result.dateUtc,
        candles: round.candles,
        trades: result.trades,
        finalCash: result.finalCash,
        heldHour: result.heldHour,
      }),
    }).catch(() => undefined)

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Body muted>It was</Body>
        <Heading size={52}>{round.token.name}</Heading>
        <Num size={16} muted>
          {round.token.symbol} on {round.dex}
        </Num>
        <Body muted>Launched {launchStamp(round.created)}</Body>
      </View>

      <View onLayout={onLayout} style={{ height: 200 }}>
        <TapeChart
          width={width}
          height={200}
          candles={round.candles}
          points={points}
          domain={domain}
          holds={holds}
          marks={marks}
        />
      </View>
      <Body muted>The whole first hour. Yellow is where you held.</Body>

      <Body>{revealSentence(round)}</Body>

      <Rule />
      <View style={{ gap: 8 }}>
        <Row>
          <Body>After 6 hours</Body>
          <Num size={16}>{known(round.after.h6)}</Num>
        </Row>
        <Row>
          <Body>After 24 hours</Body>
          <Num size={16}>{known(round.after.h24)}</Num>
        </Row>
        <Row>
          <Body>Today</Body>
          <Num size={16}>{known(round.after.now)}</Num>
        </Row>
        <Body muted>Multiples of its first price.</Body>
      </View>
      <Body>
        {alive ? 'Still trading today' : 'Not trading much today'}
        {liquidity === null ? '.' : `, with ${dollars(liquidity)} of liquidity.`}
      </Body>

      <Rule />
      <View style={{ gap: 8 }}>
        <Row>
          <Body>Your result</Body>
          <Num size={22}>{dollars(result.finalCash)}</Num>
        </Row>
        <Row>
          <Body>Held the whole hour</Body>
          <Num size={16}>{dollars(result.heldHour)}</Num>
        </Row>
        <Row>
          <Body>Never touched it</Body>
          <Num size={16}>{dollars(result.neverTouched)}</Num>
        </Row>
        <Body muted>Pretend money, real history. Each buy and sell cost 1%.</Body>
      </View>

      <ResultWalletPanel result={result} />

      <View style={{ gap: 12 }}>
        <Button label="Share" onPress={share} />
        <Button
          label="Play practice"
          kind="outline"
          onPress={() => router.replace({ pathname: '/round', params: { mode: 'practice' } })}
        />
        <Button label="Done" kind="outline" onPress={() => router.replace('/')} />
      </View>
      <Credit />
    </Screen>
  )
}
