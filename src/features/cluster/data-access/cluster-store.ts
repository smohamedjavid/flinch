import { atom, computed } from 'nanostores'
import { createSolanaDevnet, createSolanaMainnet } from '@wallet-ui/react-native-kit'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'

import type { SyncCache } from '@/features/cluster/data-access/sync-cache'

export interface AppCluster {
  id: SolanaClusterId
  label: string
  url: string
}

export interface ClusterStoreContext {
  cache: SyncCache<unknown>
}

export const MAINNET_ID = 'solana:mainnet' as SolanaClusterId
export const DEVNET_ID = 'solana:devnet' as SolanaClusterId

/** Posts go to Mainnet unless the player picks Devnet. Both use the public RPC; no key is needed. */
export const DEFAULT_CLUSTER_ID = MAINNET_ID

export const CLUSTERS: readonly AppCluster[] = [
  { id: MAINNET_ID, label: 'Mainnet', url: 'https://api.mainnet-beta.solana.com' },
  { id: DEVNET_ID, label: 'Devnet', url: 'https://api.devnet.solana.com' },
]

/** The network with this id, or Mainnet for anything unknown (including old stored values). */
export function findCluster(clusterId: unknown): AppCluster {
  return CLUSTERS.find((c) => c.id === clusterId) ?? CLUSTERS[0]
}

/** The network the quiet "Use …" control switches to. */
export function otherCluster(clusterId: SolanaClusterId | string): AppCluster {
  return findCluster(clusterId === MAINNET_ID ? DEVNET_ID : MAINNET_ID)
}

function toSolanaCluster(cluster: AppCluster) {
  return cluster.id === DEVNET_ID
    ? createSolanaDevnet({ label: cluster.label, url: cluster.url })
    : createSolanaMainnet({ label: cluster.label, url: cluster.url })
}

/** Only the chosen network's id is stored, so it is remembered across launches; the URLs are fixed in the app. */
export function createClusterStore(context: ClusterStoreContext) {
  const { cache } = context
  const $clusterId = atom<SolanaClusterId>(findCluster(cache.get()).id)
  const $cluster = computed($clusterId, (id) => toSolanaCluster(findCluster(id)))

  function setCluster(clusterId: SolanaClusterId) {
    const next = findCluster(clusterId)
    if (next.id !== clusterId) throw new Error(`Unknown network ${clusterId}.`)
    cache.set(next.id)
    $clusterId.set(next.id)
  }

  return { $cluster, $clusterId, clusters: CLUSTERS, setCluster }
}

export type ClusterStore = ReturnType<typeof createClusterStore>
