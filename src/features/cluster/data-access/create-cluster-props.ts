import { createMMKV } from 'react-native-mmkv'
import { createClusterStore, type ClusterStore } from '@/features/cluster/data-access/cluster-store'
import { createMmkvCache } from '@/features/cluster/data-access/mmkv-cache'

// A new key: the template's old value (Devnet, Mainnet without a URL) must not carry over.
export const APP_CLUSTER_STORAGE_KEY = 'flinch:network'
export const APP_STORAGE_ID = 'flinch'

const storage = createMMKV({ id: APP_STORAGE_ID })

export interface ClusterProviderConfig {
  store: ClusterStore
}

export function createClusterProps(): ClusterProviderConfig {
  const store = createClusterStore({
    cache: createMmkvCache({ storage, storageKey: APP_CLUSTER_STORAGE_KEY }),
  })
  return { store }
}
