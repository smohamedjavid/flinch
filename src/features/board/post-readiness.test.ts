import { describe, expect, it } from 'vitest'

import { RENT_EXEMPT_MINIMUM_LAMPORTS } from '@/features/wallet/util/assert-can-pay-transaction-fee'
import { BASE_FEE_LAMPORTS, postReadiness } from './post-readiness'

describe('post readiness', () => {
  it('is the 5,000 lamport base fee and the 0-byte rent-exempt minimum', () => {
    expect(BASE_FEE_LAMPORTS).toBe(5000n)
    expect(RENT_EXEMPT_MINIMUM_LAMPORTS).toBe(890_880n)
  })

  it('needs exactly the fee, or the fee plus the rent-exempt minimum', () => {
    const fee = 5000n
    expect(postReadiness('solana:mainnet', 0n)).toBe('low-mainnet')
    expect(postReadiness('solana:mainnet', 4999n)).toBe('low-mainnet')
    expect(postReadiness('solana:mainnet', fee)).toBe('ready')
    expect(postReadiness('solana:mainnet', fee + 1n)).toBe('low-mainnet')
    expect(postReadiness('solana:mainnet', fee + 890_879n)).toBe('low-mainnet')
    expect(postReadiness('solana:mainnet', fee + 890_880n)).toBe('ready')
    expect(postReadiness('solana:devnet', 0n)).toBe('low-devnet')
    expect(postReadiness('solana:devnet', fee + 1n)).toBe('low-devnet')
    expect(postReadiness('solana:devnet', 1_000_000n)).toBe('ready')
    expect(postReadiness('solana:mainnet', undefined)).toBe('ready')
  })
})
