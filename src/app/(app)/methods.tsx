import React, { useState } from 'react';
import { View } from 'react-native';
import { confirm } from '../../ui/Dialog';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card, Hairline } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { Button } from '../../ui/Button';
import { Press } from '../../ui/Press';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { Reveal } from '../../ui/motion';
import { Pill } from '../../ui/bits';
import { ScreenHeader } from '../../components/common';
import { useData } from '../../store/data';
import { isSafeNickname } from '../../lib/cardSafe';
import type { IconName, PayMethod } from '../../store/types';

const ICONS: IconName[] = ['credit-card', 'dollar-sign', 'smartphone', 'repeat', 'briefcase', 'shopping-bag'];

export default function Methods() {
  const { c } = useTheme();
  const methods = useData((s) => s.methods);
  const upsert = useData((s) => s.upsertMethod);
  const remove = useData((s) => s.deleteMethod);
  const [edit, setEdit] = useState<Partial<PayMethod> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const save = () => {
    const name = edit?.name?.trim() ?? '';
    if (!name) return;
    if (!isSafeNickname(name)) return setErr('Nicknames cannot contain card numbers. Use a name like “Travel card”.');
    upsert({ id: edit?.id, name, icon: edit?.icon ?? 'credit-card' });
    setEdit(null);
    setErr(null);
  };

  return (
    <Screen>
      <Reveal i={0}><ScreenHeader title="Payment methods" subtitle="Nicknames only. We never ask for card numbers, expiry or CVV." back /></Reveal>
      <Reveal i={1}><Pill tone="good" icon="shield" label="No card details are ever stored" /></Reveal>
      <Reveal i={2}><Button label="Add method" icon="plus" variant="soft" onPress={() => { setErr(null); setEdit({ name: '', icon: 'credit-card' }); }} /></Reveal>
      <Reveal i={3}>
        <Card padded={false}>
          {methods.map((m, i) => (
            <View key={m.id}>
              {i > 0 ? <Hairline inset={66} /> : null}
              <Press scaleTo={0.985} onPress={() => { setErr(null); setEdit(m); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
                <View style={{ width: 38, height: 38, borderRadius: 999, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={m.icon} size={17} />
                </View>
                <T v="bodyMed" style={{ flex: 1 }}>{m.name}</T>
                <Icon name="chevron-right" size={18} color={c.inkMute} />
              </Press>
            </View>
          ))}
        </Card>
      </Reveal>

      <Sheet visible={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit method' : 'New method'}>
        {edit ? (
          <View style={{ gap: 16 }}>
            <Field label="Nickname" value={edit.name ?? ''} onChangeText={(name) => { setErr(null); setEdit({ ...edit, name }); }} placeholder="e.g. Travel card" error={err ?? undefined} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {ICONS.map((ic) => {
                const on = edit.icon === ic;
                return (
                  <Press key={ic} scaleTo={0.9} onPress={() => setEdit({ ...edit, icon: ic })} style={{ width: 44, height: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : c.surface2 }}>
                    <Icon name={ic} size={18} color={on ? c.accentInk : c.ink} />
                  </Press>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {edit.id && edit.id !== 'cash' ? (
                <Button label="Delete" variant="danger" style={{ flex: 1 }} onPress={async () => { const cur = edit; setEdit(null); if (await confirm({ tone: 'danger', icon: 'trash-2', title: 'Delete method?', message: 'Its transactions will move to Cash.', confirmLabel: 'Delete' })) remove(cur.id as string); else setEdit(cur); }} />
              ) : null}
              <Button label="Save" style={{ flex: 2 }} disabled={!edit.name?.trim()} onPress={save} />
            </View>
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
