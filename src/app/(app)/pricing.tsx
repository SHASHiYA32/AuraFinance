import React, { useState } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card } from '../../ui/Card';
import { Icon } from '../../ui/Icon';
import { Press } from '../../ui/Press';
import { Button } from '../../ui/Button';
import { Segmented } from '../../ui/Segmented';
import { Reveal } from '../../ui/motion';
import { Pill } from '../../ui/bits';
import { confirm, notify } from '../../ui/Dialog';
import { ScreenHeader } from '../../components/common';
import { useCloud, type CheckoutSession } from '../../store/cloud';
import { CheckoutSheet } from '../../components/CheckoutSheet';
import { PlanCard } from '../../components/PlanCard';
import { BackupStatusCard } from '../../components/BackupStatusCard';
import { FREE_FEATURES, PRICES, PRO_FEATURES, RETENTION_MONTHS, yearlySavingPct, type Billing } from '../../lib/plans';

function Feature({ text, color, dim }: { text: string; color: string; dim?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: dim ? 'rgba(128,128,160,0.18)' : 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        <Icon name="check" size={13} color={color} />
      </View>
      <T v="body" color={color} style={{ flex: 1 }}>
        {text}
      </T>
    </View>
  );
}

export default function Pricing() {
  const { c } = useTheme();
  const { configured, user, isPro, proUntil, busy, createCheckout, confirmCheckout, restorePurchase, dbError } = useCloud();
  const [billing, setBilling] = useState<Billing>('yearly');
  const [session, setSession] = useState<CheckoutSession | null>(null);

  const price = PRICES[billing];
  const perMonth = billing === 'yearly' ? PRICES.yearly / 12 : PRICES.monthly;
  const until = proUntil ? new Date(proUntil).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

  const upgrade = async () => {
    if (!configured) return void notify({ tone: 'info', icon: 'cloud-off', title: 'Cloud is not set up', message: 'Upgrades need the cloud service. Add your Supabase keys to this build first.' });
    if (!user) {
      const go = await confirm({ tone: 'info', icon: 'user', title: 'Sign in to upgrade', message: 'Pro belongs to your account, so your plan and backup follow you to any phone.', confirmLabel: 'Sign in', cancelLabel: 'Not now' });
      if (go) router.navigate('/account' as never);
      return;
    }
    const r = await createCheckout(billing);
    if ('error' in r) return void notify({ tone: 'danger', title: 'Could not start checkout', message: r.error });
    setSession(r);
  };

  const paid = async (s: CheckoutSession) => {
    setSession(null);
    const err = await confirmCheckout(s.sessionId);
    void notify(err ? { tone: 'warning', icon: 'alert-circle', title: 'Payment received', message: err } : { tone: 'success', icon: 'check-circle', title: 'Welcome to Pro', message: 'Your plan is active. Set up cloud backup below to protect your data.' });
  };

  return (
    <Screen>
      <Reveal i={0}>
        <ScreenHeader title="Pricing" subtitle="Tracking is free forever. Pro keeps your data safe in the cloud." back />
      </Reveal>

      <Reveal i={1}>
        <Segmented<Billing> value={billing} onChange={setBilling} options={[{ key: 'monthly', label: 'Monthly' }, { key: 'yearly', label: `Yearly · save ${yearlySavingPct}%` }]} />
      </Reveal>

      <Reveal i={2}>
        <View style={{ borderRadius: 32, overflow: 'hidden', padding: 24, gap: 18 }}>
          <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ paddingHorizontal: 12, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.22)', justifyContent: 'center' }}>
              <T v="label" color="#fff" style={{ fontSize: 10.5 }}>
                AuraFinance Pro
              </T>
            </View>
            {isPro ? <Pill tone="good" icon="check" label="Active" /> : null}
          </View>
          <View style={{ gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <T v="hero" color="#fff">
                ${price.toFixed(2)}
              </T>
              <T v="body" color="rgba(255,255,255,0.8)">
                / {billing === 'yearly' ? 'year' : 'month'}
              </T>
            </View>
            <T v="caption" color="rgba(255,255,255,0.8)">
              {billing === 'yearly' ? `About $${perMonth.toFixed(2)} a month, billed yearly` : 'Billed monthly. Cancel any time.'}
            </T>
          </View>
          <View style={{ gap: 12 }}>
            {PRO_FEATURES.map((f) => (
              <Feature key={f} text={f} color="#fff" />
            ))}
          </View>
          {isPro ? (
            <View style={{ height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
              <T v="bodyMed" color="#fff" style={{ fontFamily: 'Inter_600SemiBold' }}>
                Pro is active{until ? ` until ${until}` : ''}
              </T>
            </View>
          ) : (
            <Press onPress={() => void upgrade()} disabled={busy === 'checkout'} style={{ height: 56, borderRadius: 28, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: busy === 'checkout' ? 0.6 : 1 }}>
              <T v="bodyMed" color="#3F4BD0" style={{ fontFamily: 'Inter_600SemiBold', fontSize: 16 }}>
                {busy === 'checkout' ? 'Preparing checkout…' : 'Upgrade to Pro'}
              </T>
            </Press>
          )}
        </View>
      </Reveal>

      {dbError ? (
        <Reveal i={3}>
          <Card style={{ gap: 6 }}>
            <T v="bodyMed" color={c.expense}>
              Database problem
            </T>
            <T v="body" tone="soft">
              {dbError}
            </T>
          </Card>
        </Reveal>
      ) : null}

      {isPro ? (
        <Reveal i={3}>
          <PlanCard />
        </Reveal>
      ) : null}

      <Reveal i={3}>
        <BackupStatusCard />
      </Reveal>

      <Reveal i={3}>
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <T v="heading">Free</T>
              <T v="caption" tone="mute">
                $0, forever
              </T>
            </View>
            {isPro ? null : <Pill label="Current plan" />}
          </View>
          <View style={{ gap: 12 }}>
            {FREE_FEATURES.map((f) => (
              <Feature key={f} text={f} color={c.ink} dim />
            ))}
          </View>
        </Card>
      </Reveal>

      <Reveal i={4}>
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="shield" size={18} color={c.accent} />
            <T v="heading">How your data is kept</T>
          </View>
          <T v="body" tone="soft">
            Without Pro, your data lives only on this phone. With Pro, an end-to-end encrypted backup is stored in the cloud so you can restore it after reinstalling the app.
          </T>
          <T v="body" tone="soft">
            If a subscription ends, your backup stays until you have been inactive for {RETENTION_MONTHS} months, then it is permanently erased. Open the app at least once every {RETENTION_MONTHS} months, or stay on Pro, to keep it.
          </T>
        </Card>
      </Reveal>

      <Reveal i={5}>
        <View style={{ gap: 10, alignItems: 'center' }}>
          {user ? (
            <Button
              label="I already paid, restore my purchase"
              variant="ghost"
              small
              loading={busy === 'refresh'}
              onPress={async () => {
                const err = await restorePurchase();
                void notify(err ? { tone: 'danger', title: 'Could not restore', message: err } : { tone: 'success', icon: 'check-circle', title: 'Pro restored', message: 'Your plan is active.' });
              }}
            />
          ) : null}
          <T v="caption" tone="mute" align="center">
            Payments are processed by Stripe inside this screen. AuraFinance never sees or stores your card details.
          </T>
        </View>
      </Reveal>
      <CheckoutSheet session={session} onClose={() => setSession(null)} onComplete={(x) => void paid(x)} onError={(m) => { setSession(null); void notify({ tone: 'danger', title: 'Payment form problem', message: m }); }} />
    </Screen>
  );
}
