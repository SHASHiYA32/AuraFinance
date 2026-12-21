import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card } from '../../ui/Card';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Press } from '../../ui/Press';
import { Sheet } from '../../ui/Sheet';
import { Reveal } from '../../ui/motion';
import { CategoryBadge, Pill, ProgressBar, SectionHeader } from '../../ui/bits';
import { Ring } from '../../charts/Donut';
import { MonthSwitcher } from '../../components/common';
import { useData } from '../../store/data';
import { useMoney } from '../../lib/useMoney';
import { CURRENCIES, parseAmount, toMajor } from '../../lib/money';
import { addMonths, currentMonth, monthLabel } from '../../lib/dates';
import { byCategory, inMonth, monthLimit, pace } from '../../lib/analytics';

export default function Budgets() {
  const { c } = useTheme();
  const { fmt, currency } = useMoney();
  const symbol = CURRENCIES.find((x) => x.code === currency)?.symbol ?? currency;
  const txs = useData((s) => s.transactions);
  const cats = useData((s) => s.categories);
  const budgets = useData((s) => s.budgets);
  const closed = useData((s) => s.closedMonths);
  const setOverall = useData((s) => s.setOverallBudget);
  const setCat = useData((s) => s.setCategoryBudget);
  const [month, setMonth] = useState(currentMonth());
  const [edit, setEdit] = useState<{ id: string | null; name: string } | null>(null);
  const [val, setVal] = useState('');

  const isCurrent = month === currentMonth();
  const frozen = closed[month];
  const p = useMemo(() => pace(txs, budgets, month), [txs, budgets, month]);
  const limit = frozen?.limit ?? p.limit;
  const spent = frozen?.spent ?? p.spent;
  const left = limit - spent;
  const ratio = limit > 0 ? spent / limit : 0;
  const over = limit > 0 && left < 0;

  const spentBy = useMemo(() => new Map(byCategory(inMonth(txs, month)).map((x) => [x.categoryId, x.total])), [txs, month]);
  const expenseCats = cats.filter((x) => x.kind === 'expense');
  const budgeted = expenseCats.filter((x) => (budgets.byCategory[x.id] ?? 0) > 0 || (spentBy.get(x.id) ?? 0) > 0).sort((a, b) => (spentBy.get(b.id) ?? 0) - (spentBy.get(a.id) ?? 0));
  const catSum = Object.values(budgets.byCategory).reduce((a, b) => a + b, 0);

  const history = Object.entries(closed)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 6);

  const openEdit = (id: string | null, name: string, current: number) => {
    setEdit({ id, name });
    setVal(current > 0 ? String(toMajor(current)) : '');
  };
  const save = () => {
    if (!edit) return;
    const m = parseAmount(val);
    if (edit.id === null) setOverall(m);
    else setCat(edit.id, m);
    setEdit(null);
  };

  const status = !limit ? null : over ? { tone: 'bad' as const, label: `Over by ${fmt(-left)}` } : { tone: 'good' as const, label: `${fmt(left)} ${isCurrent ? 'left' : 'saved'}` };

  return (
    <Screen>
      <Reveal i={0}>
        <View style={{ gap: 12 }}>
          <T v="display">Budgets</T>
          <MonthSwitcher month={month} onPrev={() => setMonth(addMonths(month, -1))} onNext={() => setMonth(addMonths(month, 1))} canNext={month < currentMonth()} />
        </View>
      </Reveal>

      <Reveal i={1}>
        <Card style={{ gap: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
            <Ring value={ratio} size={118} thickness={12} color={over ? c.expense : c.accent}>
              <T v="title">{limit ? `${Math.round(ratio * 100)}%` : '—'}</T>
              <T v="caption" tone="mute">
                used
              </T>
            </Ring>
            <View style={{ flex: 1, gap: 6 }}>
              <T v="label" tone="mute">
                {monthLabel(month, false)} budget
              </T>
              <T v="display" style={{ fontSize: 26 }} numberOfLines={1} adjustsFontSizeToFit>
                {limit ? fmt(limit) : 'Not set'}
              </T>
              {status ? <Pill tone={status.tone} label={status.label} icon={over ? 'alert-triangle' : 'check'} /> : null}
            </View>
          </View>
          {limit > 0 && isCurrent ? (
            <View style={{ gap: 8, paddingTop: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T v="caption" tone="soft">
                  Projected month end
                </T>
                <T v="caption" tone={p.projected > limit ? 'expense' : 'accent'} style={{ fontFamily: 'Inter_600SemiBold' }}>
                  {fmt(p.projected)}
                </T>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T v="caption" tone="soft">
                  Safe to spend per day
                </T>
                <T v="caption" style={{ fontFamily: 'Inter_600SemiBold' }}>
                  {fmt(p.safePerDay)}
                </T>
              </View>
            </View>
          ) : null}
          {isCurrent ? <Button label={budgets.overall > 0 ? 'Change monthly budget' : 'Set monthly budget'} variant="soft" icon="edit-2" onPress={() => openEdit(null, 'Monthly budget', budgets.overall)} /> : null}
          {isCurrent && budgets.overall === 0 && catSum > 0 ? (
            <T v="caption" tone="mute">
              Using the total of your category budgets ({fmt(catSum)}).
            </T>
          ) : null}
        </Card>
      </Reveal>

      <Reveal i={2}>
        <View style={{ gap: 10 }}>
          <SectionHeader title="By category" />
          <Card padded={false} style={{ paddingHorizontal: 16 }}>
            {budgeted.length === 0 ? (
              <View style={{ padding: 18 }}>
                <T v="body" tone="soft">
                  Tap any category below to give it a monthly limit.
                </T>
              </View>
            ) : null}
            {budgeted.map((k, i) => {
              const lim = budgets.byCategory[k.id] ?? 0;
              const sp = spentBy.get(k.id) ?? 0;
              const r = lim > 0 ? sp / lim : 0;
              const o = lim > 0 && sp > lim;
              return (
                <Press key={k.id} scaleTo={0.985} onPress={() => isCurrent && openEdit(k.id, k.name, lim)} style={{ paddingVertical: 14, gap: 10, borderTopWidth: i === 0 ? 0 : 0.5, borderTopColor: c.line }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <CategoryBadge cat={k} colors={c.chart} size={36} />
                    <View style={{ flex: 1 }}>
                      <T v="bodyMed">{k.name}</T>
                      <T v="caption" tone={o ? 'expense' : 'mute'}>
                        {lim > 0 ? (o ? `${fmt(sp - lim)} over` : `${fmt(lim - sp)} left`) : 'No limit'}
                      </T>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T v="num" style={{ fontSize: 15 }}>
                        {fmt(sp)}
                      </T>
                      {lim > 0 ? (
                        <T v="caption" tone="mute">
                          of {fmt(lim)}
                        </T>
                      ) : null}
                    </View>
                  </View>
                  {lim > 0 ? <ProgressBar value={r} color={o ? c.expense : r > 0.8 ? c.warn : c.accent} height={6} delay={i * 50} /> : null}
                </Press>
              );
            })}
          </Card>
        </View>
      </Reveal>

      {isCurrent ? (
        <Reveal i={3}>
          <View style={{ gap: 10 }}>
            <SectionHeader title="Add a limit" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {expenseCats.filter((k) => !(budgets.byCategory[k.id] > 0)).map((k) => (
                <Press key={k.id} scaleTo={0.94} onPress={() => openEdit(k.id, k.name, 0)} style={{ paddingHorizontal: 13, height: 36, borderRadius: 999, justifyContent: 'center', backgroundColor: c.surface2 }}>
                  <T v="bodyMed" style={{ fontSize: 13.5 }}>
                    + {k.name}
                  </T>
                </Press>
              ))}
            </View>
          </View>
        </Reveal>
      ) : null}

      {history.length > 0 ? (
        <Reveal i={4}>
          <View style={{ gap: 10 }}>
            <SectionHeader title="Past months" />
            <Card padded={false} style={{ paddingHorizontal: 16 }}>
              {history.map(([m, h], i) => {
                const diff = h.limit - h.spent;
                const hasLimit = h.limit > 0;
                return (
                  <View key={m} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderTopWidth: i === 0 ? 0 : 0.5, borderTopColor: c.line }}>
                    <View>
                      <T v="bodyMed">{monthLabel(m)}</T>
                      <T v="caption" tone="mute">
                        Spent {fmt(h.spent)}
                      </T>
                    </View>
                    {hasLimit ? <Pill tone={diff >= 0 ? 'good' : 'bad'} label={diff >= 0 ? `Saved ${fmt(diff)}` : `Over ${fmt(-diff)}`} /> : <Pill label="No budget" />}
                  </View>
                );
              })}
            </Card>
          </View>
        </Reveal>
      ) : null}

      <Sheet visible={!!edit} onClose={() => setEdit(null)} title={edit?.name}>
        <View style={{ gap: 14 }}>
          <Field label={`Monthly limit (${symbol})`} value={val} onChangeText={(v) => setVal(v.replace(/[^0-9.,]/g, ''))} keyboardType="decimal-pad" placeholder="0.00" autoFocus />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(edit?.id === null ? budgets.overall : budgets.byCategory[edit?.id ?? '']) > 0 ? (
              <Button
                label="Remove"
                variant="danger"
                style={{ flex: 1 }}
                onPress={() => {
                  if (edit?.id === null) setOverall(0);
                  else if (edit) setCat(edit.id as string, 0);
                  setEdit(null);
                }}
              />
            ) : null}
            <Button label="Save" style={{ flex: 2 }} onPress={save} />
          </View>
        </View>
      </Sheet>
    </Screen>
  );
}
