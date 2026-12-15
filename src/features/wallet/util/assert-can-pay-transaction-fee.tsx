import type { Lamports } from '@solana/kit'

import { PlainError } from './wallet-errors'

/**
 * Rent-exempt minimum for a 0-byte account, in lamports (getMinimumBalanceForRentExemption(0) on Mainnet and Devnet).
 * After paying the fee a wallet must hold either 0 lamports or at least this much, or the transaction fails with
 * InsufficientFundsForRent.
 */
export const RENT_EXEMPT_MINIMUM_LAMPORTS = 890_880n

/** True when paying `fee` leaves the wallet at exactly 0 or at or above the rent-exempt minimum. */
export function canPayFee(balance: bigint, fee: bigint): boolean {
  return balance === fee || balance >= fee + RENT_EXEMPT_MINIMUM_LAMPORTS
}

/** Thrown when the wallet cannot cover the network fee, so callers can say what is needed. */
export class InsufficientSolError extends Error {
  constructor() {
    super('Not enough SOL to pay transaction fees on this cluster.')
    this.name = 'InsufficientSolError'
  }
}

export function assertCanPayTransactionFee({ balance, fee }: { balance: Lamports; fee: Lamports | null }) {
  if (fee === null) {
    throw new PlainError('Could not work out the network fee. Try again in a moment.')
  }
  if (!canPayFee(balance, fee)) {
    throw new InsufficientSolError()
  }
}
