import { useEffect, useState } from 'react'
import { Animated, Pressable, Text, View } from 'react-native'

import { BRUISE, fonts, usePalette } from './palette'

const RADIUS = 40
/** How far the face sits proud of its well when nobody is pressing it. */
const RISE = 16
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
  reduceMotion: boolean
  onPressIn: () => void
  onPressOut: () => void
  bottomInset: number
}

// A finger that drifts while holding must not count as a release.
const KEEP_HOLDING = { top: 2000, bottom: 2000, left: 2000, right: 2000 }

/**
 * The hold pad is the game. Released it stands proud of its well, deep and calm. Pressed it sinks in, blushes
 * Pressure and shows contour rings spreading from the thumb, like pressure film.
 */
export function HoldPad({
  holding,
  playing,
  done,
  countdown,
  heldSeconds,
  reduceMotion,
  onPressIn,
  onPressOut,
  bottomInset,
}: Props) {
  const p = usePalette()
  const [drop] = useState(() => new Animated.Value(0))
  const [rings] = useState(() => Array.from({ length: RINGS }, () => new Animated.Value(0)))

  useEffect(() => {
    if (reduceMotion) {
      drop.setValue(holding ? 1 : 0)
      rings.forEach((r) => r.setValue(holding ? 1 : 0))
      return
    }
    Animated.timing(drop, { toValue: holding ? 1 : 0, duration: holding ? 60 : 140, useNativeDriver: true }).start()
    if (holding) {
      rings.forEach((r) => r.setValue(0))
      Animated.stagger(
        55,
        rings.map((r) => Animated.timing(r, { toValue: 1, duration: 320, useNativeDriver: true })),
      ).start()
    } else {
      rings.forEach((r) => r.setValue(0))
    }
  }, [holding, reduceMotion, drop, rings])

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
  const face = holding ? p.held : p.fg
  const ink = holding ? p.onHeld : p.bg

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
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          borderRadius: RADIUS,
          backgroundColor: BRUISE,
        }}
      />
      <Animated.View
        style={{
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
          transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, RISE] }) }],
        }}
      >
        {rings.map((r, i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 14 + i * RING_STEP,
              left: 14 + i * RING_STEP,
              right: 14 + i * RING_STEP,
              bottom: 14 + i * RING_STEP,
              borderRadius: Math.max(RADIUS - 8 - i * 6, 10),
              borderWidth: 2,
              borderColor: p.contour,
              opacity: r,
              transform: [{ scale: r.interpolate({ inputRange: [0, 1], outputRange: [1.18, 1] }) }],
            }}
          />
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
        <Text style={{ color: ink, fontFamily: fonts.bodyStrong, fontSize: 17, paddingHorizontal: 24 }}>{sub}</Text>
      </Animated.View>
    </Pressable>
  )
}
