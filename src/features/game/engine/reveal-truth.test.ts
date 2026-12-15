import { describe, expect, it } from 'vitest'

import { afterRows, afterSentence, aliveLine, liquidityDisagrees, revealSentence, shouldAbandon } from './index'
import type { Candle, Round } from './index'

const flat = (p: number): Candle => [p, p, p, p, 100]

function round(over: Partial<Round> = {}, end = 3.07): Round {
  const candles: Candle[] = [
    ...Array.from({ length: 59 }, () => [1, 1.1, 0.95, 1.05, 100] as Candle),
    [end, end, end, end, 100],
  ]
  return {
    version: 1,
    pool: 'pool1',
    created: '2026-12-14T10:17:44Z',
    token: { name: 'Quantum Cracking', symbol: 'QC', address: 'addr' },
    dex: 'PumpSwap',
    candles,
    hour: { end, high: 3.5, low: 0.9, volume_usd: 1, active_minutes: 60 },
    after: { h6: 1.04, h24: null, h48: null, now: 1.04 },
    today: { checked: '2026-12-14T19:00:00Z', liquidity_usd: 0, volume_24h_usd: 194830.26 },
    ...over,
  }
}

describe('afterRows', () => {
  it('labels the rows by what they are, with the date the check was made', () => {
    const rows = afterRows(round())
    expect(rows.map((r) => r.label)).toEqual(['6 hours after', '24 hours after', 'When checked, 14 Dec'])
    expect(rows[0].value).toBe('×1.04')
    expect(rows[2].value).toBe('×1.04')
  })

  it('takes the date from today.checked, not from the clock', () => {
    const rows = afterRows(round({ today: { checked: '2026-12-31T23:59:00Z', liquidity_usd: 1, volume_24h_usd: 1 } }))
    expect(rows[2].label).toBe('When checked, 31 Dec')
  })

  it('shows a dash with a reason when the token was too young at the check', () => {
    const rows = afterRows(round())
    expect(rows[1]).toEqual({
      label: '24 hours after',
      value: '-',
      note: 'not 24 hours old when this was checked',
    })
    expect(rows[0].note).toBeUndefined()
  })

  it('shows a dash and no reason when the token was old enough but there is no price', () => {
    const rows = afterRows(
      round({
        created: '2026-12-10T00:00:00Z',
        after: { h6: null, h24: null, h48: null, now: null },
      }),
    )
    expect(rows[0]).toEqual({ label: '6 hours after', value: '-' })
    expect(rows[1]).toEqual({ label: '24 hours after', value: '-' })
    expect(rows[2].value).toBe('-')
  })

  it('shows a real 24 hour value once the refresh has filled it in', () => {
    const rows = afterRows(round({ after: { h6: 1.04, h24: 0.5, h48: null, now: 0.4 } }))
    expect(rows[1]).toEqual({ label: '24 hours after', value: '×0.50' })
  })

  it('never prints an em dash or the old wording', () => {
    for (const r of afterRows(round())) expect(JSON.stringify(r)).not.toMatch(/—|not yet known|Today/)
  })
})

describe('aliveLine', () => {
  const t = (l: number | null, v: number | null) => ({
    checked: '2026-12-14T19:00:00Z',
    liquidity_usd: l,
    volume_24h_usd: v,
  })

  it('states the two facts, not a verdict, when liquidity says none and volume says plenty', () => {
    const line = aliveLine(t(0, 194830.26)) as string
    expect(line).toContain('$194,830')
    expect(line).toContain('do not agree')
    expect(line).not.toMatch(/\$0 of liquidity/)
    expect(line).not.toMatch(/Not trading/i)
    expect(aliveLine(t(0.0017, 194830))).toContain('do not agree')
  })

  it('says still trading with both numbers when both are healthy', () => {
    expect(aliveLine(t(12_300, 44_000))).toBe(
      'Still trading when checked: $12,300 of liquidity, $44,000 traded in 24 hours.',
    )
  })

  it('says thin or quiet otherwise, only with numbers it has', () => {
    expect(aliveLine(t(2_000, 50_000))).toBe('Thin when checked: $2,000 of liquidity, $50,000 traded in 24 hours.')
    expect(aliveLine(t(9_000, 200))).toBe('Quiet when checked: $9,000 of liquidity, $200 traded in 24 hours.')
    expect(aliveLine(t(0, 12))).toBe('Quiet when checked: no liquidity reported, $12 traded in 24 hours.')
    expect(aliveLine(t(null, 400))).toBe('Quiet when checked: $400 traded in 24 hours.')
    expect(aliveLine(t(null, null))).toBeNull()
  })

  it('only calls the numbers a disagreement when volume is real', () => {
    expect(liquidityDisagrees(0, 5000)).toBe(true)
    expect(liquidityDisagrees(0, 999)).toBe(false)
    expect(liquidityDisagrees(5000, 5000)).toBe(false)
    expect(liquidityDisagrees(null, 5000)).toBe(false)
  })
})

describe('what happened after the hour', () => {
  it('says the crash after the daily 15 Dec hour: 3.07 at the end, 1.04 six hours later', () => {
    expect(afterSentence(round())).toBe('Six hours later it was at ×1.04, down 66% from ×3.07 at the end of the hour.')
    expect(revealSentence(round())).toContain(
      'Six hours later it was at ×1.04, down 66% from ×3.07 at the end of the hour.',
    )
  })

  it('says nothing when later prices stay near the end of the hour', () => {
    expect(afterSentence(round({ after: { h6: 3.0, h24: 3.3, h48: null, now: 2.9 } }))).toBeNull()
    expect(afterSentence(round({ after: { h6: null, h24: null, h48: null, now: null } }))).toBeNull()
  })

  it('picks the move that mattered most, and says up as well as down', () => {
    expect(afterSentence(round({ after: { h6: 2.0, h24: 9.21, h48: null, now: 2.0 } }))).toBe(
      'A day later it was at ×9.21, up 200% from ×3.07 at the end of the hour.',
    )
    const s = afterSentence(round({ after: { h6: 3.0, h24: null, h48: null, now: 0.3 } })) as string
    expect(s).toBe('When checked on 14 Dec it was at ×0.30, down 90% from ×3.07 at the end of the hour.')
  })

  it('leaves the hour sentence alone when nothing mattered', () => {
    const r = round({ after: { h6: 3.0, h24: null, h48: null, now: 3.0 } })
    expect(revealSentence(r)).toBe('It more than doubled: the hour ended at ×3.1.')
  })
})

describe('leaving the app during a round', () => {
  it('abandons after more than 3 seconds away, not before', () => {
    expect(shouldAbandon(0)).toBe(false)
    expect(shouldAbandon(3000)).toBe(false)
    expect(shouldAbandon(3001)).toBe(true)
    expect(shouldAbandon(60_000)).toBe(true)
  })
})

void flat
