import React, { useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';
import { confirm } from '../../ui/Dialog';
import { router } from 'expo-router';
import { useTheme } from '../../theme/ThemeProvider';
import { T } from '../../ui/Text';
import { Card } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { Press } from '../../ui/Press';
import { Empty, Pill } from '../../ui/bits';
import { Reveal } from '../../ui/motion';
import { useChrome } from '../../ui/Screen';
import { MonthSwitcher, TxRow } from '../../components/common';
import { useData } from '../../store/data';
import { useMoney } from '../../lib/useMoney';
import { addMonths, currentMonth, dayLabel, monthKey } from '../../lib/dates';
import { totals } from '../../lib/analytics';

type Filter = 'all' | 'expense' | 'income';

export default function Transactions() {
  const { c } = useTheme();
  const { top, bottom } = useChrome();
  const { fmt } = useMoney();
  const txs = useData((s) => s.transactions);
  const cats = useData((s) => s.categories);
  const [month, setMonth] = useState(currentMonth());
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [catId, setCatId] = useState<string | null>(null);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return txs
      .filter((t) => monthKey(t.date) === month)
      .filter((t) => (filter === 'all' ? true : t.kind === filter))
      .filter((t) => (catId ? t.categoryId === catId : true))
      .filter((t) => {
        if (!needle) return true;
        const cat = cats.find((x) => x.id === t.categoryId)?.name ?? '';
        return `${t.merchant} ${t.note} ${cat}`.toLowerCase().includes(needle);
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));
  }, [txs, cats, month, filter, q, catId]);

  const sections = useMemo(() => {
    const map = new Map<string, typeof list>();
    list.forEach((t) => map.set(t.date, [...(map.get(t.date) ?? []), t]));
    return [...map.entries()].map(([date, data]) => {
      const tt = totals(data);
      return { date, data, net: tt.income - tt.expense };
    });
  }, [list]);

  const sum = totals(list);
  const usedCats = useMemo(() => {
    const ids = new Set(txs.filter((t) => monthKey(t.date) === month).map((t) => t.categoryId));
    return cats.filter((x) => ids.has(x.id));
  }, [txs, cats, month]);

  const confirmDelete = async (id: string) => {
    if (await confirm({ tone: 'danger', icon: 'trash-2', title: 'Delete transaction?', message: 'This cannot be undone.', confirmLabel: 'Delete' })) useData.getState().deleteTx(id);
  };

  const header = (
    <View style={{ gap: 14, paddingBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="display">Activity</T>
      </View>
      <MonthSwitcher month={month} onPrev={() => setMonth(addMonths(month, -1))} onNext={() => setMonth(addMonths(month, 1))} canNext={month < currentMonth()} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pill tone="good" icon="arrow-down-left" label={fmt(sum.income)} />
        <Pill tone="bad" icon="arrow-up-right" label={fmt(sum.expense)} />
      </View>
      <Field value={q} onChangeText={setQ} placeholder="Search merchant, note or category" returnKeyType="search" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['all', 'expense', 'income'] as Filter[]).map((f) => {
          const on = filter === f;
          return (
            <Press key={f} onPress={() => setFilter(f)} style={{ paddingHorizontal: 16, height: 36, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? c.ink : c.surface2 }}>
              <T v="bodyMed" color={on ? c.bg : c.inkSoft} style={{ fontSize: 13.5, textTransform: 'capitalize' }}>
                {f === 'all' ? 'All' : f === 'expense' ? 'Expenses' : 'Income'}
              </T>
            </Press>
          );
        })}
      </View>
      {usedCats.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {usedCats.map((k) => {
            const on = catId === k.id;
            return (
              <Press key={k.id} scaleTo={0.94} onPress={() => setCatId(on ? null : k.id)} style={{ paddingHorizontal: 11, height: 30, borderRadius: 10, justifyContent: 'center', borderWidth: 1, borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accentSoft : 'transparent' }}>
                <T v="caption" tone={on ? 'accent' : 'soft'} style={{ fontFamily: 'Inter_500Medium' }}>
                  {k.name}
                </T>
              </Press>
            );
          })}
        </View>
      ) : null}
    </View>
  );

  return (
    <SectionList
      sections={sections}
      keyExtractor={(t) => t.id}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingTop: top + 8, paddingBottom: bottom, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={header}
      ListEmptyComponent={<Empty icon="inbox" title="Nothing here" body={q || catId || filter !== 'all' ? 'No transactions match these filters.' : 'No transactions this month yet.'} />}
      renderSectionHeader={({ section }) => (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 18, paddingBottom: 6 }}>
          <T v="label" tone="mute">
            {dayLabel(section.date)}
          </T>
          <T v="caption" tone="mute">
            {fmt(section.net, { sign: true })}
          </T>
        </View>
      )}
      renderItem={({ item, index, section }) => (
        <Reveal i={index}>
          <Card padded={false} style={{ borderRadius: 0, borderTopLeftRadius: index === 0 ? 30 : 0, borderTopRightRadius: index === 0 ? 30 : 0, borderBottomLeftRadius: index === section.data.length - 1 ? 30 : 0, borderBottomRightRadius: index === section.data.length - 1 ? 30 : 0, borderTopWidth: index === 0 ? 0.5 : 0, paddingHorizontal: 14 }}>
            <TxRow tx={item} onPress={() => router.push({ pathname: '/add', params: { id: item.id } })} onLongPress={() => void confirmDelete(item.id)} />
          </Card>
        </Reveal>
      )}
    />
  );
}
