import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card, Hairline } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { Reveal } from '../../ui/motion';
import { Pill } from '../../ui/bits';
import { confirm, notify } from '../../ui/Dialog';
import { ScreenHeader } from '../../components/common';
import { CheckoutSheet } from '../../components/CheckoutSheet';
import { useCloud, type CheckoutSession } from '../../store/cloud';
import { joinLink, useSplit } from '../../store/split';
import { formatMoney, parseAmount, toMajor } from '../../lib/money';

export default function SplitRoom() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useCloud((s) => s.user);
  const { room, members, loading, busy, payoutsReady, open, close, setMyAmount, updateBill, closeRoom, leave, checkPayouts, startPayoutSetup, payCheckout, confirmPayment } = useSplit();

  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [ownSheet, setOwnSheet] = useState(false);
  const [editSheet, setEditSheet] = useState(false);
  const [ownText, setOwnText] = useState('');
  const [titleText, setTitleText] = useState('');
  const [totalText, setTotalText] = useState('');
  const [country, setCountry] = useState('');

  useEffect(() => {
    if (!id) return;
    void open(String(id)).then(setLoadErr);
    return () => close();
  }, [id, open, close]);

  const isHost = !!room && room.host_id === user?.id;
  const me = members.find((m) => m.user_id === user?.id);
  const money = (n: number) => formatMoney(n, { currency: room?.currency ?? 'USD' });

  useEffect(() => {
    if (isHost) void checkPayouts();
  }, [isHost, checkPayouts]);

  const collected = useMemo(() => members.filter((m) => m.paid || m.user_id === room?.host_id).reduce((a, m) => a + m.share_minor, 0), [members, room]);
  const pct = room ? Math.min(100, Math.round((collected / room.total_minor) * 100)) : 0;
  const closed = room?.status === 'closed';

  if (loading && !room) {
    return (
      <Screen>
        <ScreenHeader title="Split bill" back />
        <T v="body" tone="mute">
          Opening room…
        </T>
      </Screen>
    );
  }
  if (!room) {
    return (
      <Screen>
        <ScreenHeader title="Split bill" back />
        <Card>
          <T v="body" color={c.expense}>
            {loadErr ?? 'Room not found.'}
          </T>
        </Card>
      </Screen>
    );
  }

  const pay = async () => {
    const r = await payCheckout();
    if ('error' in r) return void notify({ tone: 'danger', title: 'Could not start payment', message: r.error });
    setSession(r);
  };
  const paid = async (s: CheckoutSession) => {
    setSession(null);
    const err = await confirmPayment(s.sessionId);
    void notify(err ? { tone: 'warning', icon: 'alert-circle', title: 'Payment received', message: err } : { tone: 'success', icon: 'check-circle', title: 'Paid', message: `${money(me?.share_minor ?? 0)} went to ${members.find((m) => m.user_id === room.host_id)?.display_name ?? 'the host'}.` });
  };
  const share = () => void Share.share({ message: `Join my AuraFinance split "${room.title}". Room code: ${room.code}\n${joinLink(room.code)}` });

  const saveOwn = async (value: number | null) => {
    const err = await setMyAmount(value);
    if (err) return void notify({ tone: 'danger', title: 'Could not change your amount', message: err });
    setOwnSheet(false);
  };
  const saveBill = async () => {
    const total = parseAmount(totalText);
    const err = await updateBill(titleText, total);
    if (err) return void notify({ tone: 'danger', title: 'Could not change the bill', message: err });
    setEditSheet(false);
  };
  const setupPayouts = async () => {
    const r = await startPayoutSetup(country.trim());
    if (r.error || !r.url) return void notify({ tone: 'danger', title: 'Payout setup', message: r.error ?? 'Try again.' });
    await Linking.openURL(r.url);
  };
  const closeIt = async () => {
    const ok = await confirm({ tone: 'warning', icon: 'lock', title: 'Close this room?', message: 'Nobody can join or pay after this. Payments already made stay with you.', confirmLabel: 'Close room', cancelLabel: 'Keep open' });
    if (ok) {
      const err = await closeRoom();
      if (err) void notify({ tone: 'danger', title: 'Could not close', message: err });
    }
  };
  const leaveIt = async () => {
    const ok = await confirm({ tone: 'warning', icon: 'log-out', title: 'Leave this room?', message: 'Your share goes back to the others.', confirmLabel: 'Leave', cancelLabel: 'Stay' });
    if (ok) {
      const err = await leave();
      if (err) return void notify({ tone: 'danger', title: 'Could not leave', message: err });
      router.navigate('/split' as never);
    }
  };

  return (
    <Screen>
      <Reveal i={0}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <ScreenHeader title={room.title} subtitle={`${money(room.total_minor)} · ${isHost ? 'You paid' : 'Paid by ' + (members.find((m) => m.user_id === room.host_id)?.display_name ?? 'host')}`} back />
          </View>
          <Pill label={closed ? 'Closed' : 'Live'} tone={closed ? 'neutral' : 'good'} icon={closed ? 'lock' : 'radio'} style={{ marginTop: 34 }} />
        </View>
      </Reveal>

      {!closed ? (
        <Reveal i={1}>
          <Card style={{ alignItems: 'center', gap: 14 }}>
            <View style={{ padding: 16, borderRadius: 28, backgroundColor: '#fff' }}>
              <QRCode value={joinLink(room.code)} size={196} color="#14142B" backgroundColor="#fff" />
            </View>
            <T v="display" style={{ letterSpacing: 6, fontSize: 30 }}>
              {room.code}
            </T>
            <T v="caption" tone="mute" align="center">
              Friends scan this in AuraFinance, or type the code.
            </T>
            <Button label="Share invite" icon="share-2" variant="soft" onPress={share} />
          </Card>
        </Reveal>
      ) : null}

      <Reveal i={2}>
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <T v="heading">Who owes what</T>
            <T v="caption" tone="mute">
              {members.length} {members.length === 1 ? 'person' : 'people'}
            </T>
          </View>
          <View style={{ height: 8, borderRadius: 99, backgroundColor: c.surface2, overflow: 'hidden' }}>
            <View style={{ width: `${pct}%`, height: '100%', borderRadius: 99, backgroundColor: c.accent }} />
          </View>
          <T v="caption" tone="mute">
            {money(collected)} of {money(room.total_minor)} settled
          </T>
          {members.map((m, i) => (
            <View key={m.user_id}>
              {i ? <Hairline /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <T v="bodyMed" color={c.accent}>
                    {m.display_name.charAt(0).toUpperCase()}
                  </T>
                </View>
                <View style={{ flex: 1 }}>
                  <T v="bodyMed" numberOfLines={1}>
                    {m.display_name}
                    {m.user_id === user?.id ? ' (you)' : ''}
                  </T>
                  <T v="caption" tone="mute">
                    {m.user_id === room.host_id ? 'Paid the bill' : m.own_minor != null ? 'Own amount' : 'Equal share'}
                  </T>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <T v="bodyMed">{money(m.share_minor)}</T>
                  {m.user_id === room.host_id ? <Pill label="Host" /> : m.paid ? <Pill label="Paid" tone="good" icon="check" /> : <Pill label="Owes" tone="bad" />}
                </View>
              </View>
            </View>
          ))}
        </Card>
      </Reveal>

      {!isHost && me && !closed ? (
        <Reveal i={3}>
          <Card style={{ gap: 12 }}>
            <T v="label" tone="mute">
              YOUR SHARE
            </T>
            <T v="display" style={{ fontSize: 40 }}>
              {money(me.share_minor)}
            </T>
            {me.paid ? (
              <Pill label="You have paid" tone="good" icon="check-circle" />
            ) : (
              <View style={{ gap: 10 }}>
                <Button label={`Pay ${money(me.share_minor)}`} icon="credit-card" loading={busy === 'pay'} disabled={me.share_minor <= 0} onPress={() => void pay()} />
                <Button
                  label={me.own_minor != null ? 'Change my amount' : 'I owe less than this'}
                  variant="ghost"
                  onPress={() => {
                    setOwnText(me.own_minor != null ? String(toMajor(me.own_minor)) : '');
                    setOwnSheet(true);
                  }}
                />
                <Button label="Leave room" variant="ghost" onPress={() => void leaveIt()} />
              </View>
            )}
            <T v="caption" tone="mute">
              Card details go straight to Stripe. The money is sent to the host's bank account.
            </T>
          </Card>
        </Reveal>
      ) : null}

      {isHost && !closed ? (
        <Reveal i={3}>
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T v="heading">Get paid back</T>
              <Pill label={payoutsReady ? 'Payouts ready' : payoutsReady === false ? 'Set up needed' : 'Checking…'} tone={payoutsReady ? 'good' : payoutsReady === false ? 'bad' : 'neutral'} />
            </View>
            {payoutsReady ? (
              <T v="body" tone="soft">
                Friends pay by card and Stripe sends the money to your bank account.
              </T>
            ) : (
              <View style={{ gap: 10 }}>
                <T v="body" tone="soft">
                  Before friends can pay you, Stripe needs to set up your payout account (name, date of birth and bank details). You do this once, on Stripe's secure page. AuraFinance never sees your bank details.
                </T>
                <Field label="Your country code (e.g. US, GB, AU)" value={country} onChangeText={(t) => setCountry(t.toUpperCase())} autoCapitalize="characters" maxLength={2} placeholder="US" />
                <Button label="Set up payouts" icon="external-link" loading={busy === 'payout'} onPress={() => void setupPayouts()} />
                <Button label="I finished, check again" variant="ghost" onPress={() => void checkPayouts()} />
              </View>
            )}
            <Hairline />
            <Button
              label="Edit bill total"
              variant="ghost"
              onPress={() => {
                setTitleText(room.title);
                setTotalText(String(toMajor(room.total_minor)));
                setEditSheet(true);
              }}
            />
            <Button label="Close room" variant="danger" onPress={() => void closeIt()} />
          </Card>
        </Reveal>
      ) : null}

      <Sheet visible={ownSheet} onClose={() => setOwnSheet(false)} title="I owe less">
        <View style={{ gap: 14 }}>
          <T v="body" tone="soft">
            Enter only what you had. The rest is shared equally between everyone else.
          </T>
          <Field label={`My amount (${room.currency})`} value={ownText} onChangeText={setOwnText} keyboardType="decimal-pad" placeholder="0.00" />
          <Button label="Save my amount" onPress={() => void saveOwn(parseAmount(ownText))} />
          {me?.own_minor != null ? <Button label="Back to equal share" variant="ghost" onPress={() => void saveOwn(null)} /> : null}
        </View>
      </Sheet>

      <Sheet visible={editSheet} onClose={() => setEditSheet(false)} title="Edit bill">
        <View style={{ gap: 14 }}>
          <Field label="What is it for" value={titleText} onChangeText={setTitleText} maxLength={60} />
          <Field label={`Bill total (${room.currency})`} value={totalText} onChangeText={setTotalText} keyboardType="decimal-pad" />
          <Button label="Save" onPress={() => void saveBill()} />
        </View>
      </Sheet>

      <CheckoutSheet session={session} onClose={() => setSession(null)} onComplete={(s) => void paid(s)} onError={(m) => { setSession(null); void notify({ tone: 'danger', title: 'Payment form problem', message: m }); }} />
    </Screen>
  );
}
