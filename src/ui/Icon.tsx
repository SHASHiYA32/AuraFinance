import React from 'react';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import type { IconName } from '../store/types';

export function Icon({ name, size = 20, color, strokeless }: { name: IconName; size?: number; color?: string; strokeless?: boolean }) {
  const { c } = useTheme();
  return <Feather name={name} size={size} color={color ?? c.ink} style={strokeless ? undefined : undefined} />;
}
