import { FEE_RATE, START_CASH } from './constants'
import type { Trade } from './types'

export interface WalletState {
  cash: number
  /** Units held; 0 when out. */
  units: number
  /** Cash put in at the open buy, before its fee; null when out. */
  invested: number | null
  openBuy: { ms: number; price: number } | null
  trades: Trade[]
}

export function createWallet(): WalletState {
  return { cash: START_CASH, units: 0, invested: null, openBuy: null, trades: [] }
}

export function isHolding(w: WalletState): boolean {
  return w.openBuy !== null
}

/** Buy with all cash. Does nothing when already holding or broke. */
export function buy(w: WalletState, price: number, ms: number): WalletState {
  if (w.openBuy || w.cash <= 0 || price <= 0) return w
  return {
    ...w,
    cash: 0,
    units: (w.cash * (1 - FEE_RATE)) / price,
    invested: w.cash,
    openBuy: { ms, price },
  }
}

/** Sell everything. Does nothing when not holding. */
export function sell(w: WalletState, price: number, ms: number): WalletState {
  if (!w.openBuy || w.invested === null) return w
  const proceeds = w.units * price * (1 - FEE_RATE)
  const trade: Trade = {
    buyMs: w.openBuy.ms,
    sellMs: ms,
    buyPrice: w.openBuy.price,
    sellPrice: price,
    pnlPct: (proceeds / w.invested - 1) * 100,
  }
  return { cash: proceeds, units: 0, invested: null, openBuy: null, trades: [...w.trades, trade] }
}

/** Value of the wallet at a price, as if sold now (after the sell cost). */
export function valueAt(w: WalletState, price: number): number {
  return w.openBuy ? w.units * price * (1 - FEE_RATE) : w.cash
}

/** Live gain or loss of the current hold, in percent of the money put in; null when out. */
export function holdGainPct(w: WalletState, price: number): number | null {
  if (!w.openBuy || w.invested === null) return null
  return (valueAt(w, price) / w.invested - 1) * 100
}

/** Sells anything still held at the last price of the round. */
export function finish(w: WalletState, lastPrice: number, endMs: number): WalletState {
  return sell(w, lastPrice, endMs)
}
