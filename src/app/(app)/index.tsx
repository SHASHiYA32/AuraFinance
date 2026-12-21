import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card, Hairline } from '../../ui/Card';
import { Press } from '../../ui/Press';
import { Icon } from '../../ui/Icon';
import { Reveal, CountText } from '../../ui/motion';
import { Empty, Pill, ProgressBar, SectionHeader } from '../../ui/bits';
import { Button } from '../../ui/Button';
import { Donut } from '../../charts/Donut';
import { LineArea } from '../../charts/LineArea';
import { TxRow } from '../../components/common';
import { useData } from '../../store/data';
import { useMoney } from '../../lib/useMoney';
import { buildInsights, byCategory, cumulative, dailyExpense, inMonth, pace, totals } from '../../lib/analytics';
import { addMonths, currentMonth, daysInMonth, greeting, monthLabel } from '../../lib/dates';

export default function Home() {
  const { c } = useTheme();
  const { fmt } = useMoney();
  const name = useData((s) => s.profile.name);
  const txs = useData((s) => s.transactions);
  const cats = useData((s) => s.categories);
  const budgets = useData((s) => s.budgets);
  const hide = useData((s) => s.settings.hideBalances);
  const update = useData((s) => s.updateSettings);
  const month = currentMonth();
  const [ver, setVer] = useState(0);

  const data = useMemo(() => {
    const cur = inMonth(txs, month);
    const t = totals(cur);
    const p = pace(txs, budgets, month);
    const daily = dailyExpense(txs, month);
    const cum = cumulative(daily, p.dayOfMonth);
    const cat = byCategory(cur).slice(0, 5);
    const ins = buildInsights(txs, cats, budgets, month, addMonths(month, -1), (n) => fmt(n, { ignoreHide: true }));
    return { cur, t, p, daily, cum, cat, ins };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [txs, cats, budgets, month, ver]);

  const { t, p, cat, ins } = data;
  const hasBudget = p.limit > 0;
  const over = hasBudget && p.left < 0;
  const usedPct = hasBudget ? p.spent / p.limit : 0;
  const total = daysInMonth(month);
  const ideal = hasBudget ? Array.from({ length: total }, (_, i) => ((i + 1) / total) * p.limit) : [];
  const recent = txs.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt)).slice(0, 5);

  return (
    <Screen onRefresh={() => setVer((v) => v + 1)} refreshing={false}>
      <Reveal i={0}>
        <View style={{ gap: 4 }}>
          <T v="caption" tone="mute">
            {greeting()}
            {name ? `, ${name.split(' ')[0]}` : ''}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T v="label" tone="mute">
              {hasBudget ? (over ? 'Over budget' : 'Left to spend') : 'Net this month'}
            </T>
            <Press onPress={() => update({ hideBalances: !hide })} hitSlop={10} accessibilityLabel={hide ? 'Show balances' : 'Hide balances'}>
              <Icon name={hide ? 'eye-off' : 'eye'} size={18} color={c.inkSoft} />
            </Press>
          </View>
          <CountText
            v="hero"
            tone={over ? 'expense' : 'ink'}
            value={hasBudget ? p.left : t.net}
            format={(n) => fmt(n)}
            adjustsFontSizeToFit
            numberOfLines={1}
          />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            <Pill tone="good" icon="arrow-down-left" label={`In ${fmt(t.income, { compact: true })}`} />
            <Pill tone="bad" icon="arrow-up-right" label={`Out ${fmt(t.expense, { compact: true })}`} />
            {hasBudget && p.isCurrent && p.safePerDay > 0 ? <Pill label={`${fmt(p.safePerDay, { compact: true })} / day safe`} icon="sun" /> : null}
          </View>
        </View>
      </Reveal>

      {txs.length === 0 ? (
        <Reveal i={1}>
          <Card>
            <Empty icon="plus-circle" title="Add your first transaction" body="Log an expense or income, or paste a card payment message and we will read it for you.">
              <Button label="Add transaction" icon="plus" onPress={() => router.push('/add')} style={{ marginTop: 8 }} />
            </Empty>
          </Card>
        </Reveal>
      ) : (
        <>
          <Reveal i={1}>
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <T v="heading">{monthLabel(month)}</T>
                <T v="caption" tone="mute">
                  Day {p.dayOfMonth} of {total}
                </T>
              </View>
              {hasBudget ? (
                <>
                  <ProgressBar value={usedPct} color={over ? c.expense : c.accent} height={10} />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T v="caption" tone="soft">
                      {fmt(p.spent)} of {fmt(p.limit)}
                    </T>
                    <T v="caption" tone={over ? 'expense' : 'accent'} style={{ fontFamily: 'Inter_600SemiBold' }}>
                      {Math.round(usedPct * 100)}%
                    </T>
                  </View>
                  <LineArea
                    height={104}
                    xCount={total}
                    max={Math.max(p.limit, p.projected, p.spent) * 1.05}
                    series={[
                      { points: ideal, color: c.inkMute, dashed: true, width: 1.5 },
                      { points: data.cum, color: over ? c.expense : c.accent, fill: true, endDot: true },
                    ]}
                  />
                  <T v="caption" tone="mute">
                    Dashed line is an even spending pace for your budget.
                  </T>
                </>
              ) : (
                <>
                  <LineArea height={104} xCount={total} series={[{ points: data.cum, color: c.accent, fill: true, endDot: true }]} />
                  <Press onPress={() => router.navigate('/budgets')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <T v="caption" tone="accent" style={{ fontFamily: 'Inter_600SemiBold' }}>
                      Set a monthly budget
                    </T>
                    <Icon name="arrow-right" size={14} color={c.accent} />
                  </Press>
                </>
              )}
            </Card>
          </Reveal>

          {ins.length > 0 ? (
            <Reveal i={2}>
              <View style={{ gap: 10 }}>
                <SectionHeader title="Worth knowing" />
                {ins.map((i) => (
                  <Card key={i.id} style={{ flexDirection: 'row', gap: 13, alignItems: 'flex-start', padding: 15 }}>
                    <View style={{ width: 8, alignSelf: 'stretch', borderRadius: 4, backgroundColor: i.tone === 'bad' ? c.expense : i.tone === 'good' ? c.accent : c.inkMute }} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <T v="bodyMed">{i.title}</T>
                      <T v="caption" tone="soft">
                        {i.body}
                      </T>
                    </View>
                  </Card>
                ))}
              </View>
            </Reveal>
          ) : null}

          {cat.length > 0 ? (
            <Reveal i={3}>
              <Card style={{ gap: 16 }}>
                <SectionHeader title="Where it went" action="Full report" onAction={() => router.navigate('/reports')} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
                  <Donut size={132} thickness={15} data={cat.map((x, i) => ({ value: x.total, color: c.chart[(cats.find((k) => k.id === x.categoryId)?.colorIndex ?? i) % c.chart.length] }))}>
                    <T v="caption" tone="mute">
                      Spent
                    </T>
                    <T v="num" style={{ fontSize: 15 }} numberOfLines={1} adjustsFontSizeToFit>
                      {fmt(t.expense, { compact: true })}
                    </T>
                  </Donut>
                  <View style={{ flex: 1, gap: 9 }}>
                    {cat.slice(0, 4).map((x, i) => {
                      const k = cats.find((q) => q.id === x.categoryId);
                      return (
                        <View key={x.categoryId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: c.chart[(k?.colorIndex ?? i) % c.chart.length] }} />
                          <T v="caption" style={{ flex: 1 }} numberOfLines={1}>
                            {k?.name ?? 'Other'}
                          </T>
                          <T v="caption" tone="soft">
                            {Math.round((x.total / Math.max(1, t.expense)) * 100)}%
                          </T>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </Card>
            </Reveal>
          ) : null}

          <Reveal i={4}>
            <Card style={{ paddingVertical: 8 }}>
              <View style={{ paddingTop: 8 }}>
                <SectionHeader title="Recent" action="See all" onAction={() => router.navigate('/transactions')} />
              </View>
              {recent.map((tx, i) => (
                <View key={tx.id}>
                  {i > 0 ? <Hairline inset={53} /> : null}
                  <TxRow tx={tx} showDate onPress={() => router.push({ pathname: '/add', params: { id: tx.id } })} />
                </View>
              ))}
            </Card>
          </Reveal>
        </>
      )}
    </Screen>
  );
}
