import { useStore } from '@nanostores/react'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Modal, Pressable, Switch, View } from 'react-native'

import { setHaptics, settingsStore } from './data-access/settings-store'
import { dollars } from './engine/format'
import { usePalette } from './ui/palette'
import { Body, Button, Credit, Heading, Num, Row, Rule, Screen } from './ui/ui'
import { useToday } from './use-game-state'

const HOW_TO_PLAY = [
  'Each round replays the first hour of a real token, name hidden, in 60 seconds.',
  'Press and hold to buy with all your cash. Lift to sell.',
  'Every buy and every sell costs 1%.',
  'You start with $100 of pretend money. Real history, no real stakes.',
  'At 60 seconds the token is revealed. This is practice, not advice.',
]

export function HomeFeature() {
  const router = useRouter()
  const p = usePalette()
  const { date, round, played, streak, results } = useToday()
  const haptics = useStore(settingsStore).haptics
  const [help, setHelp] = useState(false)

  return (
    <Screen>
      <Heading size={56}>Flinch</Heading>

      <View style={{ borderWidth: 2, borderColor: p.fg, padding: 16, gap: 10 }}>
        <Row>
          <Body>{"Today's token"}</Body>
          <Body muted>{date} UTC</Body>
        </Row>
        {played ? (
          <>
            <Num size={28}>
              {dollars(100)} → {dollars(played.finalCash)}
            </Num>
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

      <Button
        label="Practice"
        kind="outline"
        disabled={!round}
        onPress={() => router.push({ pathname: '/round', params: { mode: 'practice' } })}
      />

      <Button
        label="Play it blind"
        kind="outline"
        disabled={!round}
        onPress={() => router.push({ pathname: '/round', params: { mode: 'practice', blind: '1' } })}
      />

      <Button
        label="See today's board"
        kind="outline"
        onPress={() => router.push({ pathname: '/board', params: { date } })}
      />

      <Row>
        <Body>Daily streak</Body>
        <Num size={24}>{streak}</Num>
      </Row>

      <Rule />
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
      <Button label="How to play" kind="outline" onPress={() => setHelp(true)} />
      <Credit />

      <Modal visible={help} transparent animationType="fade" onRequestClose={() => setHelp(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(21,24,29,0.5)', justifyContent: 'flex-end' }}
          onPress={() => setHelp(false)}
        >
          <Pressable
            style={{ backgroundColor: p.bg, borderTopWidth: 3, borderColor: p.fg, padding: 20, gap: 14 }}
            onPress={() => undefined}
          >
            <Heading size={32}>How to play</Heading>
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
