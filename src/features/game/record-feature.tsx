import { useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'

import { SignedBy } from '@/features/wallet/ui/signed-by'
import { dollars } from './engine/format'
import { shortDate } from './engine/share'
import { behaviourStats } from './engine/stats'
import { progressLine, statSentences } from './engine/stat-text'
import { usePalette } from './ui/palette'
import { Body, Credit, Heading, Num, Row, Rule, Screen } from './ui/ui'
import { useToday } from './use-game-state'

export function RecordFeature() {
  const router = useRouter()
  const p = usePalette()
  const { results, streak } = useToday()
  const stats = behaviourStats(results)
  const sentences = statSentences(stats)

  return (
    <Screen>
      <Heading size={48}>Record</Heading>
      <Row>
        <Body>Daily streak</Body>
        <Num size={24}>{streak}</Num>
      </Row>

      <Rule />
      <Heading size={28}>How you play</Heading>
      {stats.ready ? (
        <View style={{ gap: 10 }}>
          {sentences.map((s, i) => (
            <Body key={i}>{s}</Body>
          ))}
        </View>
      ) : (
        <Body muted>{progressLine(results.length)}. The report shows up at 10.</Body>
      )}

      <Rule />
      <Heading size={28}>Rounds</Heading>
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
                <Body muted style={{ fontSize: 12 }}>
                  {shortDate(r.dateUtc)} · {r.mode === 'daily' ? "Today's token" : 'Practice'}
                </Body>
                {r.signature && r.signer ? <SignedBy signer={r.signer} muted style={{ fontSize: 12 }} /> : null}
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
