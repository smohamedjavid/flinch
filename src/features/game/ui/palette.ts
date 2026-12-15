import { useTheme } from '@/features/shell/data-access/use-theme'

/**
 * The look comes from pressure-indicating film: a pale cold sheet that blushes red wherever a thumb
 * has pressed. Glass is the sheet, Deep is the ink on it, Pressure is the blush.
 */
export const GLASS = '#D6E4EA'
export const DEEP = '#0F1B2D'
export const PRESSURE = '#FF3B5C'
/** Darker blush for contour lines drawn on Pressure and for the pad's edge. */
export const BRUISE = '#A8132F'
export const MUTED_LIGHT = '#44586B'
export const NIGHT = '#102536'
export const FROST = '#E4EEF2'
export const MUTED_DARK = '#9DB4C4'

export const fonts = {
  body: 'AtkinsonHyperlegibleNext_400Regular',
  bodyStrong: 'AtkinsonHyperlegibleNext_600SemiBold',
  bodyHeavy: 'AtkinsonHyperlegibleNext_800ExtraBold',
  display: 'Anybody_900Black',
} as const

export interface Palette {
  isDark: boolean
  /** The sheet. */
  bg: string
  /** Trace and text. */
  fg: string
  muted: string
  /** Held: the band under the trace and the pressed pad. Same in both modes. */
  held: string
  /** Text on the held colour. */
  onHeld: string
  /** Contour lines on the held colour. */
  contour: string
  rule: string
}

export function usePalette(): Palette {
  const { isDark } = useTheme()
  return {
    isDark,
    bg: isDark ? NIGHT : GLASS,
    fg: isDark ? FROST : DEEP,
    muted: isDark ? MUTED_DARK : MUTED_LIGHT,
    held: PRESSURE,
    onHeld: DEEP,
    contour: 'rgba(15,27,45,0.2)',
    rule: isDark ? 'rgba(228,238,242,0.25)' : 'rgba(15,27,45,0.22)',
  }
}
