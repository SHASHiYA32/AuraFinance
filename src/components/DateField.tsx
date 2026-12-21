import React from 'react';
import { Platform, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useTheme } from '../theme/ThemeProvider';
import { Press } from '../ui/Press';
import { T } from '../ui/Text';
import { Icon } from '../ui/Icon';
import { dayLabel, fromDay, shiftDay, toDay } from '../lib/dates';

export function DateField({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const { c, isDark } = useTheme();
  const today = toDay();
  const chips = [
    { key: today, label: 'Today' },
    { key: shiftDay(today, -1), label: 'Yesterday' },
  ];
  const custom = value !== today && value !== shiftDay(today, -1);

  const openAndroid = () =>
    DateTimePickerAndroid.open({
      value: fromDay(value),
      mode: 'date',
      maximumDate: new Date(),
      onChange: (_e, d) => d && onChange(toDay(d)),
    });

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
      {Platform.OS === 'ios' ? (
        <DateTimePicker value={fromDay(value)} mode="date" display="compact" maximumDate={new Date()} themeVariant={isDark ? 'dark' : 'light'} accentColor={c.accent} onChange={(_e, d) => d && onChange(toDay(d))} />
      ) : (
        <Press onPress={openAndroid} style={{ height: 40, paddingHorizontal: 14, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: custom ? c.accent : c.surface2 }}>
          <Icon name="calendar" size={15} color={custom ? c.accentInk : c.ink} />
          <T v="bodyMed" color={custom ? c.accentInk : c.ink} style={{ fontSize: 14 }}>
            {custom ? dayLabel(value) : 'Pick date'}
          </T>
        </Press>
      )}
    </View>
  );
}
