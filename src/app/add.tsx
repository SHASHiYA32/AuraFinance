import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { Switch } from '../ui/Switch';
import { confirm, notify } from '../ui/Dialog';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { font } from '../theme/tokens';
import { T } from '../ui/Text';
import { Segmented } from '../ui/Segmented';
import { Field } from '../ui/Field';
import { Button, IconButton } from '../ui/Button';
import { Press } from '../ui/Press';
import { Icon } from '../ui/Icon';
import { Pill } from '../ui/bits';
import { DateField } from '../components/DateField';
import { useData } from '../store/data';
import { useMoney } from '../lib/useMoney';
import { CURRENCIES, parseAmount, toMajor } from '../lib/money';
import { containsCardData, parseCardMessage, scrubSensitive } from '../lib/cardSafe';
import { guessCategory } from '../lib/guess';
import { addMonths, fromDay, monthKey, toDay } from '../lib/dates';
import { crossing, notifyNow } from '../lib/notify';
import { inMonth, totals, byCategory } from '../lib/analytics';
import type { Kind } from '../store/types';

type Mode = 'expense' | 'income' | 'card';

export default function Add() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { fmt, currency } = useMoney();
  const symbol = CURRENCIES.find((x) => x.code === currency)?.symbol ?? currency;

  const categories = useData((s) => s.categories);
  const methods = useData((s) => s.methods);
  const existing = useData((s) => (id ? s.transactions.find((t) => t.id === id) : undefined));

  const [mode, setMode] = useState<Mode>(existing?.kind === 'income' ? 'income' : 'expense');
  const [amount, setAmount] = useState(existing ? String(toMajor(existing.amount)) : '');
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? '');
  const [methodId, setMethodId] = useState(existing?.methodId ?? 'debit');
  const [date, setDate] = useState(existing?.date ?? toDay());
  const [merchant, setMerchant] = useState(existing?.merchant ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [recurring, setRecurring] = useState(false);
  const [message, setMessage] = useState('');
  const [stripped, setStripped] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const kind: Kind = mode === 'income' ? 'income' : 'expense';
  const visibleCats = useMemo(() => categories.filter((x) => x.kind === kind), [categories, kind]);

  useEffect(() => {
    if (!visibleCats.some((x) => x.id === categoryId)) setCategoryId('');
  }, [visibleCats, categoryId]);

  // Parse a pasted bank / wallet notification. Card numbers, expiry and CVV never leave this function.
  useEffect(() => {
    if (mode !== 'card' || message.trim().length < 6) return;
    const p = parseCardMessage(message);
    setStripped(p.hadCardData);
    if (p.amount) setAmount(String(toMajor(p.amount)));
    if (p.merchant) {
      setMerchant(p.merchant);
      const g = guessCategory(p.merchant, categories);
      if (g) setCategoryId(g);
    }
  }, [message, mode, categories]);

  const onSave = () => {
    const minor = parseAmount(amount);
    if (minor <= 0) return setErr('Enter an amount greater than zero.');
    if (!categoryId) return setErr('Pick a category.');
    setErr(null);

    const cleanNote = scrubSensitive(note);
    const cleanMerchant = scrubSensitive(merchant);
    const store = useData.getState();
    const payload = {
      kind,
      amount: minor,
      categoryId,
      methodId: mode === 'card' && !methodId ? 'credit' : methodId || 'cash',
      date,
      merchant: cleanMerchant,
      note: cleanNote,
      source: (mode === 'card' ? 'message' : 'manual') as 'message' | 'manual',
    };

    if (existing) {
      store.updateTx(existing.id, { ...payload, source: existing.source });
    } else {
      const m = monthKey(date);
      const before = inMonth(store.transactions, m);
      store.addTx(payload);
      if (kind === 'expense' && store.settings.budgetAlerts) {
        const spentBefore = totals(before).expense;
        const catBefore = byCategory(before).find((x) => x.categoryId === categoryId)?.total ?? 0;
        const limit = store.budgets.overall > 0 ? store.budgets.overall : 0;
        const catLimit = store.budgets.byCategory[categoryId] ?? 0;
        const a = crossing(spentBefore, spentBefore + minor, limit);
        const b = crossing(catBefore, catBefore + minor, catLimit);
        const name = categories.find((x) => x.id === categoryId)?.name ?? 'this category';
        if (a === 'over') void notifyNow('Monthly budget exceeded', 'You are now over your overall budget for the month.');
        else if (b === 'over') void notifyNow(`${name} is over budget`, `${fmt(catBefore + minor - catLimit, { ignoreHide: true })} above its limit.`);
        else if (a === 'near') void notifyNow('80% of budget used', 'You have used 80% of this month’s budget.');
        else if (b === 'near') void notifyNow(`${name} nearing its limit`, 'You have used 80% of this category budget.');
      }
      if (recurring) {
        const day = fromDay(date).getDate();
        store.addRecurring({ kind, amount: minor, categoryId, methodId: payload.methodId, merchant: cleanMerchant, note: cleanNote, dayOfMonth: day, startMonth: addMonths(m, 1) });
      }
    }
    if (containsCardData(note) || containsCardData(merchant)) {
      void notify({ tone: 'success', icon: 'shield', title: 'Card details removed', message: 'We never store card numbers, expiry dates or CVVs, so anything that looked like one was removed from your note.' });
    }
    router.back();
  };

  const onDelete = async () => {
    const ok = await confirm({ tone: 'danger', icon: 'trash-2', title: 'Delete transaction?', message: 'This cannot be undone.', confirmLabel: 'Delete' });
    if (!ok) return;
    if (existing) useData.getState().deleteTx(existing.id);
    router.back();
  };

  const accent = kind === 'income' ? c.income : c.ink;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: Platform.OS === 'android' ? insets.top + 8 : 18, paddingHorizontal: 20, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="title">{existing ? 'Edit transaction' : 'New transaction'}</T>
        <IconButton icon="x" label="Close" onPress={() => router.back()} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 22, paddingBottom: insets.bottom + 120 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {!existing ? (
          <Segmented<Mode>
            value={mode}
            onChange={setMode}
            options={[
              { key: 'expense', label: 'Expense' },
              { key: 'income', label: 'Income' },
              { key: 'card', label: 'Card payment' },
            ]}
          />
        ) : null}

        {mode === 'card' && !existing ? (
          <Animated.View entering={FadeInDown.duration(320)} style={{ gap: 10 }}>
            <Field
              label="Paste the payment message"
              value={message}
              onChangeText={setMessage}
              placeholder={'e.g. "Purchase of $24.50 at Cafe Nero on your card"'}
              multiline
              style={{ minHeight: 92, textAlignVertical: 'top' }}
              hint="We read the amount and merchant. Card numbers, expiry and CVV are discarded and never saved."
            />
            {stripped ? <Pill tone="good" icon="shield" label="Card details detected and discarded" /> : null}
          </Animated.View>
        ) : null}

        <View style={{ gap: 6 }}>
          <T v="label" tone="mute">
            Amount
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <T v="title" tone="mute" style={{ fontSize: 26 }}>
              {symbol}
            </T>
            <TextInput
              value={amount}
              onChangeText={(v) => setAmount(v.replace(/[^0-9.,]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={c.inkMute}
              selectionColor={c.accent}
              autoFocus={!existing && mode !== 'card'}
              style={{ flex: 1, minWidth: 0, fontFamily: font.displayBold, fontSize: 48, letterSpacing: -1.5, color: accent, padding: 0 }}
              accessibilityLabel="Amount"
            />
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <T v="label" tone="mute">
            Category
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {visibleCats.map((cat) => {
              const on = cat.id === categoryId;
              const col = c.chart[cat.colorIndex % c.chart.length];
              return (
                <Press key={cat.id} scaleTo={0.94} onPress={() => setCategoryId(cat.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingHorizontal: 13, borderRadius: 999, backgroundColor: on ? col : c.surface2 }}>
                  <Icon name={cat.icon} size={15} color={on ? '#fff' : col} />
                  <T v="bodyMed" color={on ? '#fff' : c.ink} style={{ fontSize: 13.5 }}>
                    {cat.name}
                  </T>
                </Press>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <T v="label" tone="mute">
            Date
          </T>
          <DateField value={date} onChange={setDate} />
        </View>

        <View style={{ gap: 10 }}>
          <T v="label" tone="mute">
            {mode === 'income' ? 'Received into' : mode === 'card' ? 'Paid with' : 'Paid with'}
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {methods.map((m) => {
              const on = m.id === methodId;
              return (
                <Press key={m.id} scaleTo={0.94} onPress={() => setMethodId(m.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingHorizontal: 13, borderRadius: 999, backgroundColor: on ? c.accent : c.surface2 }}>
                  <Icon name={m.icon} size={15} color={on ? c.accentInk : c.ink} />
                  <T v="bodyMed" color={on ? c.accentInk : c.ink} style={{ fontSize: 13.5 }}>
                    {m.name}
                  </T>
                </Press>
              );
            })}
          </View>
        </View>

        <Field label={kind === 'income' ? 'Source (optional)' : 'Merchant (optional)'} value={merchant} onChangeText={setMerchant} placeholder={kind === 'income' ? 'Employer, client…' : 'Where did you pay?'} />
        <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Anything to remember" hint="Please do not type card numbers. They are removed automatically." />

        {!existing ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.surface, borderRadius: 30, padding: 16, borderWidth: 0.5, borderColor: c.line }}>
            <View style={{ flex: 1, gap: 2, paddingRight: 12 }}>
              <T v="bodyMed">Repeat every month</T>
              <T v="caption" tone="mute">
                Great for rent, salary and subscriptions.
              </T>
            </View>
            <Switch value={recurring} onValueChange={setRecurring} />
          </View>
        ) : null}

        {err ? (
          <Animated.View entering={FadeIn}>
            <T v="caption" tone="expense">
              {err}
            </T>
          </Animated.View>
        ) : null}

        <View style={{ gap: 10 }}>
          <Button label={existing ? 'Save changes' : kind === 'income' ? 'Add income' : 'Add expense'} onPress={onSave} />
          {existing ? <Button label="Delete transaction" variant="danger" onPress={() => void onDelete()} /> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
