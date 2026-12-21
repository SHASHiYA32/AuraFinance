import React from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from '../ui/Icon';
import { Press } from '../ui/Press';
import { T } from '../ui/Text';
import type { IconName } from '../store/types';

const SLOTS: { name: string; icon: IconName; label: string }[] = [
  { name: 'index', icon: 'home', label: 'Home' },
  { name: 'transactions', icon: 'list', label: 'Activity' },
  { name: '__add', icon: 'plus', label: 'Add' },
  { name: 'budgets', icon: 'target', label: 'Budgets' },
  { name: 'reports', icon: 'bar-chart-2', label: 'Reports' },
];

export function GlassTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { c, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const width = Math.min(W - 32, 372);
  const pad = 8;
  const slot = (width - pad * 2) / SLOTS.length;
  const activeName = state.routes[state.index]?.name;
  const activeIdx = SLOTS.findIndex((s) => s.name === activeName);
  const x = useSharedValue(Math.max(0, activeIdx) * slot);
  const o = useSharedValue(activeIdx >= 0 ? 1 : 0);

  React.useEffect(() => {
    if (activeIdx >= 0) x.value = withSpring(activeIdx * slot, { damping: 17, stiffness: 230, mass: 0.8 });
    o.value = withSpring(activeIdx >= 0 ? 1 : 0, { damping: 20, stiffness: 200 });
  }, [activeIdx, slot, x, o]);

  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], opacity: o.value }));

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 12) + 4, alignItems: 'center' }}
    >
      <View
        style={{
          width,
          height: 70,
          borderRadius: 35,
          shadowColor: '#000',
          shadowOpacity: isDark ? 0.5 : 0.16,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 12 },
          elevation: 10,
        }}
      >
        <View style={{ flex: 1, borderRadius: 35, overflow: 'hidden', borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.75)' }}>
          <BlurView
            intensity={Platform.OS === 'ios' ? 70 : 90}
            tint={isDark ? 'dark' : 'light'}
            experimentalBlurMethod="dimezisBlurView"
            style={StyleSheet.absoluteFill}
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? 'rgba(20,27,25,0.52)' : 'rgba(251,250,247,0.58)' }]} />
          <View style={{ flex: 1, flexDirection: 'row', paddingHorizontal: pad, alignItems: 'center' }}>
            <Animated.View
              pointerEvents="none"
              style={[{ position: 'absolute', left: pad, top: 8, width: slot, height: 54, borderRadius: 27, backgroundColor: c.accentSoft }, ind]}
            />
            {SLOTS.map((s) => {
              if (s.name === '__add') {
                return (
                  <View key={s.name} style={{ width: slot, alignItems: 'center' }}>
                    <Press
                      onPress={() => router.push('/add')}
                     
                      scaleTo={0.9}
                      accessibilityRole="button"
                      accessibilityLabel="Add transaction"
                      style={{ width: 52, height: 52, borderRadius: 26, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                      <Icon name="plus" size={24} color="#FFFFFF" />
                    </Press>
                  </View>
                );
              }
              const route = state.routes.find((r) => r.name === s.name);
              const focused = activeName === s.name;
              return (
                <Press
                  key={s.name}
                 
                  scaleTo={0.9}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={s.label}
                  onPress={() => {
                    if (!route) return;
                    const ev = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                    if (!focused && !ev.defaultPrevented) navigateToTab(route.key);
                  }}
                  style={{ width: slot, height: 54, alignItems: 'center', justifyContent: 'center', gap: 3 }}
                >
                  <Icon name={s.icon} size={20} color={focused ? c.accent : c.inkSoft} />
                  <T v="caption" color={focused ? c.accent : c.inkSoft} style={{ fontSize: 10.5, fontFamily: focused ? 'Inter_600SemiBold' : 'Inter_500Medium' }}>
                    {s.label}
                  </T>
                </Press>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}
