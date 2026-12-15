import { lamports } from '@solana/kit'

import { canPayFee } from '@/features/wallet/util/assert-can-pay-transaction-fee'

/** Base fee for one signature: 5,000 lamports, about 0.000005 SOL. Shown before posting. */
export const BASE_FEE_LAMPORTS = lamports(5000n)

/** What the post panel can offer, from the network and the last balance read (undefined while unknown). */
export type PostReadiness = 'ready' | 'low-mainnet' | 'low-devnet'

/**
 * While the balance is known to be too low there is nothing to send; an unknown balance does not block.
 * Too low means the fee would leave a non-zero balance under the rent-exempt minimum (see canPayFee).
 */
export function postReadiness(clusterId: string, balance: bigint | undefined): PostReadiness {
  if (balance === undefined || canPayFee(balance, BASE_FEE_LAMPORTS)) return 'ready'
  return clusterId === 'solana:mainnet' ? 'low-mainnet' : 'low-devnet'
}
