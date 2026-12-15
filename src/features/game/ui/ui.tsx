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

export function Heading({ children, size = 40 }: PropsWithChildren<{ size?: number }>) {
  const p = usePalette()
  return (
    <Text
      accessibilityRole="header"
      style={{ color: p.fg, fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.05 }}
    >
      {children}
    </Text>
  )
}

export function Body({ children, muted, style }: PropsWithChildren<{ muted?: boolean; style?: StyleProp<TextStyle> }>) {
  const p = usePalette()
  return (
    <Text style={[{ color: muted ? p.muted : p.fg, fontFamily: fonts.mono, fontSize: 14, lineHeight: 21 }, style]}>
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
    <Text style={[{ color: muted ? p.muted : p.fg, fontFamily: fonts.monoMedium, fontSize: size }, style]}>
      {children}
    </Text>
  )
}

export function Rule() {
  const p = usePalette()
  return <View style={{ height: 1, backgroundColor: p.rule }} />
}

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
      style={({ pressed }) => ({
        minHeight: 52,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 20,
        borderWidth: 2,
        borderColor: p.fg,
        backgroundColor: solid ? p.fg : 'transparent',
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ fontFamily: fonts.monoMedium, fontSize: 16, color: solid ? p.bg : p.fg }}>{label}</Text>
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
      <Text style={{ color: p.fg, fontFamily: fonts.monoMedium, fontSize: 14, textDecorationLine: 'underline' }}>
        {label}
      </Text>
    </Pressable>
  )
}

/** Hackathon rule: every screen that shows round data carries this line. */
export function Credit() {
  return (
    <Body muted style={{ fontSize: 12 }}>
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
