import type { PropsWithChildren, ReactNode } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import type { StyleProp, TextStyle, ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { fonts, usePalette } from './palette'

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
    <Text style={[{ color: muted ? p.muted : p.fg, fontFamily: fonts.bodyHeavy, fontSize: size }, style]}>
      {children}
    </Text>
  )
}

export function Rule({ heavy }: { heavy?: boolean }) {
  const p = usePalette()
  return <View style={{ height: heavy ? 2 : 1, backgroundColor: heavy ? p.fg : p.rule }} />
}

/**
 * Solid buttons are keycaps: a Deep face with a Pressure edge underneath that sinks when pressed.
 * Outline buttons are a frame that fills when pressed.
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => {
        const common = {
          minHeight: 56,
          justifyContent: 'center' as const,
          alignItems: 'center' as const,
          paddingHorizontal: 20,
          opacity: disabled ? 0.4 : 1,
        }
        if (solid) {
          return {
            ...common,
            backgroundColor: p.fg,
            borderBottomWidth: pressed ? 2 : 6,
            borderBottomColor: p.held,
            marginTop: pressed ? 4 : 0,
          }
        }
        return {
          ...common,
          borderWidth: 2,
          borderColor: p.fg,
          backgroundColor: pressed ? p.fg : 'transparent',
        }
      }}
    >
      {({ pressed }) => (
        <Text
          style={{
            fontFamily: fonts.bodyHeavy,
            fontSize: 17,
            color: solid || pressed ? p.bg : p.fg,
          }}
        >
          {label}
        </Text>
      )}
    </Pressable>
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
export function Credit() {
  return (
    <Body muted style={{ fontSize: 13, lineHeight: 18 }}>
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
