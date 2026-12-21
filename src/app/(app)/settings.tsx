import React, { useState } from 'react';
import { View } from 'react-native';
import { Switch } from '../../ui/Switch';
import { confirm, notify } from '../../ui/Dialog';
import { useCloud } from '../../store/cloud';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card, Hairline } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { Button } from '../../ui/Button';
import { Segmented } from '../../ui/Segmented';
import { Press } from '../../ui/Press';
import { Reveal } from '../../ui/motion';
import { Row, SectionHeader } from '../../ui/bits';
import { Sheet } from '../../ui/Sheet';
import { PinPad } from '../../ui/PinPad';
import { ScreenHeader } from '../../components/common';
import { useData } from '../../store/data';
import { useAuth } from '../../store/auth';
import { useAppUpdates } from '../../lib/useAppUpdates';
import { CURRENCIES } from '../../lib/money';
import { biometricAvailable, biometricUnlock, clearAuth, setPin, verifyPin } from '../../lib/auth';
import { ensureNotifyPermission } from '../../lib/notify';
import type { ThemePref } from '../../store/types';

const LOCKS = [
  { v: 0, l: 'Immediately' },
  { v: 30, l: '30 sec' },
  { v: 120, l: '2 min' },
  { v: 600, l: '10 min' },
];

