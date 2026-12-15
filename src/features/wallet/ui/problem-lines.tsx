import { View } from 'react-native'

import { Body } from '@/features/game/ui/ui'
import type { WalletProblem } from '@/features/wallet/util/wallet-errors'

/** A failed request: the plain sentence, then the raw text as a small second line. */
export function ProblemLines({ problem }: { problem: WalletProblem | null }) {
  if (!problem) return null
  return (
    <View style={{ gap: 4 }}>
      <Body muted>{problem.text}</Body>
      {problem.detail ? (
        <Body muted style={{ fontSize: 11 }}>
          {problem.detail}
        </Body>
      ) : null}
    </View>
  )
}
