import { describe, expect, it } from 'vitest'

import { PlainError, walletProblem } from './wallet-errors'

const withCode = (code: string | number, message = 'raw') => Object.assign(new Error(message), { code })

describe('wallet problems in plain words', () => {
  it('keeps plain errors as they are', () => {
    expect(walletProblem(new PlainError('This round has too many trades to post.'))).toEqual({
      text: 'This round has too many trades to post.',
    })
  })

  it('reads cancels, missing wallets and refusals', () => {
    expect(walletProblem(withCode('ERROR_ASSOCIATION_CANCELLED')).text).toMatch(/closed before it finished/)
    expect(walletProblem(withCode('ERROR_WALLET_NOT_FOUND')).text).toMatch(/No Solana wallet app/)
    expect(walletProblem(withCode(-3)).text).toBe('The wallet said no. Nothing was signed or sent.')
    expect(walletProblem(new Error('User rejected the request')).text).toMatch(/said no/)
    expect(walletProblem(withCode(-4)).text).toMatch(/could not send/)
  })

  it('names the network when the wallet does not approve it', () => {
    const p = walletProblem(withCode(-1, 'authorization request failed'), 'Mainnet')
    expect(p.text).toBe('The wallet did not approve Flinch on Mainnet. Nothing was signed or sent.')
    expect(p.detail).toBe('authorization request failed')
  })

  it('says the network is unreachable and keeps the raw text small', () => {
    const p = walletProblem(new TypeError('Network request failed'), 'Devnet')
    expect(p.text).toBe('Could not reach Devnet. Check the connection and try again.')
    expect(p.detail).toBe('Network request failed')
    expect(walletProblem(new Error('HTTP error (429): Too Many Requests'), 'Mainnet').text).toMatch(/Could not reach/)
  })

  it('never puts the raw error in the sentence', () => {
    const raw = 'SolanaError: something odd\n  at stack line'
    const p = walletProblem(new Error(raw))
    expect(p.text).toBe('The wallet request did not finish. Try again.')
    expect(p.text).not.toContain('something odd')
    expect(p.detail).toBe('SolanaError: something odd')
    expect(walletProblem(new Error('x'.repeat(400))).detail!.length).toBeLessThanOrEqual(160)
  })
})
