import type { Lamports } from '@solana/kit'

/** Thrown when the wallet cannot cover the network fee, so callers can offer a way to get SOL. */
export class InsufficientSolError extends Error {
  constructor() {
    super('Not enough SOL to pay transaction fees on this cluster.')
    this.name = 'InsufficientSolError'
  }
}

export function assertCanPayTransactionFee({ balance, fee }: { balance: Lamports; fee: Lamports | null }) {
  if (fee === null) {
    throw new Error('Unable to estimate the transaction fee. Try again with a fresh blockhash.')
  }
  if (balance < fee) {
    throw new InsufficientSolError()
  }
}
