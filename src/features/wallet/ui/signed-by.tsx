import type { Address } from '@solana/kit'
import type { StyleProp, TextStyle } from 'react-native'

import { Body } from '@/features/game/ui/ui'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { ellipsify } from '@/features/wallet/util/ellipsify'

/** The wallet's primary .skr name when it has one, else the shortened address. Empty without an address. */
export function useWalletName(address: string | undefined): string {
  const { data } = useGetPrimarySkrDomain(address as Address | undefined)
  return data ? String(data) : address ? ellipsify(address, 4) : ''
}

export function SignedBy({ signer, muted, style }: { signer: string; muted?: boolean; style?: StyleProp<TextStyle> }) {
  const name = useWalletName(signer)
  return (
    <Body muted={muted} style={style}>
      Signed by {name}
    </Body>
  )
}
