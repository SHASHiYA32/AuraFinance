import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { Logo } from '../ui/Logo';
import { T } from '../ui/Text';
import { Press } from '../ui/Press';
import { TOPBAR_H } from '../ui/Screen';
import { useMenu } from './MenuContext';

function Hamburger() {
  const { c } = useTheme();
  const { p, toggle, open } = useMenu();
  const top = useAnimatedStyle(() => ({ transform: [{ translateY: p.value * 6 }, { rotate: `${p.value * 45}deg` }] }));
  const mid = useAnimatedStyle(() => ({ opacity: 1 - p.value, transform: [{ scaleX: 1 - p.value }] }));
  const bot = useAnimatedStyle(() => ({ transform: [{ translateY: p.value * -6 }, { rotate: `${p.value * -45}deg` }] }));
  const line = { width: 20, height: 2.2, borderRadius: 2, backgroundColor: c.ink } as const;
  return (
    <Press
      onPress={toggle}
     
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={open ? 'Close menu' : 'Open menu'}
      style={{ width: 44, height: 44, borderRadius: 999, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center', gap: 3.8 }}
    >
      <Animated.View style={[line, top]} />
      <Animated.View style={[line, mid]} />
      <Animated.View style={[line, bot]} />
    </Press>
  );
}

export function TopBar() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: insets.top + TOPBAR_H,
        paddingTop: insets.top,
        paddingHorizontal: 20,
        backgroundColor: c.bg,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: c.line,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        zIndex: 20,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
        <Logo size={32} />
        <T v="heading" style={{ fontSize: 19, letterSpacing: -0.4 }}>
          AuraFinance
        </T>
      </View>
      <Hamburger />
    </View>
  );
}
