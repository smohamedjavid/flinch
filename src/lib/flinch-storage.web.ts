import { createMMKV } from 'react-native-mmkv'
import type { FlinchStorage } from './flinch-storage'

// Expo renders routes in Node before hydration. Never read or share player data there.
export const flinchStorage: FlinchStorage =
  typeof window === 'undefined'
    ? { getString: () => undefined, set: () => {}, remove: () => false }
    : createMMKV({ id: 'flinch' })
