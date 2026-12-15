import * as Haptics from 'expo-haptics'
import { Platform, Vibration } from 'react-native'

import { ROUND_OVER_PATTERN } from '../engine/blind'

import { settingsStore } from './settings-store'

/** The haptics switch on Home. */
export function hapticsOn() {
  return settingsStore.get().haptics
}

function run(p: Promise<unknown>) {
  p.catch(() => undefined)
}

/** Light tick, once per candle. */
export function tick() {
  if (hapticsOn()) run(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light))
}

/** Heavy thump for a candle that moved more than 10%. */
export function thump() {
  if (hapticsOn()) run(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy))
}

export function buzzBuy() {
  if (hapticsOn()) run(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success))
}

export function buzzSell() {
  if (hapticsOn()) run(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning))
}

/**
 * Whether this device can play a blind round. React Native has no way to ask for a vibration motor, so this only
 * rules out platforms known to have none (the web build). The switch on Home is checked separately.
 */
export function vibrationAvailable(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios'
}

/** One blind-round step: a pattern from engine/blind, played through the Vibration API so it can carry timing. */
export function feel(pattern: number[]) {
  if (hapticsOn() && pattern.length > 0) Vibration.vibrate(pattern)
}

/** Three even pulses when a blind round ends. */
export function roundOver() {
  if (hapticsOn()) Vibration.vibrate(ROUND_OVER_PATTERN)
}

export function stopFeeling() {
  Vibration.cancel()
}
