import { getBase64Decoder } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { PlainError } from './wallet-errors'

export async function executeWalletSignMessage({
  text,
  signMessages,
}: {
  text: string
  signMessages: ReturnType<typeof useMobileWallet>['signMessages']
}) {
  const signedPayload = await signMessages(new TextEncoder().encode(text))

  if (!signedPayload) {
    throw new PlainError('The wallet did not return a signature. Nothing was saved.')
  }

  return getBase64Decoder().decode(signedPayload)
}
