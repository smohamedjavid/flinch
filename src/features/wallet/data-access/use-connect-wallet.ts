import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useCallback, useState } from 'react'

import { isWalletConnectionCanceled } from '@/features/wallet/ui/wallet-ui-connect-button'
import { formatError } from '@/features/wallet/util/format-error'

/** A short plain sentence for a failed wallet request. */
export function walletErrorSentence(e: unknown): string {
  if (isWalletConnectionCanceled(e)) return 'The wallet request was closed before it finished. Nothing changed.'
  const code = e !== null && typeof e === 'object' && 'code' in e ? String(e.code) : ''
  if (code === 'ERROR_WALLET_NOT_FOUND' || formatError(e).includes('no installed wallet')) {
    return 'No Solana wallet app was found on this phone. Install one, then try again.'
  }
  if (code === '-1' || code === '-3' || /declin|reject|cancel/i.test(formatError(e))) {
    return 'The wallet said no. Nothing was signed or sent.'
  }
  if (code === '-4') return 'The wallet signed but could not send the transaction. Try again in a moment.'
  return `The wallet request failed: ${formatError(e)}`
}

/**
 * Connect and disconnect with plain-sentence errors, for screens in the game's look.
 * Uses the same cancel detection as the template's connect button.
 */
export function useConnectWallet() {
  const { connect, disconnect } = useMobileWallet()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      if (busy) return
      setBusy(true)
      setError(null)
      try {
        await action()
      } catch (e) {
        setError(walletErrorSentence(e))
      } finally {
        setBusy(false)
      }
    },
    [busy],
  )

  return {
    busy,
    error,
    connect: () => run(connect),
    disconnect: () => run(disconnect),
  }
}
