import React, { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, LinearGradient, Path, Rect, Stop, Circle } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

export interface Series {
  points: number[]; // y values, index = x
  color: string;
  dashed?: boolean;
  fill?: boolean;
  endDot?: boolean;
  width?: number;
}

export function LineArea({ series, height = 140, xCount, min = 0, max, padding = 6 }: { series: Series[]; height?: number; xCount?: number; min?: number; max?: number; padding?: number }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const p = useSharedValue(0);
  const sig = series.map((s) => s.points.join(',')).join('|');
  useEffect(() => {
    p.value = 0;
    p.value = withDelay(100, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) }));
  }, [sig, p]);
  const clip = useAnimatedProps(() => ({ width: w * p.value }));

  const n = xCount ?? Math.max(...series.map((s) => s.points.length), 2);
  const top = max ?? Math.max(1, ...series.flatMap((s) => s.points));
  const x = (i: number) => padding + (n <= 1 ? 0 : (i / (n - 1)) * (w - padding * 2));
  const y = (v: number) => height - padding - ((v - min) / Math.max(1, top - min)) * (height - padding * 2);

  const build = (pts: number[]) => pts.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');

  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height }}>
      {w > 0 ? (
        <Svg width={w} height={height}>
          <Defs>
            <ClipPath id="reveal">
              <AnimatedRect x={0} y={0} height={height} animatedProps={clip} />
            </ClipPath>
            {series.map((s, i) => (
              <LinearGradient key={i} id={`g${i}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={s.color} stopOpacity={0.28} />
                <Stop offset="1" stopColor={s.color} stopOpacity={0} />
              </LinearGradient>
            ))}
          </Defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <Path key={f} d={`M0 ${(height * f).toFixed(1)} H${w}`} stroke={c.line} strokeWidth={1} />
          ))}
          {series.map((s, i) => {
            if (s.points.length < 2) return null;
            const d = build(s.points);
            const lastX = x(s.points.length - 1);
            return (
              <React.Fragment key={i}>
                {s.fill ? <Path d={`${d} L${lastX.toFixed(1)} ${height} L${x(0).toFixed(1)} ${height} Z`} fill={`url(#g${i})`} clipPath="url(#reveal)" /> : null}
                <Path
                  d={d}
                  stroke={s.color}
                  strokeWidth={s.width ?? 2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={s.dashed ? '5 6' : undefined}
                  fill="none"
                  clipPath="url(#reveal)"
                />
                {s.endDot ? <Circle cx={lastX} cy={y(s.points[s.points.length - 1])} r={4.5} fill={s.color} stroke={c.surface} strokeWidth={2} /> : null}
              </React.Fragment>
            );
          })}
        </Svg>
      ) : null}
    </View>
  );
}

export function Sparkline({ points, color, height = 44 }: { points: number[]; color: string; height?: number }) {
  return <LineArea series={[{ points, color, fill: true, width: 2 }]} height={height} padding={3} />;
}
