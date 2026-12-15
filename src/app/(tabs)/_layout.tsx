import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'

import { fonts } from '@/features/game/ui/palette'
import { useTheme } from '@/features/shell/data-access/use-theme'

export default function TabsLayout() {
  const { backgroundColor, foregroundColor, mutedColor } = useTheme()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor },
        tabBarActiveTintColor: foregroundColor,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        tabBarLabelStyle: { fontFamily: fonts.bodyStrong, fontSize: 13 },
        tabBarStyle: {
          backgroundColor,
          borderTopColor: foregroundColor,
          borderTopWidth: 2,
          elevation: 0,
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
    </Tabs>
  )
}
