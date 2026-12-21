import React, { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface Slice {
  value: number;
  color: string;
}

function Seg({ size, r, stroke, color, start, len, circ, p, gap }: { size: number; r: number; stroke: number; color: string; start: number; len: number; circ: number; p: { value: number }; gap: number }) {
  const props = useAnimatedProps(() => {
    const l = Math.max(0, len * p.value - gap);
    return { strokeDasharray: `${l} ${circ}` };
  });
  return (
    <AnimatedCircle
      cx={size / 2}
      cy={size / 2}
      r={r}
      fill="none"
      stroke={color}
      strokeWidth={stroke}
      strokeDashoffset={-start}
      rotation={-90}
      origin={`${size / 2}, ${size / 2}`}
      animatedProps={props}
    />
  );
}

export function Donut({ data, size = 180, thickness = 18, children }: { data: Slice[]; size?: number; thickness?: number; children?: React.ReactNode }) {
  const { c } = useTheme();
  const p = useSharedValue(0);
  const sig = data.map((d) => d.value).join('|');
  useEffect(() => {
    p.value = 0;
    p.value = withDelay(120, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) }));
  }, [sig, p]);

  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;
  const total = data.reduce((a, d) => a + d.value, 0);
  const segs = useMemo(() => {
    let acc = 0;
    return data
      .filter((d) => d.value > 0)
      .map((d) => {
        const len = total > 0 ? (d.value / total) * circ : 0;
        const s = { ...d, start: acc, len };
        acc += len;
        return s;
      });
  }, [data, total, circ]);
  const gap = segs.length > 1 ? 3 : 0;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surface2} strokeWidth={thickness} fill="none" />
        {segs.map((s, i) => (
          <Seg key={i} size={size} r={r} stroke={thickness} color={s.color} start={s.start} len={s.len} circ={circ} p={p} gap={gap} />
        ))}
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center', justifyContent: 'center', width: size - thickness * 2 - 12 }}>{children}</View>
    </View>
  );
}

export function Ring({ value, size = 120, thickness = 12, color, children }: { value: number; size?: number; thickness?: number; color: string; children?: React.ReactNode }) {
  const { c } = useTheme();
  const p = useSharedValue(0);
  const v = Math.max(0, Math.min(1, value));
  useEffect(() => {
    p.value = withDelay(100, withTiming(v, { duration: 1000, easing: Easing.out(Easing.cubic) }));
  }, [v, p]);
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;
  const props = useAnimatedProps(() => ({ strokeDasharray: `${circ * p.value} ${circ}` }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surface2} strokeWidth={thickness} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          fill="none"
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
          animatedProps={props}
        />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>{children}</View>
    </View>
  );
}
