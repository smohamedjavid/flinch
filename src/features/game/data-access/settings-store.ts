import { atom } from 'nanostores'

import { readJson, writeJson } from './storage'

const KEY = 'flinch.settings.v1'

interface Settings {
  haptics: boolean
}

export const settingsStore = atom<Settings>({ haptics: true, ...readJson<Partial<Settings>>(KEY, {}) })

export function setHaptics(on: boolean) {
  const next = { ...settingsStore.get(), haptics: on }
  settingsStore.set(next)
  writeJson(KEY, next)
}