export default function Settings() {
  const { c } = useTheme();
  const profile = useData((s) => s.profile);
  const settings = useData((s) => s.settings);
  const update = useData((s) => s.updateSettings);
  const updateProfile = useData((s) => s.updateProfile);
  const u = useAppUpdates();
  const isPro = useCloud((x) => x.isPro);
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [pinStep, setPinStep] = useState<null | 'old' | 'new' | 'confirm'>(null);
  const [draft, setDraft] = useState('');
  const dirty = name.trim() !== profile.name || email.trim() !== profile.email;
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const toggleBio = async (on: boolean) => {
    if (on) {
      if (!(await biometricAvailable())) return void notify({ tone: 'info', icon: 'unlock', title: 'Not available', message: 'Set up Face ID or a fingerprint in your device settings first.' });
      if (!(await biometricUnlock('Enable biometric unlock'))) return;
    }
    update({ biometric: on });
  };

  const toggleAlerts = async (on: boolean) => {
    if (on && !(await ensureNotifyPermission())) void notify({ tone: 'warning', icon: 'bell-off', title: 'Notifications are off', message: 'Allow notifications for AuraFinance in system settings to get budget alerts.' });
    update({ budgetAlerts: on });
  };

  const danger = async (title: string, message: string, confirmLabel: string, run: () => void | Promise<void>, requireText?: string) => {
    if (await confirm({ tone: 'danger', icon: 'trash-2', title, message, confirmLabel, requireText })) await run();
  };

  return (
    <Screen>
      <Reveal i={0}>
        <ScreenHeader title="Settings" />
      </Reveal>

      <Reveal i={1}>
        <View style={{ gap: 10 }}>
          <SectionHeader title="Profile" />
          <Card style={{ gap: 16 }}>
            <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" />
            <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
            {dirty ? <Button label="Save profile" small onPress={() => updateProfile({ name: name.trim(), email: email.trim() })} /> : null}
          </Card>
        </View>
      </Reveal>

      <Reveal i={2}>
        <View style={{ gap: 10 }}>
          <SectionHeader title="Appearance" />
          <Card style={{ gap: 16 }}>
            <Segmented<ThemePref> value={settings.theme} onChange={(t) => update({ theme: t })} options={[{ key: 'system', label: 'System' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }]} />
            <View style={{ gap: 10 }}>
              <T v="label" tone="mute">Currency</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {CURRENCIES.map((cur) => {
                  const on = cur.code === settings.currency;
                  return (
                    <Press key={cur.code} onPress={() => update({ currency: cur.code })} style={{ paddingHorizontal: 13, height: 38, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? c.accent : c.surface2 }}>
                      <T v="bodyMed" color={on ? c.accentInk : c.ink} style={{ fontSize: 13.5 }}>{cur.code}</T>
                    </Press>
                  );
                })}
              </View>
            </View>
          </Card>
        </View>
      </Reveal>

      <Reveal i={3}>
        <View style={{ gap: 10 }}>
          <SectionHeader title="Security" />
          <Card padded={false}>
            <Row icon="key" title="Change PIN" onPress={() => setPinStep('old')} />
            <Hairline inset={66} />
            <Row icon="unlock" title="Biometric unlock" subtitle="Face ID or fingerprint" right={<Switch value={settings.biometric} onValueChange={(v) => void toggleBio(v)} />} />
            <Hairline inset={66} />
            <View style={{ padding: 16, gap: 10 }}>
              <T v="bodyMed">Auto-lock</T>
              <Segmented value={String(settings.autoLockSec)} onChange={(v) => update({ autoLockSec: Number(v) })} options={LOCKS.map((x) => ({ key: String(x.v), label: x.l }))} compact />
            </View>
            <Hairline inset={16} />
            <Row icon="eye-off" title="Hide balances" subtitle="Mask amounts on screen" right={<Switch value={settings.hideBalances} onValueChange={(v) => update({ hideBalances: v })} />} />
          </Card>
          <T v="caption" tone="mute" style={{ paddingHorizontal: 4 }}>
            Data is encrypted with AES-256 on this device. Card numbers and CVVs are never stored.
          </T>
        </View>
      </Reveal>

      <Reveal i={4}>
        <View style={{ gap: 10 }}>
          <SectionHeader title="Notifications" />
          <Card padded={false}>
            <Row icon="bell" title="Budget alerts" subtitle="At 80% and when a limit is passed" right={<Switch value={settings.budgetAlerts} onValueChange={(v) => void toggleAlerts(v)} />} />
            <Hairline inset={66} />
            <Row icon="clock" title="Daily reminder" subtitle="9 pm nudge to log spending" right={<Switch value={settings.dailyReminder} onValueChange={(v) => update({ dailyReminder: v })} />} />
          </Card>
        </View>
      </Reveal>

      <Reveal i={5}>
        <View style={{ gap: 10 }}>
          <SectionHeader title="Plan and updates" />
          <Card padded={false}>
            <Row icon="cloud" title="Cloud backup" subtitle={isPro ? 'Pro active' : 'Back up and restore with Pro'} onPress={() => router.navigate('/account' as never)} />
            <Hairline inset={66} />
            <Row icon="award" title="Pricing" subtitle="Free and Pro" onPress={() => router.navigate('/pricing' as never)} />
            <Hairline inset={66} />
            <Row icon="refresh-cw" title={u.pending ? 'Update ready to install' : 'Check for updates'} subtitle={`Version ${version}`} onPress={() => router.navigate('/updates')} />
          </Card>
        </View>
      </Reveal>

      <Reveal i={6}>
        <View style={{ gap: 10 }}>
          <SectionHeader title="Danger zone" />
          <Card padded={false} style={{ borderColor: c.expense + '55' }}>
            <Row icon="trash-2" danger title="Erase all transactions" subtitle="Keeps your settings and budgets" onPress={() => void danger('Erase all transactions?', 'Every income and expense on this device will be permanently deleted. A cloud backup, if you have one, is not changed.', 'Erase', () => useData.getState().eraseTransactions())} />
            <Hairline inset={66} />
            <Row icon="rotate-ccw" danger title="Reset budgets" subtitle="Clears limits and monthly history" onPress={() => void danger('Reset all budgets?', 'Monthly and category limits and saved history will be cleared.', 'Reset', () => useData.getState().resetBudgets())} />
            <Hairline inset={66} />
            <Row icon="alert-octagon" danger title="Erase everything" subtitle="Deletes all data, PIN and profile" onPress={() => void danger('Erase everything?', 'All data, your PIN and your profile will be removed from this device and you will be signed out. A cloud backup is kept until you delete it in Cloud backup.', 'Erase everything', async () => { await useData.getState().eraseAll(); await useCloud.getState().resetLocal(); await clearAuth(); useAuth.getState().reset(); }, 'ERASE')} />
          </Card>
        </View>
      </Reveal>

      <Sheet visible={pinStep !== null} onClose={() => { setPinStep(null); setDraft(''); }}>
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          {pinStep === 'old' ? (
            <PinPad title="Current PIN" onComplete={async (p) => { const r = await verifyPin(p); if (r.ok) { setPinStep('new'); return null; } return r.lockedMs > 0 ? 'Too many attempts. Try later.' : 'Incorrect PIN.'; }} />
          ) : null}
          {pinStep === 'new' ? <PinPad title="New PIN" subtitle="6 digits" onComplete={(p) => { setDraft(p); setPinStep('confirm'); return null; }} /> : null}
          {pinStep === 'confirm' ? (
            <PinPad title="Confirm new PIN" onComplete={async (p) => { if (p !== draft) return 'PINs do not match.'; await setPin(p); setPinStep(null); setDraft(''); void notify({ tone: 'success', title: 'PIN updated', message: 'Use your new PIN next time you unlock.' }); return null; }} />
          ) : null}
        </View>
      </Sheet>
    </Screen>
  );
}
