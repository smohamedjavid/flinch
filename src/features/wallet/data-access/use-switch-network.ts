import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useCallback } from 'react'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { findCluster, otherCluster } from '@/features/cluster/data-access/cluster-store'

type WalletStore = ReturnType<typeof useMobileWallet>['store']
type StoredAuthorization = Parameters<WalletStore['persist']>[0]

/**
 * Keeps the connected account but drops the wallet's approval token. The wallet approved Flinch for one network;
 * without the token, the next sign or send asks the wallet to approve Flinch again for the network now chosen,
 * the same request as a first connect, instead of reusing an approval made for the other network.
 */
export async function forgetApproval(store: Pick<WalletStore, '$accounts' | '$selectedAccount' | 'persist'>) {
  const accounts = store.$accounts.get()
  const selectedAccount = store.$selectedAccount.get()
  if (!accounts || !selectedAccount) return
  await store.persist({ accounts, selectedAccount, authToken: undefined } as unknown as StoredAuthorization)
}

/** The chosen network, the other one, and a switch that also makes the wallet approve the new network. */
export function useSwitchNetwork() {
  const { cluster, setCluster } = useAppCluster()
  const { store } = useMobileWallet()
  const current = findCluster(cluster.id)
  const other = otherCluster(cluster.id)

  const switchTo = useCallback(
    (id: SolanaClusterId) => {
      if (id === current.id) return
      setCluster(id)
      void forgetApproval(store).catch(() => undefined)
    },
    [current.id, setCluster, store],
  )

  return { current, other, switchTo }
}
