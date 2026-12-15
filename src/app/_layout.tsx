import '../global.css'

import { useFonts } from 'expo-font'
import { Stack } from 'expo-router/stack'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { useTheme } from '@/features/shell/data-access/use-theme'

export default function Layout() {
  const [loaded, error] = useFonts({
    Anybody_900Black: require('../../assets/fonts/Anybody_900Black.ttf'),
    AtkinsonHyperlegibleNext_400Regular: require('../../assets/fonts/AtkinsonHyperlegibleNext_400Regular.ttf'),
    AtkinsonHyperlegibleNext_600SemiBold: require('../../assets/fonts/AtkinsonHyperlegibleNext_600SemiBold.ttf'),
    AtkinsonHyperlegibleNext_800ExtraBold: require('../../assets/fonts/AtkinsonHyperlegibleNext_800ExtraBold.ttf'),
  })
  // If a font fails to load the app still opens with the system face.
  if (!loaded && !error) return null
  return (
    <AppProviders>
      <AppStack />
    </AppProviders>
  )
}

function AppStack() {
  const { backgroundColor } = useTheme()
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="round" options={{ gestureEnabled: false, animation: 'fade' }} />
      <Stack.Screen name="reveal" options={{ gestureEnabled: false }} />
      <Stack.Screen name="board" />
    </Stack>
  )
}
