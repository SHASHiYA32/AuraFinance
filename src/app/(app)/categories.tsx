import React, { useState } from 'react';
import { View } from 'react-native';
import { confirm, notify } from '../../ui/Dialog';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card, Hairline } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { Button } from '../../ui/Button';
import { Segmented } from '../../ui/Segmented';
import { Press } from '../../ui/Press';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { Reveal } from '../../ui/motion';
import { CategoryBadge, SectionHeader } from '../../ui/bits';
import { ScreenHeader } from '../../components/common';
import { useData } from '../../store/data';
import type { Category, IconName, Nature } from '../../store/types';

const ICONS: IconName[] = ['home', 'shopping-cart', 'coffee', 'shopping-bag', 'film', 'heart', 'book', 'zap', 'navigation', 'gift', 'map', 'smartphone', 'music', 'scissors', 'briefcase', 'star', 'umbrella', 'truck', 'tool', 'camera'];

export default function Categories() {
  const { c } = useTheme();
  const cats = useData((s) => s.categories);
  const upsert = useData((s) => s.upsertCategory);
  const remove = useData((s) => s.deleteCategory);
  const [edit, setEdit] = useState<Partial<Category> | null>(null);

  const save = () => {
    if (!edit?.name?.trim()) return;
    upsert({ id: edit.id, name: edit.name.trim(), kind: edit.kind ?? 'expense', nature: edit.kind === 'income' ? 'income' : edit.nature ?? 'want', icon: edit.icon ?? 'star', colorIndex: edit.colorIndex ?? 0 });
    setEdit(null);
  };
  const del = async () => {
    if (!edit?.id) return;
    const cur = edit;
    if (cur.id === 'other' || cur.id === 'other-in') {
      setEdit(null);
      await notify({ tone: 'info', title: 'Built-in category', message: 'This is the fallback category and cannot be removed.' });
      setEdit(cur);
      return;
    }
    setEdit(null);
    if (await confirm({ tone: 'danger', icon: 'trash-2', title: 'Delete category?', message: 'Its transactions will move to “Other”.', confirmLabel: 'Delete' })) remove(cur.id as string);
    else setEdit(cur);
  };

  const group = (title: string, kind: Category['kind']) => (
    <View style={{ gap: 10 }}>
      <SectionHeader title={title} />
      <Card padded={false}>
        {cats.filter((x) => x.kind === kind).map((k, i) => (
          <View key={k.id}>
            {i > 0 ? <Hairline inset={68} /> : null}
            <Press scaleTo={0.985} onPress={() => setEdit(k)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
              <CategoryBadge cat={k} colors={c.chart} size={38} />
              <View style={{ flex: 1 }}>
                <T v="bodyMed">{k.name}</T>
                {kind === 'expense' ? <T v="caption" tone="mute" style={{ textTransform: 'capitalize' }}>{k.nature}</T> : null}
              </View>
              <Icon name="chevron-right" size={18} color={c.inkMute} />
            </Press>
          </View>
        ))}
      </Card>
    </View>
  );

  return (
    <Screen>
      <Reveal i={0}><ScreenHeader title="Categories" back /></Reveal>
      <Reveal i={1}><Button label="New category" icon="plus" variant="soft" onPress={() => setEdit({ kind: 'expense', nature: 'want', icon: 'star', colorIndex: 0, name: '' })} /></Reveal>
      <Reveal i={2}>{group('Expenses', 'expense')}</Reveal>
      <Reveal i={3}>{group('Income', 'income')}</Reveal>

      <Sheet visible={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit category' : 'New category'}>
        {edit ? (
          <View style={{ gap: 16 }}>
            <Field label="Name" value={edit.name ?? ''} onChangeText={(name) => setEdit({ ...edit, name })} placeholder="e.g. Pets" autoCapitalize="words" />
            {!edit.id ? <Segmented value={edit.kind ?? 'expense'} onChange={(kind) => setEdit({ ...edit, kind })} options={[{ key: 'expense', label: 'Expense' }, { key: 'income', label: 'Income' }]} compact /> : null}
            {edit.kind !== 'income' ? <Segmented<Nature> value={(edit.nature as Nature) ?? 'want'} onChange={(nature) => setEdit({ ...edit, nature })} options={[{ key: 'need', label: 'Need' }, { key: 'want', label: 'Want' }, { key: 'saving', label: 'Saving' }]} compact /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ICONS.map((ic) => {
                const on = edit.icon === ic;
                return (
                  <Press key={ic} scaleTo={0.9} onPress={() => setEdit({ ...edit, icon: ic })} style={{ width: 42, height: 42, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : c.surface2 }}>
                    <Icon name={ic} size={18} color={on ? c.accentInk : c.ink} />
                  </Press>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {c.chart.map((col, i) => (
                <Press key={col} scaleTo={0.85} onPress={() => setEdit({ ...edit, colorIndex: i })} style={{ width: 28, height: 28, borderRadius: 999, backgroundColor: col, borderWidth: edit.colorIndex === i ? 3 : 0, borderColor: c.ink }} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {edit.id ? <Button label="Delete" variant="danger" style={{ flex: 1 }} onPress={() => void del()} /> : null}
              <Button label="Save" style={{ flex: 2 }} disabled={!edit.name?.trim()} onPress={save} />
            </View>
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
