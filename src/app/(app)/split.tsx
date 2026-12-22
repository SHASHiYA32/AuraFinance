import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card, Hairline } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { Button } from '../../ui/Button';
import { Press } from '../../ui/Press';
import { Icon } from '../../ui/Icon';
import { Reveal } from '../../ui/motion';
import { Pill } from '../../ui/bits';
import { notify } from '../../ui/Dialog';
import { ScreenHeader } from '../../components/common';
import { ScanSheet } from '../../components/ScanSheet';
import { useCloud } from '../../store/cloud';
import { useData } from '../../store/data';
import { useSplit } from '../../store/split';
import { formatMoney, parseAmount } from '../../lib/money';

export default function Split() {
  const { c } = useTheme();
  const { configured, user } = useCloud();
  const currency = useData((s) => s.settings.currency);
  const profileName = useData((s) => s.profile.name);
  const { create, join, loadMine, mine } = useSplit();
  const params = useLocalSearchParams<{ code?: string }>();

  const [title, setTitle] = useState('Dinner');
  const [amount, setAmount] = useState('');
  const [name, setName] = useState(profileName);
  const [code, setCode] = useState('');
  const [scan, setScan] = useState(false);
  const [busy, setBusy] = useState<null | 'create' | 'join'>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (user) void loadMine().then((e) => e && setErr(e));
  }, [user, loadMine]);

  const myName = useCallback(() => name.trim() || profileName || user?.email.split('@')[0] || 'Guest', [name, profileName, user]);

  const doCreate = async () => {
    const minor = parseAmount(amount);
    if (minor <= 0) return void notify({ tone: 'warning', title: 'Enter the bill total', message: 'Type the full amount on the bill.' });
    setBusy('create');
    const r = await create(title, currency, minor, myName());
    setBusy(null);
    if (r.error || !r.id) return void notify({ tone: 'danger', title: 'Could not create the room', message: r.error ?? 'Try again.' });
    router.navigate({ pathname: '/split-room', params: { id: r.id } } as never);
  };

  const doJoin = useCallback(
    async (raw: string) => {
      const cleaned = raw.trim().toUpperCase();
      if (cleaned.length !== 6) return void notify({ tone: 'warning', title: 'Check the code', message: 'Room codes have 6 letters and numbers.' });
      setBusy('join');
      const r = await join(cleaned, myName());
      setBusy(null);
      if (r.error || !r.id) return void notify({ tone: 'danger', title: 'Could not join', message: r.error ?? 'Try again.' });
      setCode('');
      router.navigate({ pathname: '/split-room', params: { id: r.id } } as never);
    },
    [join, myName],
  );

  // Opened from a QR scanned with the phone's own camera: aurafinance://split?code=ABC123
  useEffect(() => {
    if (params.code && user) void doJoin(String(params.code));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.code, user?.id]);

  const signedOut = !configured || !user;

  return (
    <Screen>
      <Reveal i={0}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <ScreenHeader title="Split bill" subtitle="Share a bill fairly, and get paid back." back />
          </View>
          <Pill label="Beta" tone="good" style={{ marginTop: 34 }} />
        </View>
      </Reveal>

      {signedOut ? (
        <Reveal i={1}>
          <Card style={{ gap: 12 }}>
            <T v="heading">Sign in to split bills</T>
            <T v="body" tone="soft">
              Rooms are shared live between phones, so everyone needs an AuraFinance account. It is free.
            </T>
            <Button label={configured ? 'Sign in or create account' : 'Cloud is not set up'} disabled={!configured} onPress={() => router.navigate('/account' as never)} />
          </Card>
        </Reveal>
      ) : (
        <>
          <Reveal i={1}>
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon name="plus-circle" size={18} />
                <T v="heading">I paid the bill</T>
              </View>
              <Field label="What is it for" value={title} onChangeText={setTitle} placeholder="Dinner" maxLength={60} />
              <Field label={`Bill total (${currency})`} value={amount} onChangeText={setAmount} placeholder="30.00" keyboardType="decimal-pad" />
              <Field label="Your name in the room" value={name} onChangeText={setName} placeholder={profileName || 'Your name'} maxLength={30} />
              <Button label="Create room and QR" icon="grid" loading={busy === 'create'} onPress={() => void doCreate()} />
            </Card>
          </Reveal>

          <Reveal i={2}>
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon name="log-in" size={18} />
                <T v="heading">Join a friend's room</T>
              </View>
              <Field label="Room code" value={code} onChangeText={(t) => setCode(t.toUpperCase())} placeholder="ABC123" autoCapitalize="characters" autoCorrect={false} maxLength={6} />
              <View style={{ gap: 10 }}>
                <Button label="Join room" loading={busy === 'join'} onPress={() => void doJoin(code)} />
                <Button label="Scan QR code" icon="camera" variant="ghost" onPress={() => setScan(true)} />
              </View>
            </Card>
          </Reveal>

          {err ? (
            <Card>
              <T v="body" color={c.expense}>
                {err}
              </T>
            </Card>
          ) : null}

          {mine.length ? (
            <Reveal i={3}>
              <Card style={{ gap: 4 }}>
                <T v="heading" style={{ marginBottom: 8 }}>
                  Your rooms
                </T>
                {mine.map((r, i) => (
                  <View key={r.id}>
                    {i ? <Hairline /> : null}
                    <Press onPress={() => router.navigate({ pathname: '/split-room', params: { id: r.id } } as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}>
                      <View style={{ flex: 1 }}>
                        <T v="bodyMed" numberOfLines={1}>
                          {r.title}
                        </T>
                        <T v="caption" tone="mute">
                          {r.code} · {new Date(r.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                        </T>
                      </View>
                      <T v="bodyMed">{formatMoney(r.total_minor, { currency: r.currency })}</T>
                      <Pill label={r.status === 'open' ? 'Open' : 'Closed'} tone={r.status === 'open' ? 'good' : 'neutral'} />
                    </Press>
                  </View>
                ))}
              </Card>
            </Reveal>
          ) : null}
        </>
      )}

      <ScanSheet
        visible={scan}
        onClose={() => setScan(false)}
        onCode={(cde) => {
          setScan(false);
          void doJoin(cde);
        }}
      />
    </Screen>
  );
}
