import { describe, expect, it } from 'vitest'

import { createClusterStore, findCluster, otherCluster } from './cluster-store'
import type { SyncCache } from './sync-cache'

function memoryCache(initial?: unknown): SyncCache<unknown> & { value: unknown } {
  const cache = {
    value: initial,
    clear: () => void (cache.value = undefined),
    get: () => cache.value,
    set: (v: unknown) => void (cache.value = v),
  }
  return cache
}

describe('network store', () => {
  it('starts on Mainnet with the public RPC', () => {
    const store = createClusterStore({ cache: memoryCache() })
    expect(store.$clusterId.get()).toBe('solana:mainnet')
    expect(store.$cluster.get().id).toBe('solana:mainnet')
    expect(store.$cluster.get().url).toBe('https://api.mainnet-beta.solana.com')
  })

  it('remembers Devnet across launches', () => {
    const cache = memoryCache()
    createClusterStore({ cache }).setCluster('solana:devnet')
    const again = createClusterStore({ cache })
    expect(again.$cluster.get().id).toBe('solana:devnet')
    expect(again.$cluster.get().url).toBe('https://api.devnet.solana.com')
  })

  it('falls back to Mainnet for unknown or old stored values', () => {
    expect(createClusterStore({ cache: memoryCache('solana:testnet') }).$clusterId.get()).toBe('solana:mainnet')
    const templateShape = { clusterId: 'solana:devnet', clusters: [{ id: 'solana:mainnet', url: '' }] }
    expect(createClusterStore({ cache: memoryCache(templateShape) }).$cluster.get().url).toBe(
      'https://api.mainnet-beta.solana.com',
    )
  })

  it('refuses a network it does not know', () => {
    const store = createClusterStore({ cache: memoryCache() })
    expect(() => store.setCluster('solana:testnet' as never)).toThrow()
    expect(store.$clusterId.get()).toBe('solana:mainnet')
  })

  it('names the other network', () => {
    expect(otherCluster('solana:mainnet').label).toBe('Devnet')
    expect(otherCluster('solana:devnet').label).toBe('Mainnet')
    expect(findCluster(undefined).label).toBe('Mainnet')
  })
})
