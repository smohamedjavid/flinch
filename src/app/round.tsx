import { useLocalSearchParams } from 'expo-router'

import { RoundFeature } from '@/features/game/round-feature'

export default function Round() {
  const { mode } = useLocalSearchParams<{ mode?: string }>()
  return <RoundFeature key={mode} mode={mode === 'daily' ? 'daily' : 'practice'} />
}
