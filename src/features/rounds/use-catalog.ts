import { useStore } from '@nanostores/react'
import { useEffect } from 'react'

import { catalogStore, refreshCatalog } from './rounds-loader'

export function useCatalog() {
  const catalog = useStore(catalogStore)
  useEffect(() => {
    void refreshCatalog()
  }, [])
  return catalog
}
