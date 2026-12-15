import { useStore } from '@nanostores/react'
import { useRouter } from 'expo-router'
import { View } from 'react-native'

import { feel, vibrationAvailable } from './data-access/haptics'
import { setHaptics, settingsStore } from './data-access/settings-store'
import { feelStep } from './engine/blind'
import { Body, Button, Heading, Screen } from './ui/ui'

const DEMOS: { label: string; from: number; to: number }[] = [
  { label: 'Small rise', from: 1, to: 1.02 },
  { label: 'Big rise', from: 1, to: 1.2 },
  { label: 'Small fall', from: 1, to: 0.98 },
  { label: 'Big fall', from: 1, to: 0.8 },
]

/** Before a blind round: how the price will feel, with a way to try each feel, or why the round cannot start. */
export function BlindIntro({ onStart }: { onStart: () => void }) {
  const router = useRouter()
  const haptics = useStore(settingsStore).haptics

  if (!vibrationAvailable()) {
    return (
      <Screen>
        <Heading>Play it blind</Heading>
        <Body>A blind round is played by feel. This device has no vibration motor, so it cannot be played here.</Body>
        <Button label="Back" kind="outline" onPress={() => router.back()} />
      </Screen>
    )
  }

  if (!haptics) {
    return (
      <Screen>
        <Heading>Play it blind</Heading>
        <Body>A blind round is played by feel, so it needs haptics. They are off.</Body>
        <Button label="Turn haptics on" onPress={() => setHaptics(true)} />
        <Button label="Back" kind="outline" onPress={() => router.back()} />
      </Screen>
    )
  }

  return (
    <Screen>
      <Heading>Play it blind</Heading>
      <Body>No chart and no price, only the pad and the clock. The phone tells you what the price does.</Body>
      <View style={{ gap: 8 }}>
        <Body>A rise is quick taps. More taps, bigger rise.</Body>
        <Body>A fall is one long buzz. Longer buzz, bigger fall.</Body>
        <Body>Silence is a flat price. A move of more than 10% is unmistakable.</Body>
      </View>
      <Body muted>Try each one. Hold to buy and lift to sell, as always. It is a real token, like Practice.</Body>
      <View style={{ gap: 12 }}>
        {[DEMOS.slice(0, 2), DEMOS.slice(2)].map((pair, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
            {pair.map((d) => (
              <View key={d.label} style={{ flex: 1 }}>
                <Button label={d.label} kind="outline" onPress={() => feel(feelStep(d.from, d.to).pattern)} />
              </View>
            ))}
          </View>
        ))}
      </View>
      <Button label="Start" onPress={onStart} />
      <Button label="Back" kind="outline" onPress={() => router.back()} />
    </Screen>
  )
}
