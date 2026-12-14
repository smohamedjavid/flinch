import * as Haptics from 'expo-haptics'

import { settingsStore } from './settings-store'

function on() {
  return settingsStore.get().haptics
}

function run(p: Promise<unknown>) {
  p.catch(() => undefined)
}

/** Light tick, once per candle. */
export function tick() {
  if (on()) run(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light))
}

/** Heavy thump for a candle that moved more than 10%. */
export function thump() {
  if (on()) run(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy))
}

export function buzzBuy() {
  if (on()) run(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success))
}

export function buzzSell() {
  if (on()) run(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning))
}
