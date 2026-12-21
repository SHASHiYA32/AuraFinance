import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { T } from '../ui/Text';

export interface Bar {
  label: string;
  value: number;
  color?: string;
  muted?: boolean;
}

function Col({ bar, max, height, i, color }: { bar: Bar; max: number; height: number; i: number; color: string }) {
  const { c } = useTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = 0;
    p.value = withDelay(60 + i * 35, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [bar.value, i, p]);
  const h = max > 0 ? Math.max(bar.value > 0 ? 4 : 0, (bar.value / max) * height) : 0;
  const a = useAnimatedStyle(() => ({ height: h * p.value }));
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 8 }}>
      <View style={{ height, justifyContent: 'flex-end', width: '100%', alignItems: 'center' }}>
        <Animated.View
          style={[{ width: '62%', maxWidth: 30, borderRadius: 8, backgroundColor: bar.muted ? c.surface2 : bar.color ?? color }, a]}
        />
      </View>
      <T v="caption" tone="mute" style={{ fontSize: 11 }} numberOfLines={1}>
        {bar.label}
      </T>
    </View>
  );
}

export function Bars({ data, height = 120, color, target, targetLabel }: { data: Bar[]; height?: number; color?: string; target?: number; targetLabel?: string }) {
  const { c } = useTheme();
  const max = Math.max(1, ...data.map((d) => d.value), target ?? 0);
  const base = color ?? c.accent;
  return (
    <View>
      <View style={{ position: 'relative' }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {data.map((b, i) => (
            <Col key={`${b.label}-${i}`} bar={b} max={max} height={height} i={i} color={base} />
          ))}
        </View>
        {target && target > 0 ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: height - (target / max) * height, borderTopWidth: 1, borderColor: c.inkMute, borderStyle: 'dashed' }}>
            {targetLabel ? (
              <T v="caption" tone="mute" style={{ position: 'absolute', right: 0, top: -17, fontSize: 10.5 }}>
                {targetLabel}
              </T>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}
