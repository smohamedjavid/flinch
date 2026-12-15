import { atom } from 'nanostores'
import { describe, expect, it } from 'vitest'

import { forgetApproval } from './use-switch-network'

function fakeStore(auth: Record<string, unknown> | null) {
  const saved: unknown[] = []
  return {
    saved,
    $accounts: atom((auth?.accounts as never) ?? null),
    $selectedAccount: atom((auth?.selectedAccount as never) ?? undefined),
    persist: async (a: unknown) => void saved.push(a),
  }
}

describe('switching network while a wallet is connected', () => {
  it('keeps the account and drops the approval token', async () => {
    const account = { address: 'A', addressBase64: 'QQ==' }
    const store = fakeStore({ accounts: [account], selectedAccount: account, authToken: 'old-token' })
    await forgetApproval(store as never)
    expect(store.saved).toHaveLength(1)
    const next = store.saved[0] as Record<string, unknown>
    expect(next.selectedAccount).toBe(account)
    expect(next.accounts).toEqual([account])
    expect(next.authToken).toBeUndefined()
    expect(JSON.parse(JSON.stringify(next))).not.toHaveProperty('authToken')
  })

  it('does nothing without a connected wallet', async () => {
    const store = fakeStore(null)
    await forgetApproval(store as never)
    expect(store.saved).toEqual([])
  })
})
