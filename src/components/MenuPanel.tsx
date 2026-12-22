import React from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { useTheme } from '../theme/ThemeProvider';
import { T } from '../ui/Text';
import { Icon } from '../ui/Icon';
import { Press } from '../ui/Press';
import { TOPBAR_H } from '../ui/Screen';
import { useData } from '../store/data';
import { useAuth } from '../store/auth';
import { useCloud } from '../store/cloud';
import { useMenu } from './MenuContext';
import type { IconName } from '../store/types';

/** Share of the screen width taken by the menu. The app screen is pushed back by the rest. */
export const MENU_SHARE = 0.66;

const ITEMS: { icon: IconName; label: string; path: string; soon?: boolean; beta?: boolean; pro?: boolean }[] = [
  { icon: 'settings', label: 'Settings', path: '/settings' },
  { icon: 'grid', label: 'Categories', path: '/categories' },
  { icon: 'credit-card', label: 'Payment methods', path: '/methods' },
  { icon: 'repeat', label: 'Recurring', path: '/recurring' },
  { icon: 'percent', label: 'Split bill', path: '/split', beta: true },
  { icon: 'download', label: 'Import & export', path: '/data' },
  { icon: 'cloud', label: 'Cloud backup', path: '/account', pro: true },
  { icon: 'award', label: 'Pricing', path: '/pricing' },
  { icon: 'users', label: 'Family planning', path: '/family', soon: true },
  { icon: 'refresh-cw', label: 'App updates', path: '/updates' },
];

function Item({ p, i, item, onPress }: { p: SharedValue<number>; i: number; item: (typeof ITEMS)[number]; onPress: () => void }) {
  const { c } = useTheme();
  const a = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.2 + i * 0.035, 0.8], [0, 1], 'clamp'),
    transform: [{ translateX: interpolate(p.value, [0.1, 1], [44 + i * 8, 0], 'clamp') }],
  }));
  return (
    <Animated.View style={a}>
      <Press onPress={onPress} scaleTo={0.97} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 12, paddingVertical: 11 }}>
        {item.soon || item.beta ? (
          <View style={{ paddingHorizontal: 9, height: 22, borderRadius: 11, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
            <T v="caption" color="#fff" style={{ fontSize: 10.5, fontFamily: 'Inter_600SemiBold' }}>
              {item.beta ? 'Beta' : 'Soon'}
            </T>
          </View>
        ) : null}
        <T v="title" color={c.menuInk} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontSize: 20, flexShrink: 1, textAlign: 'right' }}>
          {item.label}
        </T>
        <Icon name={item.icon} size={19} color={c.menuMute} />
      </Press>
    </Animated.View>
  );
}

export function MenuPanel() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { p, close } = useMenu();
  const profile = useData((s) => s.profile);
  const isPro = useCloud((s) => s.isPro);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const colW = width * MENU_SHARE;

  const go = (path: string) => {
    router.navigate(path as never);
    close();
  };
  const initial = (profile.name.trim()[0] ?? 'A').toUpperCase();
  const head = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.2, 0.8], [0, 1], 'clamp') }));

  return (
    <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: c.menuBg, alignItems: 'flex-end', paddingRight: 24, paddingTop: insets.top + TOPBAR_H + 14, paddingBottom: insets.bottom + 20 }}>
      <View style={{ width: colW, flex: 1 }}>
        <Animated.View style={[{ alignItems: 'flex-end', gap: 6, marginBottom: 10 }, head]}>
          <View style={{ width: 56, height: 56, borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
            <T v="title" color="#fff">
              {initial}
            </T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {isPro ? (
              <View style={{ paddingHorizontal: 9, height: 22, borderRadius: 11, backgroundColor: 'rgba(160,124,255,0.22)', alignItems: 'center', justifyContent: 'center' }}>
                <T v="caption" color="#C9B4FF" style={{ fontSize: 10.5, fontFamily: 'Inter_600SemiBold' }}>
                  PRO
                </T>
              </View>
            ) : null}
            <T v="heading" color={c.menuInk} numberOfLines={1} style={{ flexShrink: 1 }}>
              {profile.name || 'You'}
            </T>
          </View>
          {profile.email ? (
            <T v="caption" color={c.menuMute} numberOfLines={1}>
              {profile.email}
            </T>
          ) : null}
        </Animated.View>
        <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }}>
          {ITEMS.map((it, i) => (
            <Item key={it.path} p={p} i={i} item={it} onPress={() => go(it.path)} />
          ))}
        </ScrollView>
        <View style={{ alignItems: 'flex-end', gap: 12, paddingTop: 8 }}>
          <Press
            onPress={() => {
              close();
              setTimeout(() => useAuth.getState().lock(), 260);
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, height: 46, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(238,240,255,0.16)' }}
          >
            <Icon name="lock" size={16} color={c.menuInk} />
            <T v="bodyMed" color={c.menuInk} style={{ fontSize: 14 }}>
              Lock now
            </T>
          </Press>
          <T v="caption" color={c.menuMute}>
            AuraFinance v{version}
          </T>
        </View>
      </View>
    </View>
  );
}
