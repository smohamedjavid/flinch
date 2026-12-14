import '../global.css'

import { BigShouldersDisplay_800ExtraBold } from '@expo-google-fonts/big-shoulders-display'
import { IBMPlexMono_400Regular, IBMPlexMono_500Medium, useFonts } from '@expo-google-fonts/ibm-plex-mono'
import { Stack } from 'expo-router/stack'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { useTheme } from '@/features/shell/data-access/use-theme'

export default function Layout() {
  const [loaded, error] = useFonts({ BigShouldersDisplay_800ExtraBold, IBMPlexMono_400Regular, IBMPlexMono_500Medium })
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
