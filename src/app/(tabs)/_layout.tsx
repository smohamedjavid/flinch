import { Tabs } from 'expo-router/js-tabs'
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import { Text, View } from 'react-native'

import { Icon } from '@/features/game/ui/icons'
import type { IconName } from '@/features/game/ui/icons'
import { fonts, usePalette } from '@/features/game/ui/palette'
import { Keycap } from '@/features/game/ui/ui'
import { useTheme } from '@/features/shell/data-access/use-theme'

const TAB_ICON: Record<string, IconName> = { index: 'pad', record: 'tape', '(wallet)': 'key' }

/** Three keys in a tray. The key for the screen you are on stays pressed down and inked. */
function KeyTray({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const p = usePalette()
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        gap: 10,
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: insets.bottom + 10,
        backgroundColor: p.bg,
      }}
    >
      {state.routes.map((route, index) => {
        const focused = index === state.index
        const title = descriptors[route.key]?.options.title ?? route.name
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
          if (!focused && !event.defaultPrevented) navigateToTab(route.key)
        }
        const ink = focused ? p.bg : p.fg
        return (
          <Keycap
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={title}
            selected={focused}
            onPress={onPress}
            sunk={focused}
            face={focused ? p.fg : p.bg}
            edge={p.fg}
            border={p.fg}
            rise={5}
            radius={10}
            style={{ flex: 1 }}
            faceStyle={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
          >
            <Icon name={TAB_ICON[route.name] ?? 'pad'} color={ink} size={22} filled={focused} />
            <Text style={{ color: ink, fontFamily: fonts.bodyHeavy, fontSize: 15 }}>{title}</Text>
          </Keycap>
        )
      })}
    </View>
  )
}

export default function TabsLayout() {
  const { backgroundColor } = useTheme()

  return (
    <Tabs
      tabBar={(props) => <KeyTray {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor },
        tabBarHideOnKeyboard: true,
        animation: 'shift',
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Play' }} />
      <Tabs.Screen name="record" options={{ title: 'Record' }} />
      <Tabs.Screen name="(wallet)" options={{ title: 'Wallet' }} />
    </Tabs>
  )
}
