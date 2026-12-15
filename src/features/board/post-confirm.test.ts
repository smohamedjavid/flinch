import { describe, expect, it } from 'vitest'

import { errText, postOutcomeOf, waitForPost, type SignatureStatusLike } from './post-confirm'

function clock() {
  let t = 0
  return { now: () => t, sleep: async (ms: number) => void (t += ms), elapsed: () => t }
}

describe('post confirmation', () => {
  it('counts only confirmed or finalized with no error as posted', () => {
    expect(postOutcomeOf(null)).toEqual({ status: 'pending' })
    expect(postOutcomeOf({ confirmationStatus: 'processed', err: null })).toEqual({ status: 'pending' })
    expect(postOutcomeOf({ confirmationStatus: 'confirmed', err: null })).toEqual({ status: 'confirmed' })
    expect(postOutcomeOf({ confirmationStatus: 'finalized', err: null })).toEqual({ status: 'confirmed' })
    expect(
      postOutcomeOf({ confirmationStatus: 'confirmed', err: { InsufficientFundsForRent: { account_index: 0 } } }),
    ).toEqual({ status: 'failed', err: { InsufficientFundsForRent: { account_index: 0 } } })
  })

  it('polls about every 2 seconds until confirmed, riding out failed reads', async () => {
    const c = clock()
    const replies: (SignatureStatusLike | Error)[] = [null, new Error('429'), { confirmationStatus: 'processed' }]
    let calls = 0
    const outcome = await waitForPost(
      async () => {
        const i = calls++
        if (i >= replies.length) return { confirmationStatus: 'confirmed', err: null }
        const r = replies[i]
        if (r instanceof Error) throw r
        return r
      },
      { now: c.now, sleep: c.sleep },
    )
    expect(outcome).toEqual({ status: 'confirmed' })
    expect(calls).toBe(4)
    expect(c.elapsed()).toBe(6000)
  })

  it('stops with an error status', async () => {
    const c = clock()
    const outcome = await waitForPost(async () => ({ confirmationStatus: 'processed', err: 'BlockhashNotFound' }), c)
    expect(outcome).toEqual({ status: 'failed', err: 'BlockhashNotFound' })
  })

  it('gives up as pending after about 40 seconds', async () => {
    const c = clock()
    let calls = 0
    const outcome = await waitForPost(async () => {
      calls++
      throw new Error('429 Too Many Requests')
    }, c)
    expect(outcome).toEqual({ status: 'pending' })
    expect(c.elapsed()).toBe(40_000)
    expect(calls).toBe(21)
  })

  it('writes the error as short text', () => {
    expect(errText({ InstructionError: [0, { Custom: 1n }] })).toBe('{"InstructionError":[0,{"Custom":"1"}]}')
  })
})
