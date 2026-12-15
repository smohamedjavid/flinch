import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { DEVNET_ID } from '@/features/cluster/data-access/cluster-store'
import { Body } from '@/features/game/ui/ui'
import { useSwitchNetwork } from '@/features/wallet/data-access/use-switch-network'

/** One quiet text control: "Use Devnet instead" on Mainnet, "Use Mainnet" on Devnet. The choice is remembered. */
export function NetworkSwitch({ disabled }: { disabled?: boolean }) {
  const { other, switchTo } = useSwitchNetwork()
  const { account } = useMobileWallet()
  const [note, setNote] = useState<string | null>(null)
  const label = other.id === DEVNET_ID ? 'Use Devnet instead' : 'Use Mainnet'

  return (
    <View style={{ gap: 2 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => {
          switchTo(other.id)
          setNote(
            account
              ? `Now on ${other.label}. Your wallet will ask you to approve Flinch on ${other.label} the next time you sign or post.`
              : null,
          )
        }}
        style={({ pressed }) => ({
          minHeight: 44,
          justifyContent: 'center',
          alignSelf: 'flex-start',
          opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
        })}
      >
        <Body muted style={{ textDecorationLine: 'underline' }}>
          {label}
        </Body>
      </Pressable>
      {note ? <Body muted>{note}</Body> : null}
    </View>
  )
}
