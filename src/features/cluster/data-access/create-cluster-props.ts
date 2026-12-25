import { flinchStorage } from '@/lib/flinch-storage'
import { createClusterStore, type ClusterStore } from '@/features/cluster/data-access/cluster-store'
import { createMmkvCache } from '@/features/cluster/data-access/mmkv-cache'

// A new key: the template's old value (Devnet, Mainnet without a URL) must not carry over.
export const APP_CLUSTER_STORAGE_KEY = 'flinch:network'

export interface ClusterProviderConfig {
  store: ClusterStore
}

export function createClusterProps(): ClusterProviderConfig {
  const store = createClusterStore({
    cache: createMmkvCache({ storage: flinchStorage, storageKey: APP_CLUSTER_STORAGE_KEY }),
  })
  return { store }
}
