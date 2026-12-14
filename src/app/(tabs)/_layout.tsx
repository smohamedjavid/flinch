import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'

import { fonts } from '@/features/game/ui/palette'
import { useTheme } from '@/features/shell/data-access/use-theme'

export default function TabsLayout() {
  const { backgroundColor, foregroundColor, mutedColor, isDark } = useTheme()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor },
        tabBarActiveTintColor: foregroundColor,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        tabBarLabelStyle: { fontFamily: fonts.mono, fontSize: 12 },
        tabBarStyle: {
          backgroundColor,
          borderTopColor: isDark ? 'rgba(238,240,236,0.22)' : 'rgba(21,24,29,0.2)',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'play' : 'play-outline'} size={size} />
          ),
          title: 'Play',
        }}
      />
      <Tabs.Screen
        name="record"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'receipt' : 'receipt-outline'} size={size} />
          ),
          title: 'Record',
        }}
      />
      <Tabs.Screen
        name="(wallet)"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'wallet' : 'wallet-outline'} size={size} />
          ),
          title: 'Wallet',
        }}
      />
      {/* Reached from the Wallet tab. */}
      <Tabs.Screen name="tools" options={{ href: null, title: 'Tools' }} />
      <Tabs.Screen name="settings" options={{ href: null, title: 'Settings' }} />
    </Tabs>
  )
}
