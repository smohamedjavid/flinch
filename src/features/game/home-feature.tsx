import { useStore } from '@nanostores/react'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Modal, Pressable, Switch, Text, View } from 'react-native'

import { setHaptics, settingsStore } from './data-access/settings-store'
import { dollars } from './engine/format'
import { fonts, usePalette } from './ui/palette'
import { Icon } from './ui/icons'
import type { IconName } from './ui/icons'
import { Body, Button, Credit, Heading, Keycap, Row, Screen, TABULAR } from './ui/ui'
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
  icon,
  onPress,
  disabled,
}: {
  label: string
  hint?: string
  icon: IconName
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
        gap: 16,
        paddingHorizontal: 4,
        borderBottomWidth: 1,
        borderColor: p.rule,
        backgroundColor: pressed ? p.held : 'transparent',
        opacity: disabled ? 0.4 : 1,
      })}
    >
      {({ pressed }) => (
        <>
          <Icon name={icon} color={pressed ? p.onHeld : p.fg} size={26} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: pressed ? p.onHeld : p.fg, fontFamily: fonts.bodyHeavy, fontSize: 19 }}>{label}</Text>
            {hint ? (
              <Text style={{ color: pressed ? p.onHeld : p.muted, fontFamily: fonts.body, fontSize: 14 }}>{hint}</Text>
            ) : null}
          </View>
          <Icon name="next" color={pressed ? p.onHeld : p.fg} size={20} />
        </>
      )}
    </Pressable>
  )
}

/** Faint contour rings in the hero's corner, the same marks the hold pad leaves under a thumb. */
function Contours({ color }: { color: string }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: -70, bottom: -70, width: 240, height: 240 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            top: i * 22,
            left: i * 22,
            right: i * 22,
            bottom: i * 22,
            borderRadius: 60 - i * 9,
            borderWidth: 2,
            borderColor: color,
            opacity: 0.22,
          }}
        />
      ))}
    </View>
  )
}

export function HomeFeature() {
  const router = useRouter()
  const p = usePalette()
  const { date, round, played, streak, results } = useToday()
  const haptics = useStore(settingsStore).haptics
  const [help, setHelp] = useState(false)

  const openHero = () => {
    if (played) {
      router.push({ pathname: '/reveal', params: { pool: played.pool, playedAt: String(played.playedAt) } })
    } else {
      router.push({ pathname: '/round', params: { mode: 'daily' } })
    }
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text
          accessibilityRole="header"
          style={{ color: p.fg, fontFamily: fonts.display, fontSize: 30, letterSpacing: -1 }}
        >
          Flinch
        </Text>
        <Text style={[{ color: p.fg, fontFamily: fonts.bodyStrong, fontSize: 16 }, TABULAR]}>
          {streak === 1 ? '1 day streak' : `${streak} day streak`}
        </Text>
      </View>

      <Keycap
        accessibilityLabel={played ? "See today's reveal" : "Play today's token"}
        disabled={!played && !round}
        onPress={openHero}
        face={p.fg}
        edge={p.held}
        rise={14}
        radius={32}
        faceStyle={{ minHeight: 280, padding: 24, justifyContent: 'space-between', overflow: 'hidden' }}
      >
        <Contours color={p.bg} />
        <Text style={[{ color: p.bg, fontFamily: fonts.bodyStrong, fontSize: 15 }, TABULAR]}>
          {"Today's token, "}
          {date} UTC
        </Text>
        {played ? (
          <View style={{ gap: 6 }}>
            <Text
              style={[
                { color: p.bg, fontFamily: fonts.display, fontSize: 46, lineHeight: 50, letterSpacing: -1.5 },
                TABULAR,
              ]}
            >
              {dollars(100)} to {dollars(played.finalCash)}
            </Text>
            <Text style={{ color: p.bg, fontFamily: fonts.body, fontSize: 16, lineHeight: 22 }}>
              Held the whole hour: {dollars(played.heldHour)}. Press to see what it was.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            <Text style={{ color: p.bg, fontFamily: fonts.display, fontSize: 58, lineHeight: 58, letterSpacing: -2 }}>
              Play today
            </Text>
            <Text style={{ color: p.bg, fontFamily: fonts.body, fontSize: 16, lineHeight: 22, maxWidth: 260 }}>
              {results.length === 0
                ? 'A real first hour in 60 seconds. Thumb down to buy, up to sell.'
                : 'A real first hour in 60 seconds. Name hidden, one go.'}
            </Text>
          </View>
        )}
      </Keycap>

      <View>
        <MenuRow
          label="Practice"
          hint="Another token, as often as you like"
          icon="loop"
          disabled={!round}
          onPress={() => router.push({ pathname: '/round', params: { mode: 'practice' } })}
        />
        <MenuRow
          label="Play it blind"
          hint="No chart. Feel it."
          icon="blind"
          disabled={!round}
          onPress={() => router.push({ pathname: '/round', params: { mode: 'practice', blind: '1' } })}
        />
        <MenuRow
          label="Today's board"
          hint="Signed results, on Solana"
          icon="board"
          onPress={() => router.push({ pathname: '/board', params: { date } })}
        />
        <MenuRow label="How to play" icon="help" onPress={() => setHelp(true)} />
      </View>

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
