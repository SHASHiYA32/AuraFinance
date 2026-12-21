import React, { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { T } from './Text';
import { Icon } from './Icon';
import { Press } from './Press';
import type { Category, IconName } from '../store/types';

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 6 }}>
      <T v="heading">{title}</T>
      {action ? (
        <Press onPress={onAction} scaleTo={0.94} hitSlop={10}>
          <T v="caption" tone="accent" style={{ fontFamily: 'Inter_600SemiBold' }}>
            {action}
          </T>
        </Press>
      ) : null}
    </View>
  );
}

export function CategoryBadge({ cat, colors, size = 40 }: { cat?: Pick<Category, 'icon' | 'colorIndex'>; colors: string[]; size?: number }) {
  const color = colors[(cat?.colorIndex ?? 0) % colors.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color + '22', alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={(cat?.icon ?? 'more-horizontal') as IconName} size={size * 0.46} color={color} />
    </View>
  );
}

export function ProgressBar({ value, color, height = 8, delay = 0, track }: { value: number; color: string; height?: number; delay?: number; track?: string }) {
  const { c } = useTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(Math.max(0, Math.min(1, value)), { duration: 800, easing: Easing.out(Easing.cubic) }));
  }, [value, delay, p]);
  const a = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? c.surface2, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color }, a]} />
    </View>
  );
}

export function Pill({ label, tone = 'neutral', icon, style }: { label: string; tone?: 'neutral' | 'good' | 'bad'; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const bg = tone === 'good' ? c.accentSoft : tone === 'bad' ? c.expenseSoft : c.surface2;
  const fg = tone === 'good' ? c.accent : tone === 'bad' ? c.expense : c.inkSoft;
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, backgroundColor: bg, alignSelf: 'flex-start' }, style]}>
      {icon ? <Icon name={icon} size={12} color={fg} /> : null}
      <T v="caption" color={fg} style={{ fontFamily: 'Inter_600SemiBold', fontSize: 11.5 }}>
        {label}
      </T>
    </View>
  );
}

export function Empty({ icon, title, body, children }: { icon: IconName; title: string; body: string; children?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, gap: 10, paddingHorizontal: 24 }}>
      <View style={{ width: 64, height: 64, borderRadius: 999, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={26} color={c.inkSoft} />
      </View>
      <T v="heading" align="center">
        {title}
      </T>
      <T v="body" tone="soft" align="center">
        {body}
      </T>
      {children}
    </View>
  );
}

export function Row({
  icon,
  title,
  subtitle,
  right,
  onPress,
  danger,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  danger?: boolean;
}) {
  const { c } = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 16 }}>
      {icon ? (
        <View style={{ width: 36, height: 36, borderRadius: 999, backgroundColor: danger ? c.expenseSoft : c.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={17} color={danger ? c.expense : c.ink} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <T v="bodyMed" tone={danger ? 'expense' : 'ink'}>
          {title}
        </T>
        {subtitle ? (
          <T v="caption" tone="mute">
            {subtitle}
          </T>
        ) : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron-right" size={18} color={c.inkMute} /> : null)}
    </View>
  );
  return onPress ? (
    <Press onPress={onPress} scaleTo={0.985}>
      {body}
    </Press>
  ) : (
    body
  );
}
