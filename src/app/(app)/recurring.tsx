import React from 'react';
import { View } from 'react-native';
import { confirm } from '../../ui/Dialog';
import { router } from 'expo-router';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card, Hairline } from '../../ui/Card';
import { Press } from '../../ui/Press';
import { Icon } from '../../ui/Icon';
import { Reveal } from '../../ui/motion';
import { CategoryBadge, Empty } from '../../ui/bits';
import { Button } from '../../ui/Button';
import { ScreenHeader } from '../../components/common';
import { useData } from '../../store/data';
import { useMoney } from '../../lib/useMoney';

export default function Recurring() {
  const { c } = useTheme();
  const { fmt } = useMoney();
  const list = useData((s) => s.recurring);
  const cats = useData((s) => s.categories);
  const remove = useData((s) => s.deleteRecurring);

  return (
    <Screen>
      <Reveal i={0}><ScreenHeader title="Recurring" subtitle="Posted automatically each month." back /></Reveal>
      <Reveal i={1}>
        <Card padded={false}>
          {list.length === 0 ? (
            <Empty icon="repeat" title="Nothing recurring yet" body="Turn on “Repeat every month” when adding rent, salary or a subscription.">
              <Button label="Add one" icon="plus" onPress={() => router.push('/add')} style={{ marginTop: 8 }} />
            </Empty>
          ) : (
            list.map((r, i) => {
              const k = cats.find((x) => x.id === r.categoryId);
              return (
                <View key={r.id}>
                  {i > 0 ? <Hairline inset={66} /> : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14 }}>
                    <CategoryBadge cat={k} colors={c.chart} />
                    <View style={{ flex: 1 }}>
                      <T v="bodyMed" numberOfLines={1}>{r.merchant || k?.name}</T>
                      <T v="caption" tone="mute">Day {r.dayOfMonth} of each month</T>
                    </View>
                    <T v="num" tone={r.kind === 'income' ? 'income' : 'ink'}>{fmt(r.amount)}</T>
                    <Press hitSlop={8} onPress={async () => { if (await confirm({ tone: 'warning', icon: 'repeat', title: 'Stop repeating?', message: 'Past transactions are kept.', confirmLabel: 'Stop' })) remove(r.id); }}>
                      <Icon name="x-circle" size={20} color={c.inkMute} />
                    </Press>
                  </View>
                </View>
              );
            })
          )}
        </Card>
      </Reveal>
    </Screen>
  );
}
