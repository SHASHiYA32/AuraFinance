import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeProvider';

const W = 58;
const H = 34;
const PAD = 4;
const THUMB = H - PAD * 2;

/** Pill switch: the thumb stretches while pressed and springs across; the track fades into the brand gradient. */
export function Switch({ value, onValueChange, disabled }: { value: boolean; onValueChange: (v: boolean) => void; disabled?: boolean }) {
  const { c } = useTheme();
  const p = useSharedValue(value ? 1 : 0);
  const press = useSharedValue(0);

  useEffect(() => {
    p.value = withSpring(value ? 1 : 0, { damping: 15, stiffness: 240, mass: 0.7 });
  }, [value, p]);

  const thumb = useAnimatedStyle(() => {
    const w = THUMB + press.value * 8;
    const x = interpolate(p.value, [0, 1], [PAD, W - PAD - w]);
    return { width: w, transform: [{ translateX: x }] };
  });
  const on = useAnimatedStyle(() => ({ opacity: p.value }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPressIn={() => {
        press.value = withSpring(1, { damping: 14, stiffness: 320 });
      }}
      onPressOut={() => {
        press.value = withSpring(0, { damping: 12, stiffness: 260 });
      }}
      onPress={() => onValueChange(!value)}
      style={{ width: W, height: H, borderRadius: H / 2, backgroundColor: c.trackOff, opacity: disabled ? 0.5 : 1, justifyContent: 'center' }}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: H / 2, overflow: 'hidden' }, on]}>
        <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View
        style={[
          { position: 'absolute', left: 0, top: PAD, height: THUMB, borderRadius: THUMB / 2, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
          thumb,
        ]}
      />
    </Pressable>
  );
}
