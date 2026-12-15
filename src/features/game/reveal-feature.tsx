import { useStore } from '@nanostores/react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Linking, Share, Text, View } from 'react-native'
import type { LayoutChangeEvent } from 'react-native'
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

import { ResultWalletPanel } from '@/features/board/result-wallet-panel'
import { poolUrl } from '@/features/rounds/live-pool'
import { useLivePool } from '@/features/rounds/use-live-pool'
import { catalogStore } from '@/features/rounds/rounds-loader'
import { resultsStore } from './data-access/results-store'
import { ROUND_MS } from './engine/constants'
import { dollars, launchStamp } from './engine/format'
import { pathUpTo } from './engine/playback'
import { liveRows } from './engine/live'
import { afterRows, aliveLine, revealSentence } from './engine/reveal'
import { shareText } from './engine/share'
import { targetDomain } from './ui/chart-geometry'
import { fonts, usePalette } from './ui/palette'
import { TapeChart } from './ui/tape-chart'
import { Body, Button, Credit, Heading, Num, Row, Rule, Screen, TABULAR, TextLink } from './ui/ui'
import { useReduceMotion } from './ui/use-reduce-motion'

/** Counts a number up from start once, easing out, so the result lands rather than appears. */
function useCountUp(target: number, from: number, ms: number, skip: boolean): number {
  const [v, setV] = useState(from)
  useEffect(() => {
    if (skip) return
    let raf = 0
    const t0 = Date.now()
    const step = () => {
      const k = Math.min(1, (Date.now() - t0) / ms)
      setV(from + (target - from) * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, from, ms, skip])
  return skip ? target : v
}

/** One orchestrated entrance: the blocks of the reveal settle in order, once. */
function Stagger({ i, skip, children }: { i: number; skip: boolean; children: ReactNode }) {
  return (
    <Animated.View
      entering={
        skip
          ? undefined
          : FadeInDown.delay(250 + i * 110)
              .springify()
              .damping(18)
              .stiffness(160)
      }
    >
      {children}
    </Animated.View>
  )
}

/** The whole hour's trace draws in from the left, like the tape being run back. */
function ChartWipe({ width, skip, children }: { width: number; skip: boolean; children: ReactNode }) {
  const k = useSharedValue(skip ? 1 : 0)
  useEffect(() => {
    if (width <= 0 || skip) return
    k.value = withTiming(1, { duration: 1300, easing: Easing.out(Easing.cubic) })
  }, [width, skip, k])
  const style = useAnimatedStyle(() => ({ width: Math.max(1, width * k.value) }))
  return <Animated.View style={[{ height: 220, overflow: 'hidden' }, style]}>{children}</Animated.View>
}

export function RevealFeature() {
  const { pool, playedAt } = useLocalSearchParams<{ pool: string; playedAt: string }>()
  const router = useRouter()
  const p = usePalette()
  const results = useStore(resultsStore)
  const catalog = useStore(catalogStore)
  const [width, setWidth] = useState(0)
  const result = results.find((r) => r.pool === pool && String(r.playedAt) === playedAt)
  const round = catalog.rounds.find((r) => r.pool === pool)
  const live = useLivePool(round)
  const reduce = useReduceMotion()
  const shown = useCountUp(result?.finalCash ?? 0, 100, 1300, reduce)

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
  const rows = afterRows(round)
  const checkedLine = aliveLine(round.today)
  const liveView = live ? liveRows(live.data, live.fetchedAt) : null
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
      <View style={{ gap: 6 }}>
        <Body muted>It was</Body>
        <Heading size={46}>{round.token.name}</Heading>
        <Num size={18} muted>
          {round.token.symbol} on {round.dex}
        </Num>
        <Body muted>Launched {launchStamp(round.created)}</Body>
      </View>

      <View onLayout={onLayout} style={{ height: 220, marginHorizontal: -20 }}>
        <ChartWipe width={width} skip={reduce}>
          <TapeChart
            width={width}
            height={220}
            candles={round.candles}
            points={points}
            domain={domain}
            holds={holds}
            marks={marks}
          />
        </ChartWipe>
      </View>
      <Body muted>The whole first hour. Red is where you held.</Body>
      {result.mode === 'blind' ? <Body muted>You played this round blind, by feel.</Body> : null}

      <Stagger i={0} skip={reduce}>
        <View style={{ gap: 8, paddingTop: 12, borderTopWidth: 2, borderColor: p.fg }}>
          <Body muted>Your result</Body>
          <Text
            style={[
              { color: p.fg, fontFamily: fonts.display, fontSize: 64, lineHeight: 68, letterSpacing: -2 },
              TABULAR,
            ]}
          >
            {dollars(shown)}
          </Text>
          <Row>
            <Body>Held the whole hour</Body>
            <Num size={18}>{dollars(result.heldHour)}</Num>
          </Row>
          <Row>
            <Body>Never touched it</Body>
            <Num size={18}>{dollars(result.neverTouched)}</Num>
          </Row>
          <Body muted>Pretend money, real history. Each buy and sell cost 1%.</Body>
        </View>
      </Stagger>

      <Stagger i={1} skip={reduce}>
        <View style={{ gap: 10, paddingTop: 12, borderTopWidth: 2, borderColor: p.fg }}>
          <Body>{revealSentence(round)}</Body>
          {rows.map((r) => (
            <View key={r.label}>
              <Row>
                <Body>{r.label}</Body>
                <Num size={18}>{r.value}</Num>
              </Row>
              {r.note ? (
                <Body muted style={{ fontSize: 14, lineHeight: 20 }}>
                  {r.note}
                </Body>
              ) : null}
            </View>
          ))}
          <Body muted>Multiples of its first price.</Body>
        </View>
      </Stagger>
      {liveView ? (
        <View style={{ gap: 8 }}>
          <Rule />
          <Row>
            <Body>Right now</Body>
            <Num size={18}>{liveView.multiple ?? ''}</Num>
          </Row>
          <Row>
            <Body>Liquidity</Body>
            <Num size={18}>{liveView.liquidity}</Num>
          </Row>
          <Row>
            <Body>Volume, 24 hours</Body>
            <Num size={18}>{liveView.volume}</Num>
          </Row>
          {liveView.note ? <Body>{liveView.note}</Body> : null}
          <Body muted>{liveView.stamp}</Body>
        </View>
      ) : checkedLine ? (
        <Body>{checkedLine}</Body>
      ) : null}
      <TextLink
        label="See this pool on GeckoTerminal"
        onPress={() => void Linking.openURL(poolUrl(round.pool)).catch(() => undefined)}
      />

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
