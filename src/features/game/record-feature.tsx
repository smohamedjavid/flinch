import { useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'

import { SignedBy } from '@/features/wallet/ui/signed-by'
import { dollars } from './engine/format'
import { shortDate } from './engine/share'
import { behaviourStats } from './engine/stats'
import { progressLine, reportNote, statSentences } from './engine/stat-text'
import { usePalette } from './ui/palette'
import { Body, Credit, Heading, Num, Row, Screen, Section } from './ui/ui'
import { useToday } from './use-game-state'

const MODE_LABEL = { daily: "Today's token", practice: 'Practice', blind: 'Played blind' } as const

export function RecordFeature() {
  const router = useRouter()
  const p = usePalette()
  const { results, streak } = useToday()
  const stats = behaviourStats(results)
  const sentences = statSentences(stats)
  const blindCount = results.filter((r) => r.mode === 'blind').length

  return (
    <Screen>
      <Heading size={52}>Record</Heading>
      <Row>
        <Body>Daily streak</Body>
        <Num size={28}>{streak}</Num>
      </Row>

      <Section>How you play</Section>
      {stats.ready ? (
        <View style={{ gap: 10 }}>
          {sentences.map((s, i) => (
            <Body key={i}>{s}</Body>
          ))}
          <Body muted>
            {reportNote(stats.rounds)}
            {blindCount > 0 ? ' Blind rounds are not counted.' : ''}
          </Body>
        </View>
      ) : (
        <Body muted>
          {progressLine(stats.rounds)}. {reportNote(stats.rounds)}
          {blindCount > 0 ? ' Blind rounds are not counted.' : ''}
        </Body>
      )}

      <Section>Rounds</Section>
      {results.length === 0 ? (
        <Body muted>No rounds played yet.</Body>
      ) : (
        results.map((r) => (
          <Pressable
            key={`${r.pool}-${r.playedAt}`}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/reveal', params: { pool: r.pool, playedAt: String(r.playedAt) } })}
            style={{ minHeight: 56, justifyContent: 'center', borderBottomWidth: 1, borderColor: p.rule }}
          >
            <Row style={{ alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Body>
                  {r.token.name} ({r.token.symbol})
                </Body>
                <Body muted style={{ fontSize: 14, lineHeight: 20 }}>
                  {shortDate(r.dateUtc)}, {MODE_LABEL[r.mode]}
                </Body>
                {r.signature && r.signer ? <SignedBy signer={r.signer} muted style={{ fontSize: 14 }} /> : null}
              </View>
              <Num size={16}>{dollars(r.finalCash)}</Num>
            </Row>
          </Pressable>
        ))
      )}
      <Credit />
    </Screen>
  )
}
