import { useKeepAwake } from 'expo-keep-awake'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, BackHandler, Pressable, Text, View } from 'react-native'
import type { LayoutChangeEvent } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { catalogStore } from '@/features/rounds/rounds-loader'
import { resultsStore } from './data-access/results-store'
import { chooseRound } from './engine/daily'
import { multiple, signedPct, dollars } from './engine/format'
import { pathUpTo, priceAt } from './engine/playback'
import { holdGainPct, valueAt } from './engine/wallet'
import type { Round, RoundMode } from './engine/types'
import { fonts, usePalette } from './ui/palette'
import type { Hold } from './ui/chart-geometry'
import { HoldPad } from './ui/hold-pad'
import { TapeChart } from './ui/tape-chart'
import { BlindIntro } from './blind-intro'
import { Button, Credit, Body, Heading, Screen } from './ui/ui'
import { useReduceMotion } from './ui/use-reduce-motion'
import { useRoundRun } from './use-round-run'

interface Pick {
  round: Round | null
  /** The UTC day the round was chosen on. This is what the result is stamped with. */
  dateUtc: string
}

function pickRound(mode: RoundMode): Pick {
  const { rounds, daily } = catalogStore.get()
  const { pool, dateUtc } = chooseRound({
    mode,
    pools: rounds.map((r) => r.pool),
    daily,
    playedPools: resultsStore.get().map((r) => r.pool),
    nowMs: Date.now(),
  })
  return { round: rounds.find((r) => r.pool === pool) ?? null, dateUtc }
}

export function RoundFeature({ mode }: { mode: 'daily' | 'practice' }) {
  const { blind } = useLocalSearchParams<{ blind?: string }>()
  if (mode === 'practice' && blind === '1') return <BlindFeature />
  return <ChosenRound mode={mode} />
}

/** The round is chosen when this mounts, so the date stamped on the result is the day the round started. */
function ChosenRound({ mode }: { mode: RoundMode }) {
  const [pick] = useState(() => pickRound(mode))
  if (!pick.round) return <NoRound />
  return <RoundScreen round={pick.round} mode={mode} dateUtc={pick.dateUtc} />
}

function BlindFeature() {
  const [started, setStarted] = useState(false)
  if (!started) return <BlindIntro onStart={() => setStarted(true)} />
  return <ChosenRound mode="blind" />
}

function NoRound() {
  const p = usePalette()
  const router = useRouter()
  return (
    <View style={{ flex: 1, backgroundColor: p.bg, padding: 24, justifyContent: 'center', gap: 16 }}>
      <Heading>No rounds yet</Heading>
      <Body>There are no rounds on this phone.</Body>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={{ minHeight: 48, justifyContent: 'center' }}
      >
        <Body>Back</Body>
      </Pressable>
    </View>
  )
}

