import { useEffect, useState } from 'react'
import type { PropsWithChildren, ReactNode } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import type { StyleProp, TextStyle, ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { fonts, SPRING_PRESS, usePalette } from './palette'
import { useReduceMotion } from './use-reduce-motion'

/** Figures line up in columns. */
export const TABULAR: TextStyle = { fontVariant: ['tabular-nums'] }

export function Screen({
  children,
  scroll = true,
  padBottom = 24,
}: PropsWithChildren<{ scroll?: boolean; padBottom?: number }>) {
  const p = usePalette()
  const insets = useSafeAreaInsets()
  const style: ViewStyle = {
    backgroundColor: p.bg,
    flex: 1,
  }
  const pad: ViewStyle = {
    paddingTop: insets.top + 16,
    paddingBottom: insets.bottom + padBottom,
    paddingHorizontal: 20,
    gap: 20,
  }
  if (!scroll) return <View style={[style, pad]}>{children}</View>
  // The top inset sits outside the scroll area, so scrolled content never slides under the status bar.
  return (
    <View style={[style, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={[pad, { paddingTop: 16 }]}>{children}</ScrollView>
    </View>
  )
}

export function Heading({ children, size = 36 }: PropsWithChildren<{ size?: number }>) {
  const p = usePalette()
  return (
    <Text
      accessibilityRole="header"
      style={{
        color: p.fg,
        fontFamily: fonts.display,
        fontSize: size,
        lineHeight: size * 1.04,
        letterSpacing: -size * 0.02,
      }}
    >
      {children}
    </Text>
  )
}

/** A section title inside a screen: a plain heavy sentence, set off by a short heavy bar. */
export function Section({ children }: PropsWithChildren) {
  const p = usePalette()
  return (
    <View style={{ gap: 10, marginTop: 8 }}>
      <View style={{ height: 4, width: 36, backgroundColor: p.held }} />
      <Text accessibilityRole="header" style={{ color: p.fg, fontFamily: fonts.bodyHeavy, fontSize: 22 }}>
        {children}
      </Text>
    </View>
  )
}

export function Body({ children, muted, style }: PropsWithChildren<{ muted?: boolean; style?: StyleProp<TextStyle> }>) {
  const p = usePalette()
  return (
    <Text style={[{ color: muted ? p.muted : p.fg, fontFamily: fonts.body, fontSize: 16, lineHeight: 24 }, style]}>
      {children}
    </Text>
  )
}

export function Num({
  children,
  size = 20,
  muted,
  style,
}: PropsWithChildren<{ size?: number; muted?: boolean; style?: StyleProp<TextStyle> }>) {
  const p = usePalette()
  return (
    <Text style={[{ color: muted ? p.muted : p.fg, fontFamily: fonts.bodyHeavy, fontSize: size }, TABULAR, style]}>
      {children}
    </Text>
  )
}

export function Rule({ heavy }: { heavy?: boolean }) {
  const p = usePalette()
  return <View style={{ height: heavy ? 2 : 1, backgroundColor: heavy ? p.fg : p.rule }} />
}

/**
 * A keycap: a face standing proud of its edge. Pressing sinks the face onto the edge with a spring, so
 * the edge (the "shadow") collapses. `sunk` holds it down, for a selected tab.
 */
export function Keycap({
  children,
  onPress,
  disabled,
  face,
  edge,
  border,
  rise = 6,
  radius = 12,
  sunk = false,
  accessibilityLabel,
  accessibilityRole = 'button',
  selected,
  style,
  faceStyle,
}: {
  children: ReactNode | ((pressed: boolean) => ReactNode)
  onPress?: () => void
  disabled?: boolean
  face: string
  edge: string
  border?: string
  rise?: number
  radius?: number
  sunk?: boolean
  accessibilityLabel?: string
  accessibilityRole?: 'button' | 'tab'
  selected?: boolean
  style?: StyleProp<ViewStyle>
  faceStyle?: StyleProp<ViewStyle>
}) {
  const reduce = useReduceMotion()
  const [pressed, setPressed] = useState(false)
  const down = useSharedValue(sunk ? 1 : 0)
  useEffect(() => {
    const to = sunk || pressed ? 1 : 0
    down.value = reduce ? to : withSpring(to, SPRING_PRESS)
  }, [sunk, pressed, reduce, down])
  const faceAnim = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * (rise - 1) }] }))
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[{ paddingBottom: rise, opacity: disabled ? 0.4 : 1 }, style]}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: rise,
          bottom: 0,
          borderRadius: radius,
          backgroundColor: edge,
        }}
      />
      <Animated.View
        style={[
          {
            flexGrow: 1,
            borderRadius: radius,
            backgroundColor: face,
            borderWidth: border ? 2 : 0,
            borderColor: border,
          },
          faceStyle,
          faceAnim,
        ]}
      >
        {typeof children === 'function' ? children(pressed) : children}
      </Animated.View>
    </Pressable>
  )
}

/**
 * Primary buttons are ink keycaps on a Pressure edge. Secondary ones are sheet-coloured keycaps with an
 * ink rim and ink edge. Both sink when pressed.
 */
export function Button({
  label,
  onPress,
  kind = 'solid',
  disabled,
}: {
  label: string
  onPress: () => void
  kind?: 'solid' | 'outline'
  disabled?: boolean
}) {
  const p = usePalette()
  const solid = kind === 'solid'
  return (
    <Keycap
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      face={solid ? p.fg : p.bg}
      edge={solid ? p.held : p.fg}
      border={solid ? undefined : p.fg}
      rise={solid ? 6 : 4}
      faceStyle={{ minHeight: 54, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 }}
    >
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 17, color: solid ? p.bg : p.fg }}>{label}</Text>
    </Keycap>
  )
}

/** A plain text button: underlined words, no box. */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const p = usePalette()
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' }}
    >
      <Text style={{ color: p.fg, fontFamily: fonts.bodyStrong, fontSize: 16, textDecorationLine: 'underline' }}>
        {label}
      </Text>
    </Pressable>
  )
}

/** Hackathon rule: every screen that shows round data carries this line. */
export function Credit({ color }: { color?: string }) {
  return (
    <Body muted style={[{ fontSize: 13, lineHeight: 18 }, color ? { color } : null]}>
      Data by CoinGecko API
    </Body>
  )
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }, style]}>
      {children}
    </View>
  )
}
