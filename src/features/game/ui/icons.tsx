import Svg, { Circle, Path, Rect } from 'react-native-svg'

/**
 * Flinch's own icon set. One 24 grid, 2 px strokes, square ends and mitred corners: stamped, mechanical,
 * like the legends on a keycap. Each one names a thing from the game, not a generic app action.
 */
export type IconName = 'pad' | 'tape' | 'key' | 'loop' | 'blind' | 'board' | 'help' | 'next'

const STROKE = 2

export function Icon({
  name,
  color,
  size = 24,
  filled,
}: {
  name: IconName
  color: string
  size?: number
  filled?: boolean
}) {
  const s = {
    stroke: color,
    strokeWidth: STROKE,
    fill: 'none',
    strokeLinecap: 'square' as const,
    strokeLinejoin: 'miter' as const,
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'pad' ? (
        <>
          {/* The hold pad seen from above: a well and the thumb's contour. */}
          <Rect x={3.5} y={3.5} width={17} height={17} rx={5} {...s} />
          <Rect x={8.5} y={8.5} width={7} height={7} rx={2} {...s} fill={filled ? color : 'none'} />
        </>
      ) : null}
      {name === 'tape' ? (
        <>
          {/* The trace of a round over its baseline. */}
          <Path d="M3 15 L7.5 10 L11 13 L15 5 L21 10" {...s} />
          <Path d="M3 20 H21" {...s} />
          {filled ? <Path d="M11 13 L15 5 L21 10 V20 H11 Z" fill={color} stroke="none" /> : null}
        </>
      ) : null}
      {name === 'key' ? (
        <>
          {/* A wallet seen as a slot that a signature goes into. */}
          <Rect x={3} y={6} width={18} height={13} rx={2} {...s} />
          <Path d="M3 10.5 H21" {...s} />
          <Rect x={14.5} y={13.5} width={3} height={2} {...s} fill={filled ? color : 'none'} />
        </>
      ) : null}
      {name === 'loop' ? (
        <>
          <Path d="M19 12 A7 7 0 1 1 16.95 7.05" {...s} />
          <Path d="M19 3.5 V8 H14.5" {...s} />
        </>
      ) : null}
      {name === 'blind' ? (
        <>
          {/* No chart: only the buzz in your hand. */}
          <Path d="M12 7 V17" {...s} />
          <Path d="M8.5 9 A4.5 4.5 0 0 0 8.5 15" {...s} />
          <Path d="M15.5 9 A4.5 4.5 0 0 1 15.5 15" {...s} />
          <Path d="M5 6 A8.5 8.5 0 0 0 5 18" {...s} />
          <Path d="M19 6 A8.5 8.5 0 0 1 19 18" {...s} />
        </>
      ) : null}
      {name === 'board' ? (
        <Path d="M3.5 20 V13 H8.5 V20 M9.5 20 V5 H14.5 V20 M15.5 20 V10 H20.5 V20 M2 20 H22" {...s} />
      ) : null}
      {name === 'help' ? (
        <>
          <Path d="M8.5 9 A3.5 3.5 0 1 1 13.4 12.2 C12.6 12.6 12 13.2 12 14.2 V15" {...s} />
          <Circle cx={12} cy={19} r={1.4} fill={color} />
        </>
      ) : null}
      {name === 'next' ? <Path d="M9 5.5 L15.5 12 L9 18.5" {...s} /> : null}
    </Svg>
  )
}
