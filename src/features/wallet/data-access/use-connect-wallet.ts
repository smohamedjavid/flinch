import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useCallback, useState } from 'react'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { walletProblem, type WalletProblem } from '@/features/wallet/util/wallet-errors'

/** Connect and disconnect with plain-sentence errors, for screens in the game's look. */
export function useConnectWallet() {
  const { connect, disconnect } = useMobileWallet()
  const { cluster } = useAppCluster()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<WalletProblem | null>(null)

  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      if (busy) return
      setBusy(true)
      setError(null)
      try {
        await action()
      } catch (e) {
        setError(walletProblem(e, cluster.label))
      } finally {
        setBusy(false)
      }
    },
    [busy, cluster.label],
  )

  return {
    busy,
    error,
    connect: () => run(connect),
    disconnect: () => run(disconnect),
  }
}
