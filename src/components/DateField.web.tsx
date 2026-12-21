import React, { createElement } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Press } from '../ui/Press';
import { T } from '../ui/Text';
import { shiftDay, toDay } from '../lib/dates';

export function DateField({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const { c, isDark } = useTheme();
  const today = toDay();
  const chips = [
    { key: today, label: 'Today' },
    { key: shiftDay(today, -1), label: 'Yesterday' },
  ];
  const custom = value !== today && value !== shiftDay(today, -1);
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      {chips.map((ch) => {
        const on = value === ch.key;
        return (
          <Press key={ch.label} onPress={() => onChange(ch.key)} style={{ height: 40, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? c.accent : c.surface2 }}>
            <T v="bodyMed" color={on ? c.accentInk : c.ink} style={{ fontSize: 14 }}>
              {ch.label}
            </T>
          </Press>
        );
      })}
      {createElement('input', {
        type: 'date',
        value,
        max: today,
        'aria-label': 'Pick date',
        onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
        style: {
          height: 40,
          padding: '0 14px',
          borderRadius: 999,
          border: 0,
          font: 'inherit',
          fontSize: 14,
          background: custom ? c.accent : c.surface2,
          color: custom ? c.accentInk : c.ink,
          colorScheme: isDark ? 'dark' : 'light',
        },
      })}
    </View>
  );
}
