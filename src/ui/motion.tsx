import React, { useEffect, useRef, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown, FadeIn, LinearTransition } from 'react-native-reanimated';
import { T, type TProps } from './Text';

/** Staggered entrance used across screens so lists and cards arrive in sequence. */
export function Reveal({ i = 0, children, style }: { i?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(i, 10) * 55).duration(460).springify().damping(20).stiffness(150)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

export const fade = (d = 0) => FadeIn.delay(d).duration(300);
export const layout = LinearTransition.springify().damping(20).stiffness(190);

/** Tweens a number from its previous value; used for balances and totals. */
export function useCountUp(target: number, duration = 700): number {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  const raf = useRef<number | null>(null);
  useEffect(() => {
    const start = Date.now();
    const a = from.current;
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      const e = 1 - Math.pow(1 - p, 4);
      const v = a + (target - a) * e;
      setValue(v);
      if (p < 1) raf.current = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
      from.current = target;
    };
  }, [target, duration]);
  return Math.round(value);
}

export function CountText({
  value,
  format,
  ...rest
}: { value: number; format: (n: number) => string } & Omit<TProps, 'children'>) {
  const n = useCountUp(value);
  return <T {...rest}>{format(n)}</T>;
}
