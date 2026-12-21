import React, { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { Press } from './Press';
import { T } from './Text';

export function Segmented<K extends string>({
  options,
  value,
  onChange,
  compact,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
  compact?: boolean;
}) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex((o) => o.key === value));
  const x = useSharedValue(0);
  const seg = w > 0 ? (w - 8) / options.length : 0;
  React.useEffect(() => {
    x.value = withSpring(idx * seg, { damping: 20, stiffness: 260, mass: 0.7 });
  }, [idx, seg, x]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);
  const h = compact ? 38 : 46;
  return (
    <View onLayout={onLayout} style={{ backgroundColor: c.surface2, borderRadius: 999, padding: 4, flexDirection: 'row', height: h + 8 }}>
      {seg > 0 ? (
        <Animated.View
          style={[
            { position: 'absolute', left: 4, top: 4, width: seg, height: h, borderRadius: 999, backgroundColor: c.surface, borderWidth: 0.5, borderColor: c.line },
            a,
          ]}
        />
      ) : null}
      {options.map((o) => (
        <Press
          key={o.key}
         
          scaleTo={0.98}
          onPress={() => {
            if (o.key !== value) {
              onChange(o.key);
            }
          }}
          style={{ flex: 1, height: h, alignItems: 'center', justifyContent: 'center' }}
        >
          <T v="bodyMed" tone={o.key === value ? 'ink' : 'mute'} style={{ fontSize: compact ? 13 : 14.5 }}>
            {o.label}
          </T>
        </Press>
      ))}
    </View>
  );
}
