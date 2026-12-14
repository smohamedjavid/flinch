import { useTheme } from '@/features/shell/data-access/use-theme'

export const PAPER = '#EEF0EC'
export const INK = '#15181D'
export const HIGHLIGHT = '#E6F23C'

export const fonts = {
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
  display: 'BigShouldersDisplay_800ExtraBold',
} as const

export interface Palette {
  isDark: boolean
  /** Paper in light mode, ink in dark mode. */
  bg: string
  /** Trace and text. */
  fg: string
  muted: string
  /** Held: the band and the held pad. Same in both modes. */
  held: string
  /** Text on the held colour. */
  onHeld: string
  rule: string
}

export function usePalette(): Palette {
  const { isDark } = useTheme()
  return {
    isDark,
    bg: isDark ? INK : PAPER,
    fg: isDark ? PAPER : INK,
    muted: isDark ? '#9A9EBB' : '#5B5F7A',
    held: HIGHLIGHT,
    onHeld: INK,
    rule: isDark ? 'rgba(238,240,236,0.22)' : 'rgba(21,24,29,0.2)',
  }
}
