import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../theme/ThemeProvider';
import { T } from '../ui/Text';
import { Icon } from '../ui/Icon';
import { Press } from '../ui/Press';
import { CategoryBadge } from '../ui/bits';
import { useMoney } from '../lib/useMoney';
import { dayLabel, monthLabel } from '../lib/dates';
import { useData } from '../store/data';
import type { Tx } from '../store/types';

export function ScreenHeader({ title, subtitle, back }: { title: string; subtitle?: string; back?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {back ? (
        <Press
          onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
         
          hitSlop={10}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}
        >
          <Icon name="chevron-left" size={18} color={c.inkSoft} />
          <T v="caption" tone="soft">
            Back
          </T>
        </Press>
      ) : null}
      <T v="display">{title}</T>
      {subtitle ? (
        <T v="body" tone="soft">
          {subtitle}
        </T>
      ) : null}
    </View>
  );
}

export function MonthSwitcher({ month, onPrev, onNext, canNext }: { month: string; onPrev: () => void; onNext: () => void; canNext: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Press onPress={onPrev} hitSlop={8} style={{ width: 34, height: 34, borderRadius: 999, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="chevron-left" size={18} />
      </Press>
      <T v="bodyMed" style={{ minWidth: 118, textAlign: 'center' }}>
        {monthLabel(month)}
      </T>
      <Press onPress={onNext} disabled={!canNext} hitSlop={8} style={{ width: 34, height: 34, borderRadius: 999, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center', opacity: canNext ? 1 : 0.35 }}>
        <Icon name="chevron-right" size={18} />
      </Press>
    </View>
  );
}

export function TxRow({ tx, onPress, onLongPress, showDate }: { tx: Tx; onPress?: () => void; onLongPress?: () => void; showDate?: boolean }) {
  const { c } = useTheme();
  const { fmt } = useMoney();
  const cats = useData((s) => s.categories);
  const methods = useData((s) => s.methods);
  const cat = cats.find((x) => x.id === tx.categoryId);
  const method = methods.find((m) => m.id === tx.methodId);
  const title = tx.merchant || tx.note || cat?.name || 'Transaction';
  const sub = [cat?.name, method?.name, showDate ? dayLabel(tx.date) : null].filter(Boolean).join(' · ');
  return (
    <Press onPress={onPress} onLongPress={onLongPress} scaleTo={0.985} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 11 }}>
      <CategoryBadge cat={cat} colors={c.chart} />
      <View style={{ flex: 1, gap: 2 }}>
        <T v="bodyMed" numberOfLines={1}>
          {title}
        </T>
        <T v="caption" tone="mute" numberOfLines={1}>
          {sub}
        </T>
      </View>
      <T v="num" tone={tx.kind === 'income' ? 'income' : 'ink'}>
        {fmt(tx.kind === 'income' ? tx.amount : -tx.amount, { sign: tx.kind === 'income' })}
      </T>
    </Press>
  );
}
