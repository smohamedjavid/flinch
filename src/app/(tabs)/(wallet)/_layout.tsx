import { Stack } from 'expo-router/stack'

import { useTheme } from '@/features/shell/data-access/use-theme'

export default function WalletLayout() {
  const { backgroundColor } = useTheme()
  // The wallet screen draws its own heading in the game's look.
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor } }}>
      <Stack.Screen name="index" options={{ title: 'Wallet' }} />
    </Stack>
  )
}
