import { createMMKV } from 'react-native-mmkv'

/** Results, settings and cached rounds all live in this one store. */
export const flinchStorage = createMMKV({ id: 'flinch' })

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = flinchStorage.getString(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function writeJson(key: string, value: unknown) {
  try {
    flinchStorage.set(key, JSON.stringify(value))
  } catch {
    // Storage full or unavailable: the game still works, it just forgets.
  }
}
