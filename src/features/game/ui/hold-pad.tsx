import { useEffect } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import type { SharedValue } from 'react-native-reanimated'

import { BRUISE, DEEP, fonts, GLASS, SPRING_PRESS, usePalette } from './palette'

const RADIUS = 40
/** How far the face sits proud of its well when nobody is pressing it. */
const RISE = 18
const RINGS = 5
const RING_STEP = 26

interface Props {
  holding: boolean
  /** Round is running: the pad takes presses. */
  playing: boolean
  done: boolean
  countdown: number
  /** Whole seconds the current hold has lasted. */
  heldSeconds: number
  /** Changes once per candle, so the rings can pulse in time with the haptic tick. */
  tick: number
  reduceMotion: boolean
  onPressIn: () => void
  onPressOut: () => void
  bottomInset: number
}

// A finger that drifts while holding must not count as a release.
const KEEP_HOLDING = { top: 2000, bottom: 2000, left: 2000, right: 2000 }

function Ring({ i, show, pulse }: { i: number; show: SharedValue<number>; pulse: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    // Rings arrive outside-in when the thumb lands, then each candle sends a ripple from the thumb outwards.
    const arrive = Math.min(1, Math.max(0, show.value * 1.6 - i * 0.15))
    const ripple = pulse.value * (1 - i / RINGS)
    return {
      opacity: arrive * (0.35 + 0.5 * ripple),
      transform: [{ scale: interpolate(arrive, [0, 1], [1.2, 1]) + ripple * 0.035 }],
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          top: 14 + i * RING_STEP,
          left: 14 + i * RING_STEP,
          right: 14 + i * RING_STEP,
          bottom: 14 + i * RING_STEP,
          borderRadius: Math.max(RADIUS - 8 - i * 6, 10),
          borderWidth: 2,
          borderColor: GLASS,
        },
        style,
      ]}
    />
  )
}

/**
 * The hold pad is the game. Released it stands proud of its well, an ink keycap. Pressed it springs down
 * into the well and bruises into the blushing sheet, with contour rings that ripple on every candle.
 */
export function HoldPad({
  holding,
  playing,
  done,
  countdown,
  heldSeconds,
  tick,
  reduceMotion,
  onPressIn,
  onPressOut,
  bottomInset,
}: Props) {
  const p = usePalette()
  const drop = useSharedValue(0)
  const show = useSharedValue(0)
  const pulse = useSharedValue(0)

  useEffect(() => {
    const to = holding ? 1 : 0
    if (reduceMotion) {
      drop.value = to
      show.value = to
      return
    }
    drop.value = withSpring(to, SPRING_PRESS)
    show.value = holding ? withTiming(1, { duration: 420 }) : 0
  }, [holding, reduceMotion, drop, show])

  useEffect(() => {
    if (!holding || reduceMotion) return
    pulse.value = withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: 520 }))
  }, [tick, holding, reduceMotion, pulse])

  const faceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: drop.value * RISE }, { scale: 1 - drop.value * 0.012 }],
  }))
  // The edge under the face is its shadow: it collapses as the face lands.
  const edgeStyle = useAnimatedStyle(() => ({ opacity: 1 - drop.value * 0.6 }))

  const word = done ? 'Round over' : countdown > 0 ? 'Get ready' : holding ? 'Holding' : 'Hold'
  // Anybody is wide: size the word so the longest ones still fit a phone-width pad.
  const wordSize = Math.min(88, Math.floor(290 / (word.length * 0.6)))
  const sub = holding
    ? `Lift to sell. Held ${heldSeconds} s`
    : playing
      ? 'to buy. Keep your thumb down'
      : done
        ? ' '
        : 'The round starts in a moment'
  const face = holding ? BRUISE : p.fg
  const ink = holding ? GLASS : p.bg

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={holding ? 'Holding. Lift to sell' : 'Hold to buy'}
      disabled={!playing}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      pressRetentionOffset={KEEP_HOLDING}
      hitSlop={0}
      android_disableSound
      style={{ flex: 45, marginHorizontal: 20, marginBottom: bottomInset + 16 }}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: RISE,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: RADIUS,
            backgroundColor: holding ? DEEP : BRUISE,
          },
          edgeStyle,
        ]}
      />
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: RISE,
            borderRadius: RADIUS,
            backgroundColor: face,
            opacity: playing || holding ? 1 : 0.55,
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
          },
          faceStyle,
        ]}
      >
        {Array.from({ length: RINGS }, (_, i) => (
          <Ring key={i} i={i} show={show} pulse={pulse} />
        ))}
        <Text
          numberOfLines={1}
          style={{
            color: ink,
            fontFamily: fonts.display,
            fontSize: wordSize,
            lineHeight: wordSize * 1.1,
            letterSpacing: -wordSize * 0.02,
            paddingHorizontal: 24,
          }}
        >
          {word}
        </Text>
        <View style={{ height: 4 }} />
        <Text
          style={{
            color: ink,
            fontFamily: fonts.bodyStrong,
            fontSize: 17,
            paddingHorizontal: 24,
            fontVariant: ['tabular-nums'],
          }}
        >
          {sub}
        </Text>
      </Animated.View>
    </Pressable>
  )
}
