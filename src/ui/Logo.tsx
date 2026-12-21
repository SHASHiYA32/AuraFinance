import React from 'react';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

let seq = 0;

export function Logo({ size = 30 }: { size?: number }) {
  const { c } = useTheme();
  const id = React.useMemo(() => `lg${seq++}`, []);
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={c.gradient[0]} />
          <Stop offset="1" stopColor={c.gradient[1]} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={32} height={32} rx={11} fill={`url(#${id})`} />
      <Path d="M9 23 L16 9.5 L23 23" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M12 18.6 Q16 15.4 20 18.6" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" fill="none" opacity={0.85} />
    </Svg>
  );
}
