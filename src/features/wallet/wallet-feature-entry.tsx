import type { Account } from '@wallet-ui/react-native-kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { Body, Button, Heading, Num, Row, Rule, Screen } from '@/features/game/ui/ui'
import { useConnectWallet } from '@/features/wallet/data-access/use-connect-wallet'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { useWalletName } from '@/features/wallet/ui/signed-by'
import { formatLamports } from '@/features/wallet/util/format-lamports'

/** The Wallet tab, in the game's look. The wallet is optional; nothing here is needed to play. */
export function WalletFeatureEntry() {
  const { account } = useMobileWallet()
  const conn = useConnectWallet()
  const router = useRouter()

  return (
    <Screen>
      <Heading size={48}>Wallet</Heading>
      {account ? (
        <Connected account={account} onDisconnect={() => void conn.disconnect()} busy={conn.busy} />
      ) : (
        <View style={{ gap: 12 }}>
          <Body>The wallet is optional. It is used to sign your results and post them to the day&apos;s board.</Body>
          <Body>Flinch never asks for money and never moves your tokens.</Body>
          <Button
            label={conn.busy ? 'Opening wallet…' : 'Connect wallet'}
            disabled={conn.busy}
            onPress={() => void conn.connect()}
          />
        </View>
      )}
      {conn.error ? <Body muted>{conn.error}</Body> : null}

      <Rule />
      <Row style={{ gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button label="Tools" kind="outline" onPress={() => router.push('/tools')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Settings" kind="outline" onPress={() => router.push('/settings')} />
        </View>
      </Row>
    </Screen>
  )
}

function Connected({ account, onDisconnect, busy }: { account: Account; onDisconnect: () => void; busy: boolean }) {
  const name = useWalletName(account.address)
  const { cluster } = useAppCluster()
  const genesis = useHasSeekerGenesisToken(account.address)
  const balance = useGetBalance(account.address)
  const router = useRouter()

  const genesisText = genesis.isPending
    ? 'Checking for a Seeker Genesis Token…'
    : genesis.isError
      ? 'Could not check for a Seeker Genesis Token.'
      : genesis.data
        ? 'Seeker Genesis Token found on this wallet.'
        : 'No Seeker Genesis Token on this wallet.'
  const value = balance.data?.value
  const balanceText = value !== undefined ? formatLamports(value) : balance.isError ? 'Could not load' : 'Loading…'

  return (
    <View style={{ gap: 12 }}>
      <Num size={22}>{name}</Num>
      <Body muted>{genesisText}</Body>
      <Row>
        <Body>Network</Body>
        <Body>{cluster.label}</Body>
      </Row>
      <Row>
        <Body>Balance</Body>
        <Num size={16}>{balanceText}</Num>
      </Row>
      {balance.isError ? <Button label="Reload balance" kind="outline" onPress={() => void balance.refetch()} /> : null}
      <Button label="Recent activity" kind="outline" onPress={() => router.push('/activity')} />
      <Button label={busy ? 'Disconnecting…' : 'Disconnect'} kind="outline" disabled={busy} onPress={onDisconnect} />
    </View>
  )
}
