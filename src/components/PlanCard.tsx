import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Hairline } from '../ui/Card';
import { T } from '../ui/Text';
import { Icon } from '../ui/Icon';
import { Button } from '../ui/Button';
import { Pill } from '../ui/bits';
import { confirm, notify } from '../ui/Dialog';
import { useCloud } from '../store/cloud';
import { PRICES, RETENTION_MONTHS, type Billing } from '../lib/plans';

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const money = (n: number, cur: string) => `${cur === 'USD' ? '$' : `${cur} `}${n.toFixed(2)}`;
const brand = (b: string) => b.charAt(0).toUpperCase() + b.slice(1);

/** Shown after Pro is active: plan, renewal, payment method, cancel / resume, switch plan, invoices. */
export function PlanCard() {
  const { c } = useTheme();
  const { sub, invoices, subLoaded, busy, loadSub, subAction, proUntil } = useCloud();
  useEffect(() => {
    void loadSub();
  }, [loadSub]);

  const working = busy === 'sub';
  const endsOn = sub?.currentPeriodEnd ?? proUntil;
  const ending = !!sub?.cancelAtPeriodEnd;
  const current: Billing | null = sub?.interval === 'year' ? 'yearly' : sub?.interval === 'month' ? 'monthly' : null;
  const other: Billing | null = current === 'yearly' ? 'monthly' : current === 'monthly' ? 'yearly' : null;

  const run = async (action: 'cancel' | 'resume' | 'change', plan?: Billing) => {
    const err = await subAction(action, plan);
    if (err) return void notify({ tone: 'danger', title: 'Could not update your plan', message: err });
    if (action === 'cancel') void notify({ tone: 'success', icon: 'check-circle', title: 'Plan will end', message: `You keep Pro until ${date(endsOn)}. Nothing more will be charged.` });
    if (action === 'resume') void notify({ tone: 'success', icon: 'check-circle', title: 'Plan resumed', message: 'Your plan will renew as normal.' });
    if (action === 'change') void notify({ tone: 'success', icon: 'check-circle', title: 'Plan changed', message: `You are now on the ${plan} plan. Stripe adjusts the price for the time already paid.` });
  };

  const cancel = async () => {
    const ok = await confirm({
      tone: 'warning',
      icon: 'alert-circle',
      title: 'Cancel your plan?',
      message: `You keep Pro until ${date(endsOn)}. After that, cloud backup stops. Your existing backup stays for ${RETENTION_MONTHS} months of inactivity, then it is erased.`,
      confirmLabel: 'Cancel plan',
      cancelLabel: 'Keep Pro',
    });
    if (ok) await run('cancel');
  };

  const switchPlan = async () => {
    if (!other) return;
    const ok = await confirm({
      tone: 'info',
      icon: 'repeat',
      title: `Switch to ${other}?`,
      message: `${money(PRICES[other], 'USD')} per ${other === 'yearly' ? 'year' : 'month'}. Stripe adjusts the price for the time you have already paid.`,
      confirmLabel: 'Switch',
      cancelLabel: 'Not now',
    });
    if (ok) await run('change', other);
  };

  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="heading">Your plan</T>
        {ending ? <Pill tone="bad" icon="clock" label={`Ends ${date(endsOn)}`} /> : sub?.status === 'past_due' ? <Pill tone="bad" icon="alert-circle" label="Payment failed" /> : <Pill tone="good" icon="check" label="Active" />}
      </View>

      {!subLoaded && !sub ? (
        <T v="body" tone="mute">
          Loading your plan…
        </T>
      ) : (
        <View style={{ gap: 12 }}>
          <Line icon="award" label="Plan" value={sub ? `Pro ${current ?? ''}${sub.amount != null ? ` · ${money(sub.amount, sub.currency)}/${sub.interval === 'year' ? 'yr' : 'mo'}` : ''}` : 'Pro'} />
          <Line icon="calendar" label={ending ? 'Pro until' : 'Renews on'} value={date(endsOn)} />
          {sub?.card ? <Line icon="credit-card" label="Payment method" value={`${brand(sub.card.brand)} ending ${sub.card.last4}`} /> : null}
        </View>
      )}

      {sub?.status === 'past_due' ? (
        <T v="caption" color={c.expense}>
          The last payment did not go through. Stripe will retry. Pro stays on while it does.
        </T>
      ) : null}

      <View style={{ gap: 10 }}>
        {ending ? (
          <Button label="Resume plan" loading={working} onPress={() => void run('resume')} />
        ) : (
          <>
            {other ? <Button label={`Switch to ${other} · ${money(PRICES[other], 'USD')}`} variant="ghost" loading={working} onPress={() => void switchPlan()} /> : null}
            <Button label="Cancel plan" variant="ghost" loading={working} onPress={() => void cancel()} />
          </>
        )}
      </View>

      {invoices.length ? (
        <View style={{ gap: 4 }}>
          <Hairline />
          <T v="label" tone="mute" style={{ marginTop: 10, marginBottom: 6 }}>
            PAYMENT HISTORY
          </T>
          {invoices.slice(0, 5).map((i) => (
            <View key={i.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
              <T v="body" tone="soft">
                {date(i.date)}
              </T>
              <T v="body">
                {money(i.amount, i.currency)} <T v="caption" tone="mute">{i.status === 'paid' ? 'Paid' : i.status ?? ''}</T>
              </T>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function Line({ icon, label, value }: { icon: React.ComponentProps<typeof Icon>['name']; label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Icon name={icon} size={18} />
      <T v="body" tone="mute" style={{ flex: 1 }}>
        {label}
      </T>
      <T v="bodyMed">{value}</T>
    </View>
  );
}
