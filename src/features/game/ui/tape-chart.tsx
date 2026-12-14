import { View } from 'react-native'
import Svg, { Line, Path } from 'react-native-svg'

import { ROUND_MS } from '../engine/constants'
import type { PathPoint } from '../engine/playback'
import type { Candle } from '../engine/types'
import { bandPath, linePath, xOf, yOf } from './chart-geometry'
import type { Domain, Hold } from './chart-geometry'
import { usePalette } from './palette'

interface Props {
  width: number
  height: number
  candles: Candle[]
  points: PathPoint[]
  domain: Domain
  /** Stretches where the player held. */
  holds: Hold[]
  /** Entry price lines, drawn from the buy time to the right edge (live round). */
  entries?: { price: number; fromMs: number }[]
  /** Small ticks at each buy and sell (reveal). */
  marks?: number[]
}

/** The tape: a trace on paper, with a yellow band under the line wherever the player held. */
export function TapeChart({ width, height, candles, points, domain, holds, entries = [], marks = [] }: Props) {
  const p = usePalette()
  if (width <= 0 || height <= 0 || points.length === 0) return <View style={{ width, height }} />
  const f = { width, height, domain, xMaxMs: ROUND_MS }
  const last = points[points.length - 1]
  const startY = yOf(f, 1)
  return (
    <Svg width={width} height={height}>
      <Line x1={0} x2={width} y1={startY} y2={startY} stroke={p.rule} strokeWidth={1} strokeDasharray="2 4" />
      {holds.map((h, i) => (
        <Path key={`b${i}`} d={bandPath(f, candles, points, h)} fill={p.held} opacity={p.isDark ? 0.4 : 1} />
      ))}
      {entries.map((e, i) => (
        <Line
          key={`e${i}`}
          x1={xOf(f, e.fromMs)}
          x2={width}
          y1={yOf(f, e.price)}
          y2={yOf(f, e.price)}
          stroke={p.isDark ? p.held : p.fg}
          strokeWidth={1.5}
          strokeDasharray="6 4"
        />
      ))}
      {marks.map((ms, i) => (
        <Line
          key={`m${i}`}
          x1={xOf(f, ms)}
          x2={xOf(f, ms)}
          y1={0}
          y2={height}
          stroke={p.fg}
          strokeWidth={1}
          opacity={0.5}
        />
      ))}
      <Path
        d={linePath(f, points)}
        stroke={p.fg}
        strokeWidth={2.25}
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Line
        x1={xOf(f, last.t)}
        x2={xOf(f, last.t)}
        y1={yOf(f, last.price) - 5}
        y2={yOf(f, last.price) + 5}
        stroke={p.fg}
        strokeWidth={3}
      />
    </Svg>
  )
}
