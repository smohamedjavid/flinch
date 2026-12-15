import { useStore } from '@nanostores/react'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Modal, Pressable, Switch, Text, View } from 'react-native'

import { setHaptics, settingsStore } from './data-access/settings-store'
import { dollars } from './engine/format'
import { fonts, usePalette } from './ui/palette'
import { Body, Button, Credit, Heading, Row, Screen } from './ui/ui'
import { useToday } from './use-game-state'

const HOW_TO_PLAY = [
  'Each round replays the first hour of a real token, name hidden, in 60 seconds.',
  'Press and hold to buy with all your cash. Lift to sell.',
  'Every buy and every sell costs 1%.',
  'You start with $100 of pretend money. Real history, no real stakes.',
  'At 60 seconds the token is revealed. This is practice, not advice.',
]

function MenuRow({
  label,
  hint,
  onPress,
  disabled,
}: {
  label: string
  hint?: string
  onPress: () => void
  disabled?: boolean
}) {
  const p = usePalette()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 64,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingHorizontal: 4,
        borderBottomWidth: 1,
        borderColor: p.rule,
        backgroundColor: pressed ? p.held : 'transparent',
        opacity: disabled ? 0.4 : 1,
      })}
    >
      {({ pressed }) => (
        <>
          <View style={{ flex: 1 }}>
            <Text style={{ color: pressed ? p.onHeld : p.fg, fontFamily: fonts.bodyHeavy, fontSize: 20 }}>{label}</Text>
            {hint ? (
              <Text style={{ color: pressed ? p.onHeld : p.muted, fontFamily: fonts.body, fontSize: 14 }}>{hint}</Text>
            ) : null}
          </View>
          <Ionicons name="chevron-forward" size={22} color={pressed ? p.onHeld : p.fg} />
        </>
      )}
    </Pressable>
  )
}

export function HomeFeature() {
  const router = useRouter()
  const p = usePalette()
  const { date, round, played, streak, results } = useToday()
  const haptics = useStore(settingsStore).haptics
  const [help, setHelp] = useState(false)

  return (
    <Screen>
      <View style={{ gap: 2 }}>
        <Text
          accessibilityRole="header"
          style={{ color: p.fg, fontFamily: fonts.display, fontSize: 76, lineHeight: 80, letterSpacing: -3 }}
        >
          Flinch
        </Text>
        <Body muted>Hold the token with your thumb. Let go to sell.</Body>
      </View>

      <View style={{ gap: 12, paddingTop: 12, borderTopWidth: 2, borderColor: p.fg }}>
        <Row>
          <Text style={{ color: p.fg, fontFamily: fonts.bodyHeavy, fontSize: 20 }}>{"Today's token"}</Text>
          <Body muted>{date} UTC</Body>
        </Row>
        {played ? (
          <>
            <Text style={{ color: p.fg, fontFamily: fonts.display, fontSize: 44, lineHeight: 48, letterSpacing: -1 }}>
              {dollars(100)} to {dollars(played.finalCash)}
            </Text>
            <Body muted>Played. Held the whole hour would have been {dollars(played.heldHour)}.</Body>
            <Button
              label="See the reveal"
              kind="outline"
              onPress={() =>
                router.push({ pathname: '/reveal', params: { pool: played.pool, playedAt: String(played.playedAt) } })
              }
            />
          </>
        ) : (
          <>
            <Body>Not played yet. Name hidden, 60 seconds.</Body>
            <Button
              label="Play today's token"
              disabled={!round}
              onPress={() => router.push({ pathname: '/round', params: { mode: 'daily' } })}
            />
            {results.length === 0 ? <Body muted>Thumb down to buy. Thumb up to sell.</Body> : null}
          </>
        )}
      </View>

      <View>
        <MenuRow
          label="Practice"
          disabled={!round}
          onPress={() => router.push({ pathname: '/round', params: { mode: 'practice' } })}
        />
        <MenuRow
          label="Play it blind"
          hint="No chart. Feel it."
          disabled={!round}
          onPress={() => router.push({ pathname: '/round', params: { mode: 'practice', blind: '1' } })}
        />
        <MenuRow label="See today's board" onPress={() => router.push({ pathname: '/board', params: { date } })} />
        <MenuRow label="How to play" onPress={() => setHelp(true)} />
      </View>

      <Row style={{ alignItems: 'center' }}>
        <Body>Daily streak</Body>
        <Text style={{ color: p.fg, fontFamily: fonts.display, fontSize: 32 }}>{streak}</Text>
      </Row>
      <Row style={{ alignItems: 'center' }}>
        <Body>Haptics</Body>
        <Switch
          accessibilityLabel="Haptics"
          value={haptics}
          onValueChange={setHaptics}
          trackColor={{ false: p.rule, true: p.held }}
          thumbColor={p.fg}
          style={{ minHeight: 48 }}
        />
      </Row>
      <Credit />

      <Modal visible={help} transparent animationType="fade" onRequestClose={() => setHelp(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(15,27,45,0.55)', justifyContent: 'flex-end' }}
          onPress={() => setHelp(false)}
        >
          <Pressable
            style={{ backgroundColor: p.bg, borderTopWidth: 6, borderColor: p.held, padding: 20, gap: 14 }}
            onPress={() => undefined}
          >
            <Heading size={30}>How to play</Heading>
            {HOW_TO_PLAY.map((line, i) => (
              <Body key={i}>
                {i + 1}. {line}
              </Body>
            ))}
            <Button label="Got it" onPress={() => setHelp(false)} />
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  )
}