function RoundScreen({ round, mode, dateUtc }: { round: Round; mode: RoundMode; dateUtc: string }) {
  useKeepAwake()
  const p = usePalette()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const reduceMotion = useReduceMotion()
  const [size, setSize] = useState({ w: 0, h: 0 })

  const { state, hold, release } = useRoundRun(
    round,
    mode,
    dateUtc,
    (result) => {
      router.replace({ pathname: '/reveal', params: { pool: result.pool, playedAt: String(result.playedAt) } })
    },
    !reduceMotion,
  )

  const { elapsedMs, wallet, countdown } = state
  const blind = mode === 'blind'

  // Quit and Android back ask once before leaving. After the round ends or is stopped there is nothing to lose.
  const asking = useRef(false)
  const askLeave = useCallback(() => {
    if (state.abandoned) {
      router.back()
      return
    }
    if (state.done || asking.current) return
    asking.current = true
    Alert.alert(
      'Leave this round?',
      'Nothing is saved if you leave now.',
      [
        { text: 'Stay', style: 'cancel', onPress: () => (asking.current = false) },
        { text: 'Leave', style: 'destructive', onPress: () => router.back() },
      ],
      { cancelable: true, onDismiss: () => (asking.current = false) },
    )
  }, [router, state.abandoned, state.done])
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      askLeave()
      return true
    })
    return () => sub.remove()
  }, [askLeave])
  const playing = countdown === 0 && !state.done
  const holding = wallet.openBuy !== null
  const price = priceAt(round.candles, elapsedMs)
  const points = pathUpTo(round.candles, elapsedMs)
  const holds: Hold[] = wallet.trades.map((t) => ({ from: t.buyMs, to: t.sellMs }))
  if (wallet.openBuy) holds.push({ from: wallet.openBuy.ms, to: elapsedMs })
  const entries = wallet.openBuy ? [{ price: wallet.openBuy.price, fromMs: wallet.openBuy.ms }] : []

  const minute = Math.min(60, Math.floor(elapsedMs / 1000) + 1)
  const gain = holdGainPct(wallet, price)
  const lastTrade = wallet.trades[wallet.trades.length - 1]

  const onChartLayout = (e: LayoutChangeEvent) =>
    setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })

  if (state.abandoned) {
    return (
      <Screen>
        <Heading>Round stopped</Heading>
        <Body>You left the app during the round, so it was stopped and nothing was saved.</Body>
        <Button label="Back" onPress={() => router.back()} />
      </Screen>
    )
  }

  const heldSeconds = wallet.openBuy ? Math.max(0, Math.floor((elapsedMs - wallet.openBuy.ms) / 1000)) : 0

  return (
    <View style={{ flex: 1, backgroundColor: p.bg, paddingTop: insets.top }}>
      <View style={{ height: 6, backgroundColor: p.rule }}>
        <View
          style={{
            height: 6,
            width: `${Math.min(100, (elapsedMs / 60000) * 100)}%`,
            backgroundColor: holding ? p.held : p.fg,
          }}
        />
      </View>
      <View style={{ flex: 55 }}>
        <View style={{ paddingHorizontal: 20, gap: 0 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quit round"
              onPress={askLeave}
              style={{ minHeight: 48, minWidth: 48, justifyContent: 'center' }}
            >
              <Text
                style={{ color: p.muted, fontFamily: fonts.bodyStrong, fontSize: 16, textDecorationLine: 'underline' }}
              >
                Quit
              </Text>
            </Pressable>
            <Text style={{ color: p.fg, fontFamily: fonts.bodyStrong, fontSize: 16 }}>
              {countdown > 0 ? 'Get ready' : `minute ${minute} of 60`}
            </Text>
          </View>
          {blind ? null : (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <Text style={{ color: p.fg, fontFamily: fonts.display, fontSize: 76, lineHeight: 80, letterSpacing: -2 }}>
                {multiple(price)}
              </Text>
              <View style={{ alignItems: 'flex-end', paddingBottom: 8 }}>
                <Text style={{ color: p.fg, fontFamily: fonts.bodyHeavy, fontSize: 24 }}>
                  {dollars(valueAt(wallet, price))}
                </Text>
                <Text style={{ color: p.muted, fontFamily: fonts.body, fontSize: 14 }}>
                  {gain !== null
                    ? `this hold ${signedPct(gain)}`
                    : lastTrade
                      ? `You sold at ${multiple(lastTrade.sellPrice)}`
                      : 'cash, out of it'}
                </Text>
              </View>
            </View>
          )}
        </View>
        {blind ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <Text style={{ color: p.fg, fontFamily: fonts.display, fontSize: 150, lineHeight: 160 }}>
              {countdown > 0 ? countdown : minute}
            </Text>
            <Body muted>{countdown > 0 ? 'Get ready' : 'No chart. Feel it.'}</Body>
          </View>
        ) : (
          <View style={{ flex: 1, marginTop: 8 }} onLayout={onChartLayout}>
            <TapeChart
              width={size.w}
              height={size.h}
              candles={round.candles}
              points={points}
              domain={state.domain}
              holds={holds}
              entries={entries}
            />
            {countdown > 0 && (
              <View
                style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}
                pointerEvents="none"
              >
                <Text style={{ color: p.fg, fontFamily: fonts.display, fontSize: 150 }}>{countdown}</Text>
              </View>
            )}
          </View>
        )}
        <View style={{ paddingHorizontal: 20, paddingVertical: 6 }}>
          <Credit />
        </View>
      </View>
      <HoldPad
        holding={holding}
        playing={playing}
        done={state.done}
        countdown={countdown}
        heldSeconds={heldSeconds}
        reduceMotion={reduceMotion}
        onPressIn={hold}
        onPressOut={release}
        bottomInset={insets.bottom}
      />
    </View>
  )
}
