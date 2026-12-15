import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

import { buzzBuy, buzzSell, feel, roundOver, stopFeeling, thump, tick } from './data-access/haptics'
import { saveResult } from './data-access/results-store'
import { onRoundFinished } from './data-access/on-round-finished'
import { ROUND_MS } from './engine/constants'
import { shouldAbandon } from './engine/background'
import { feelAtStep, stepIndexAt } from './engine/blind'
import { candleIndexAt, isBigMove, pathUpTo, priceAt } from './engine/playback'
import { buildResult } from './engine/result'
import type { Round, RoundMode, RoundResult } from './engine/types'
import { targetDomain, widen } from './ui/chart-geometry'
import type { Domain } from './ui/chart-geometry'
import { buy, createWallet, finish, sell } from './engine/wallet'
import type { WalletState } from './engine/wallet'

export const COUNTDOWN_MS = 3000

export interface RunState {
  /** Seconds left in the 3-2-1, or 0 once playing. */
  countdown: number
  elapsedMs: number
  wallet: WalletState
  done: boolean
  /** The app left the screen for too long: the round was stopped and nothing was saved. */
  abandoned: boolean
  domain: Domain
}

/**
 * Drives one round off the clock: 3-2-1, then 60 seconds of playback.
 * Press and release call hold() and release(); at 60 seconds anything still held is sold at the last price,
 * the result is saved, onRoundFinished fires, and `onDone` gets the result.
 * `dateUtc` is the UTC day the round started on, so a round that runs past midnight is saved under its own day.
 * If the app is away for more than 3 seconds the round is abandoned: nothing is saved and `abandoned` turns true.
 * In a blind round the phone plays the price as vibration, one pattern per 250 ms step, instead of a tick per candle.
 */
export function useRoundRun(
  round: Round,
  mode: RoundMode,
  dateUtc: string,
  onDone: (r: RoundResult) => void,
  smooth: boolean,
) {
  const [state, setState] = useState<RunState>(() => ({
    countdown: 3,
    elapsedMs: 0,
    wallet: createWallet(),
    done: false,
    abandoned: false,
    domain: targetDomain(pathUpTo(round.candles, 0), []),
  }))
  const wallet = useRef<WalletState>(state.wallet)
  const startAt = useRef<number | null>(null)
  const lastCandle = useRef(-1)
  const lastStep = useRef(-1)
  const lastFrameAt = useRef<number | null>(null)
  const abandonRef = useRef<(() => void) | null>(null)
  const finished = useRef(false)
  const doneCb = useRef(onDone)
  const smoothRef = useRef(smooth)
  const domainRef = useRef<Domain | null>(null)
  useEffect(() => {
    doneCb.current = onDone
    smoothRef.current = smooth
  })

  useEffect(() => {
    startAt.current = Date.now() + COUNTDOWN_MS
    lastFrameAt.current = null
    let raf = 0
    const abandon = () => {
      if (finished.current) return
      finished.current = true
      cancelAnimationFrame(raf)
      stopFeeling()
      setState((s) => ({ ...s, abandoned: true }))
    }
    abandonRef.current = abandon
    const frame = () => {
      const now = Date.now()
      // Frames stop while the app is in the background. A long gap means the player was gone.
      if (lastFrameAt.current !== null && shouldAbandon(now - lastFrameAt.current)) {
        abandon()
        return
      }
      lastFrameAt.current = now
      const t = now - (startAt.current ?? now)
      if (t < 0) {
        setState((s) => ({ ...s, countdown: Math.ceil(-t / 1000) }))
        raf = requestAnimationFrame(frame)
        return
      }
      const elapsed = Math.min(t, ROUND_MS)
      if (mode === 'blind') {
        const step = stepIndexAt(elapsed)
        if (step !== lastStep.current && elapsed < ROUND_MS) {
          lastStep.current = step
          feel(feelAtStep(round.candles, step).pattern)
        }
      } else {
        const idx = candleIndexAt(elapsed)
        if (idx !== lastCandle.current && elapsed < ROUND_MS) {
          lastCandle.current = idx
          if (isBigMove(round.candles[idx])) thump()
          else tick()
        }
      }
      if (t >= ROUND_MS) {
        if (finished.current) return
        finished.current = true
        const wasHolding = wallet.current.openBuy !== null
        wallet.current = finish(wallet.current, priceAt(round.candles, ROUND_MS), ROUND_MS)
        if (mode === 'blind') roundOver()
        else if (wasHolding) buzzSell()
        const result = buildResult(round, wallet.current, { mode, dateUtc, playedAt: Date.now() })
        saveResult(result)
        onRoundFinished(result)
        setState((s) => ({ ...s, countdown: 0, elapsedMs: ROUND_MS, wallet: wallet.current, done: true }))
        doneCb.current(result)
        return
      }
      const open = wallet.current.openBuy
      domainRef.current = widen(
        domainRef.current,
        targetDomain(pathUpTo(round.candles, elapsed), open ? [open.price] : []),
        smoothRef.current,
      )
      setState({
        countdown: 0,
        elapsedMs: elapsed,
        wallet: wallet.current,
        done: false,
        abandoned: false,
        domain: domainRef.current,
      })
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      abandonRef.current = null
      if (mode === 'blind') stopFeeling()
    }
  }, [round, mode, dateUtc])

  // Leaving the app for more than a few seconds ends the round. The frame loop catches this too; this covers
  // a phone that keeps running frames in the background.
  useEffect(() => {
    let leftAt: number | null = null
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        if (leftAt !== null && shouldAbandon(Date.now() - leftAt)) abandonRef.current?.()
        leftAt = null
      } else if (leftAt === null) {
        leftAt = Date.now()
      }
    })
    return () => sub.remove()
  }, [])

  const playingMs = () => {
    if (startAt.current === null || finished.current) return null
    const t = Date.now() - startAt.current
    return t >= 0 && t < ROUND_MS ? t : null
  }

  const hold = useCallback(() => {
    const t = playingMs()
    if (t === null || wallet.current.openBuy) return
    wallet.current = buy(wallet.current, priceAt(round.candles, t), t)
    buzzBuy()
  }, [round])

  const release = useCallback(() => {
    const t = playingMs()
    if (t === null || !wallet.current.openBuy) return
    wallet.current = sell(wallet.current, priceAt(round.candles, t), t)
    buzzSell()
  }, [round])

  return { state, hold, release }
}
