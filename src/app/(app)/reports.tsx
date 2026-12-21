import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card } from '../../ui/Card';
import { Segmented } from '../../ui/Segmented';
import { Reveal } from '../../ui/motion';
import { CategoryBadge, Empty, Pill, ProgressBar, SectionHeader } from '../../ui/bits';
import { Donut } from '../../charts/Donut';
import { Bars } from '../../charts/Bars';
import { LineArea } from '../../charts/LineArea';
import { MonthSwitcher } from '../../components/common';
import { IconButton } from '../../ui/Button';
import { notify } from '../../ui/Dialog';
import { useCloud } from '../../store/cloud';
import { requirePro } from '../../lib/gate';
import { monthReportRows, shareCsv } from '../../lib/exporter';
import { useData } from '../../store/data';
import { useMoney } from '../../lib/useMoney';
import { addMonths, currentMonth, monthLabel, monthShort, weekdayShort } from '../../lib/dates';
import { buildInsights, byCategory, byNature, cumulative, dailyExpense, inMonth, topMerchants, totals, weekdaySpend } from '../../lib/analytics';

type Range = 'month' | 'trend';

export default function Reports() {
  const { c } = useTheme();
  const { fmt } = useMoney();
  const txs = useData((s) => s.transactions);
  const cats = useData((s) => s.categories);
  const budgets = useData((s) => s.budgets);
  const [month, setMonth] = useState(currentMonth());
  const [range, setRange] = useState<Range>('month');
  const methods = useData((s) => s.methods);
  const isPro = useCloud((s) => s.isPro);

  const exportReport = async () => {
    if (!(await requirePro('Exporting reports'))) return;
    const key = range === 'month' ? month : currentMonth();
    const r = await shareCsv(`AuraFinance-report-${key}`, monthReportRows(txs, cats, methods, budgets, key));
    if (r === 'error') void notify({ tone: 'danger', title: 'Export failed', message: 'Something went wrong while creating the report.' });
    if (r === 'unavailable') void notify({ tone: 'warning', title: 'Sharing unavailable', message: 'This device cannot share files.' });
  };

  const cur = useMemo(() => inMonth(txs, month), [txs, month]);
  const prevKey = addMonths(month, -1);
  const prev = useMemo(() => inMonth(txs, prevKey), [txs, prevKey]);
  const t = totals(cur);
  const pt = totals(prev);
  const cat = useMemo(() => byCategory(cur), [cur]);
  const nature = useMemo(() => byNature(cur, cats), [cur, cats]);
  const merchants = useMemo(() => topMerchants(cur, 5), [cur]);
  const wk = useMemo(() => weekdaySpend(cur), [cur]);
  const daily = useMemo(() => dailyExpense(txs, month), [txs, month]);
  const insights = useMemo(() => buildInsights(txs, cats, budgets, month, prevKey, (n) => fmt(n, { ignoreHide: true })), [txs, cats, budgets, month, prevKey, fmt]);

  const trend = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const k = addMonths(currentMonth(), i - 5);
        const tt = totals(inMonth(txs, k));
        return { key: k, ...tt };
      }),
    [txs],
  );

  const delta = pt.expense > 0 ? ((t.expense - pt.expense) / pt.expense) * 100 : null;
  const savingsRate = t.income > 0 ? Math.max(-100, Math.round(((t.income - t.expense) / t.income) * 100)) : null;
  const spendTotal = Math.max(1, nature.need + nature.want + nature.saving);
  const worstDay = wk.indexOf(Math.max(...wk));
  const colorOf = (id: string, i: number) => c.chart[(cats.find((k) => k.id === id)?.colorIndex ?? i) % c.chart.length];

  return (
    <Screen>
      <Reveal i={0}>
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T v="display">Reports</T>
            <IconButton icon={isPro ? 'share' : 'lock'} label="Export report" size={46} onPress={() => void exportReport()} />
          </View>
          <Segmented<Range> value={range} onChange={setRange} options={[{ key: 'month', label: 'Month' }, { key: 'trend', label: '6 months' }]} compact />
          {range === 'month' ? <MonthSwitcher month={month} onPrev={() => setMonth(addMonths(month, -1))} onNext={() => setMonth(addMonths(month, 1))} canNext={month < currentMonth()} /> : null}
        </View>
      </Reveal>

      {range === 'trend' ? (
        <>
          <Reveal i={1}>
            <Card style={{ gap: 14 }}>
              <SectionHeader title="Spending by month" />
              <Bars data={trend.map((x) => ({ label: monthShort(x.key), value: x.expense, muted: x.key !== currentMonth() && false }))} height={140} target={budgets.overall > 0 ? budgets.overall : undefined} targetLabel="budget" />
            </Card>
          </Reveal>
          <Reveal i={2}>
            <Card style={{ gap: 14 }}>
              <SectionHeader title="Income vs spending" />
              <LineArea height={130} xCount={6} series={[{ points: trend.map((x) => x.income), color: c.income, width: 2.5 }, { points: trend.map((x) => x.expense), color: c.expense, width: 2.5, endDot: true }]} />
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <Legend color={c.income} label="Income" />
                <Legend color={c.expense} label="Spending" />
              </View>
            </Card>
          </Reveal>
          <Reveal i={3}>
            <Card padded={false} style={{ paddingHorizontal: 16 }}>
              {trend.slice().reverse().map((x, i) => (
                <View key={x.key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13, borderTopWidth: i === 0 ? 0 : 0.5, borderTopColor: c.line }}>
                  <T v="bodyMed">{monthLabel(x.key)}</T>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T v="num" style={{ fontSize: 15 }}>{fmt(x.expense)}</T>
                    <T v="caption" tone={x.net >= 0 ? 'income' : 'expense'}>{x.net >= 0 ? 'Saved ' : 'Short '}{fmt(Math.abs(x.net))}</T>
                  </View>
                </View>
              ))}
            </Card>
          </Reveal>
        </>
      ) : cur.length === 0 ? (
        <Card>
          <Empty icon="bar-chart-2" title="No data for this month" body="Add transactions and your report will appear here." />
        </Card>
      ) : (
        <>
          <Reveal i={1}>
            <Card style={{ gap: 16 }}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Stat label="Income" value={fmt(t.income, { compact: true })} tone="income" />
                <Stat label="Spent" value={fmt(t.expense, { compact: true })} tone="expense" />
                <Stat label="Net" value={fmt(t.net, { compact: true, sign: true })} tone={t.net >= 0 ? 'income' : 'expense'} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {delta !== null ? <Pill tone={delta <= 0 ? 'good' : 'bad'} icon={delta <= 0 ? 'trending-down' : 'trending-up'} label={`${Math.abs(Math.round(delta))}% ${delta <= 0 ? 'less' : 'more'} than ${monthShort(prevKey)}`} /> : null}
                {savingsRate !== null ? <Pill tone={savingsRate >= 0 ? 'good' : 'bad'} label={`Savings rate ${savingsRate}%`} /> : null}
              </View>
            </Card>
          </Reveal>

          {insights.length > 0 ? (
            <Reveal i={2}>
              <View style={{ gap: 10 }}>
                <SectionHeader title="Summary" />
                {insights.map((i) => (
                  <Card key={i.id} style={{ padding: 15, flexDirection: 'row', gap: 13 }}>
                    <View style={{ width: 4, borderRadius: 2, backgroundColor: i.tone === 'bad' ? c.expense : i.tone === 'good' ? c.accent : c.inkMute }} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <T v="bodyMed">{i.title}</T>
                      <T v="caption" tone="soft">{i.body}</T>
                    </View>
                  </Card>
                ))}
              </View>
            </Reveal>
          ) : null}

          <Reveal i={3}>
            <Card style={{ gap: 18 }}>
              <SectionHeader title="Spending by category" />
              <View style={{ alignItems: 'center' }}>
                <Donut size={176} thickness={20} data={cat.map((x, i) => ({ value: x.total, color: colorOf(x.categoryId, i) }))}>
                  <T v="caption" tone="mute">Total</T>
                  <T v="title" numberOfLines={1} adjustsFontSizeToFit>{fmt(t.expense, { compact: true })}</T>
                </Donut>
              </View>
              <View style={{ gap: 14 }}>
                {cat.map((x, i) => {
                  const k = cats.find((q) => q.id === x.categoryId);
                  const lim = budgets.byCategory[x.categoryId] ?? 0;
                  const over = lim > 0 && x.total > lim;
                  return (
                    <View key={x.categoryId} style={{ gap: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <CategoryBadge cat={k} colors={c.chart} size={34} />
                        <View style={{ flex: 1 }}>
                          <T v="bodyMed">{k?.name ?? 'Other'}</T>
                          <T v="caption" tone={over ? 'expense' : 'mute'}>{over ? `Over budget by ${fmt(x.total - lim)}` : `${Math.round((x.total / Math.max(1, t.expense)) * 100)}% of spending`}</T>
                        </View>
                        <T v="num" style={{ fontSize: 15 }}>{fmt(x.total)}</T>
                      </View>
                      <ProgressBar value={x.total / Math.max(1, cat[0].total)} color={over ? c.expense : colorOf(x.categoryId, i)} height={5} delay={i * 50} />
                    </View>
                  );
                })}
              </View>
            </Card>
          </Reveal>

          <Reveal i={4}>
            <Card style={{ gap: 14 }}>
              <SectionHeader title="Needs, wants, savings" />
              <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 }}>
                <View style={{ flex: Math.max(0.001, nature.need), backgroundColor: c.chart[1] }} />
                <View style={{ flex: Math.max(0.001, nature.want), backgroundColor: c.chart[2] }} />
                <View style={{ flex: Math.max(0.001, nature.saving), backgroundColor: c.chart[0] }} />
              </View>
              {([['Needs', nature.need, c.chart[1]], ['Wants', nature.want, c.chart[2]], ['Savings', nature.saving, c.chart[0]]] as [string, number, string][]).map(([l, v, col]) => (
                <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: col }} />
                  <T v="body" style={{ flex: 1 }}>{l}</T>
                  <T v="caption" tone="mute">{Math.round((v / spendTotal) * 100)}%</T>
                  <T v="num" style={{ fontSize: 15, minWidth: 80, textAlign: 'right' }}>{fmt(v)}</T>
                </View>
              ))}
              <T v="caption" tone="mute">A common guide is 50% needs, 30% wants, 20% savings.</T>
            </Card>
          </Reveal>

          <Reveal i={5}>
            <Card style={{ gap: 14 }}>
              <SectionHeader title="Spending through the month" />
              <LineArea height={110} xCount={daily.length} series={[{ points: cumulative(daily), color: c.accent, fill: true }]} />
            </Card>
          </Reveal>

          <Reveal i={6}>
            <Card style={{ gap: 14 }}>
              <SectionHeader title="By weekday" />
              <Bars data={wk.map((v, i) => ({ label: weekdayShort(i), value: v, muted: i !== worstDay }))} height={110} />
              {wk[worstDay] > 0 ? <T v="caption" tone="soft">You spend the most on {weekdayShort(worstDay)}s.</T> : null}
            </Card>
          </Reveal>

          {merchants.length > 0 ? (
            <Reveal i={7}>
              <Card padded={false} style={{ paddingHorizontal: 16, paddingTop: 14 }}>
                <SectionHeader title="Top merchants" />
                {merchants.map((m, i) => (
                  <View key={m.name} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, borderTopWidth: i === 0 ? 0 : 0.5, borderTopColor: c.line }}>
                    <View style={{ flex: 1 }}>
                      <T v="bodyMed" numberOfLines={1}>{m.name}</T>
                      <T v="caption" tone="mute">{m.count} {m.count === 1 ? 'payment' : 'payments'}</T>
                    </View>
                    <T v="num" style={{ fontSize: 15 }}>{fmt(m.total)}</T>
                  </View>
                ))}
              </Card>
            </Reveal>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: 'income' | 'expense' }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <T v="label" tone="mute">{label}</T>
      <T v="title" tone={tone} numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 19 }}>{value}</T>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <T v="caption" tone="soft">{label}</T>
    </View>
  );
}
