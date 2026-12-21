import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeProvider';
import { Press, type PressProps } from './Press';
import { T } from './Text';
import { Icon } from './Icon';
import type { IconName } from '../store/types';

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  small,
  style,
  ...rest
}: {
  label: string;
  variant?: 'primary' | 'soft' | 'danger' | 'ghost';
  icon?: IconName;
  loading?: boolean;
  small?: boolean;
} & PressProps) {
  const { c } = useTheme();
  const bg = variant === 'danger' ? c.expenseSoft : variant === 'soft' ? c.surface2 : 'transparent';
  const fg = variant === 'primary' ? c.accentInk : variant === 'danger' ? c.expense : c.ink;
  return (
    <Press
      {...rest}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        {
          height: small ? 42 : 56,
          borderRadius: 999,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          paddingHorizontal: small ? 18 : 24,
          opacity: disabled ? 0.45 : 1,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {variant === 'primary' ? <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={small ? 16 : 18} color={fg} /> : null}
          <T v="bodyMed" color={fg} style={{ fontFamily: 'Inter_600SemiBold', fontSize: small ? 13.5 : 15.5 }}>
            {label}
          </T>
        </>
      )}
    </Press>
  );
}

export function IconButton({ icon, onPress, size = 40, tone, label }: { icon: IconName; onPress: () => void; size?: number; tone?: 'soft' | 'plain'; label?: string }) {
  const { c } = useTheme();
  return (
    <Press
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label ?? String(icon)}
      hitSlop={8}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: tone === 'plain' ? 'transparent' : c.surface2 }}
    >
      <View>
        <Icon name={icon} size={size * 0.46} />
      </View>
    </Press>
  );
}
