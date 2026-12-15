import { describe, expect, it } from 'vitest'

import { postOn, postsOf, withPost } from './result-posts'

describe('result posts per network', () => {
  it('keeps one post per network', () => {
    const posts = withPost(withPost(undefined, 'solana:devnet', { tx: 'd1' }), 'solana:mainnet', { tx: 'm1' })
    expect(postOn({ posts }, 'solana:devnet')?.tx).toBe('d1')
    expect(postOn({ posts }, 'solana:mainnet')?.tx).toBe('m1')
    expect(postsOf({ posts }).map((p) => p.tx)).toEqual(['d1', 'm1'])
  })

  it('a Devnet post does not block Mainnet', () => {
    const posts = withPost(undefined, 'solana:devnet', { tx: 'd1' })
    expect(postOn({ posts }, 'solana:mainnet')).toBeUndefined()
  })

  it('reads an older single post as belonging to the network it recorded', () => {
    const old = { postTx: 'o1', postCluster: 'solana:devnet', postClusterUrl: 'https://api.devnet.solana.com' }
    expect(postOn(old, 'solana:devnet')).toEqual({
      tx: 'o1',
      cluster: 'solana:devnet',
      clusterUrl: 'https://api.devnet.solana.com',
    })
    expect(postOn(old, 'solana:mainnet')).toBeUndefined()
    const both = { ...old, posts: withPost(undefined, 'solana:mainnet', { tx: 'm1' }) }
    expect(postsOf(both).map((p) => p.tx)).toEqual(['m1', 'o1'])
  })

  it('shows an older post with no network but blocks no network', () => {
    const old = { postTx: 'o1' }
    expect(postsOf(old)).toEqual([{ tx: 'o1', cluster: undefined, clusterUrl: undefined }])
    expect(postOn(old, 'solana:devnet')).toBeUndefined()
    expect(postOn(old, 'solana:mainnet')).toBeUndefined()
  })
})
