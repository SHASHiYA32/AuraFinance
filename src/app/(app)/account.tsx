import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card, Hairline } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { Button } from '../../ui/Button';
import { Segmented } from '../../ui/Segmented';
import { Switch } from '../../ui/Switch';
import { Sheet } from '../../ui/Sheet';
import { Icon } from '../../ui/Icon';
import { Reveal } from '../../ui/motion';
import { Pill, Row } from '../../ui/bits';
import { confirm, notify } from '../../ui/Dialog';
import { ScreenHeader } from '../../components/common';
import { useCloud } from '../../store/cloud';
import { useData } from '../../store/data';
import { RETENTION_MONTHS } from '../../lib/plans';

type Mode = 'signin' | 'signup';
type Pass = null | 'setup' | 'restore';

const when = (t: string | number | null) => (t ? new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');

export default function Account() {
  const { c } = useTheme();
  const cloud = useCloud();
  const { configured, user, isPro, proUntil, hasKey, remoteUpdatedAt, lastBackupAt, autoBackup, busy } = cloud;

  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [pass, setPass] = useState<Pass>(null);
  const [phrase, setPhrase] = useState('');
  const [phrase2, setPhrase2] = useState('');
  const [phraseErr, setPhraseErr] = useState<string | null>(null);

  const submitAuth = async () => {
    setAuthErr(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setAuthErr('Enter a valid email address.');
    if (password.length < 8) return setAuthErr('Use a password with at least 8 characters.');
    if (mode === 'signin') {
      const err = await cloud.signIn(email, password);
      if (err) setAuthErr(err);
      else setPassword('');
    } else {
      const r = await cloud.signUp(email, password);
      if (r.error) setAuthErr(r.error);
      else if (r.needsConfirm) {
        setMode('signin');
        void notify({ tone: 'success', icon: 'mail', title: 'Check your email', message: 'We sent a confirmation link. Open it, then come back and sign in.' });
      } else setPassword('');
    }
  };

  const openPass = (m: Pass) => {
    setPhrase('');
    setPhrase2('');
    setPhraseErr(null);
    setPass(m);
  };

  const submitPass = async () => {
    setPhraseErr(null);
    if (phrase.length < 8) return setPhraseErr('Use at least 8 characters.');
    if (pass === 'setup') {
      if (phrase !== phrase2) return setPhraseErr('The passphrases do not match.');
      const err = await cloud.setupBackup(phrase);
      if (err) return setPhraseErr(err);
      setPass(null);
      void notify({ tone: 'success', icon: 'cloud', title: 'Backup is on', message: 'Your data is encrypted and saved. Changes are backed up automatically.' });
    } else {
      const err = await cloud.restore(phrase);
      if (err) return setPhraseErr(err);
      setPass(null);
      void notify({ tone: 'success', icon: 'download-cloud', title: 'Restored', message: `${useData.getState().transactions.length} transactions are back on this phone.` });
    }
  };

  const askRestore = async () => {
    const ok = await confirm({ tone: 'warning', icon: 'download-cloud', title: 'Restore from cloud?', message: 'This replaces the data on this phone with your cloud backup.', confirmLabel: 'Continue' });
    if (ok) openPass('restore');
  };

  const backupNow = async () => {
    const err = await cloud.backupNow();
    void notify(err ? { tone: 'danger', title: 'Backup failed', message: err } : { tone: 'success', icon: 'cloud', title: 'Backed up', message: 'Your latest data is safe in the cloud.' });
  };

  const removeBackup = async () => {
    const ok = await confirm({ tone: 'danger', icon: 'trash-2', title: 'Delete cloud backup?', message: 'Your cloud copy is permanently deleted. Data on this phone is not affected.', confirmLabel: 'Delete', requireText: 'DELETE' });
    if (!ok) return;
    const err = await cloud.deleteBackup();
    if (err) void notify({ tone: 'danger', title: 'Could not delete', message: err });
  };

  const removeAccount = async () => {
    const ok = await confirm({ tone: 'danger', icon: 'user-x', title: 'Delete your account?', message: 'Your account, cloud backup and Pro link are permanently deleted. Data on this phone is not affected. An active subscription must be cancelled with the payment provider.', confirmLabel: 'Delete account', requireText: 'DELETE' });
    if (!ok) return;
    const err = await cloud.deleteAccount();
    if (err) void notify({ tone: 'danger', title: 'Could not delete', message: err });
  };

  const signOut = async () => {
    if (await confirm({ tone: 'warning', icon: 'log-out', title: 'Sign out?', message: 'Backups stop on this phone until you sign in again. Your cloud backup is kept.', confirmLabel: 'Sign out' })) await cloud.signOut();
  };

  return (
    <Screen>
      <Reveal i={0}>
        <ScreenHeader title="Cloud backup" subtitle="Keep your data safe and bring it to a new phone." back />
      </Reveal>

      {!configured ? (
        <Reveal i={1}>
          <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="cloud-off" size={26} color={c.inkSoft} />
            </View>
            <T v="heading">Cloud is not set up</T>
            <T v="body" tone="soft" align="center">
              This build has no Supabase keys yet. Add them to the app settings and rebuild, then sign in here.
            </T>
          </Card>
        </Reveal>
      ) : !user ? (
        <Reveal i={1}>
          <Card style={{ gap: 16 }}>
            <Segmented<Mode> value={mode} onChange={(m) => { setMode(m); setAuthErr(null); }} options={[{ key: 'signin', label: 'Sign in' }, { key: 'signup', label: 'Create account' }]} />
            <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="you@example.com" />
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} placeholder="At least 8 characters" error={authErr ?? undefined} />
            <Button label={mode === 'signin' ? 'Sign in' : 'Create account'} loading={busy === 'auth'} onPress={() => void submitAuth()} />
            <T v="caption" tone="mute" align="center">
              Your finance data stays on this phone unless you turn on Pro backup.
            </T>
          </Card>
        </Reveal>
      ) : (
        <>
          <Reveal i={1}>
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="user" size={20} color={c.accent} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <T v="bodyMed" numberOfLines={1}>
                    {user.email}
                  </T>
                  {isPro ? <Pill tone="good" icon="award" label={proUntil ? `Pro until ${new Date(proUntil).toLocaleDateString()}` : 'Pro'} /> : <Pill label="Free plan" />}
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {isPro ? null : <Button label="See plans" small style={{ flex: 1 }} onPress={() => router.navigate('/pricing' as never)} />}
                <Button label="Sign out" small variant="soft" style={{ flex: 1 }} onPress={() => void signOut()} />
              </View>
            </Card>
          </Reveal>

          <Reveal i={2}>
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon name="cloud" size={18} color={c.accent} />
                <T v="heading">Encrypted backup</T>
              </View>

              {hasKey ? (
                <>
                  <T v="body" tone="soft">
                    Last backup: {when(lastBackupAt ?? remoteUpdatedAt)}
                  </T>
                  <Row title="Back up automatically" subtitle="A few seconds after you make changes" right={<Switch value={autoBackup} onValueChange={cloud.setAutoBackup} disabled={!isPro} />} />
                  <Button label="Back up now" icon="upload-cloud" loading={busy === 'backup'} disabled={!isPro} onPress={() => void backupNow()} />
                  <Button label="Restore from cloud" icon="download-cloud" variant="soft" onPress={() => void askRestore()} />
                  {!isPro ? (
                    <T v="caption" tone="mute">
                      Your Pro plan has ended, so new backups are paused. Renew to keep this backup up to date.
                    </T>
                  ) : null}
                </>
              ) : remoteUpdatedAt ? (
                <>
                  <T v="body" tone="soft">
                    A backup from {when(remoteUpdatedAt)} was found. Enter your backup passphrase to restore it on this phone.
                  </T>
                  <Button label="Restore my data" icon="download-cloud" onPress={() => openPass('restore')} />
                  {!isPro ? (
                    <T v="caption" tone="mute">
                      Renew Pro to keep this backup updated.
                    </T>
                  ) : null}
                </>
              ) : isPro ? (
                <>
                  <T v="body" tone="soft">
                    Choose a backup passphrase. Your data is encrypted on this phone before it is uploaded, so only you can read it.
                  </T>
                  <Button label="Set up backup" icon="shield" onPress={() => openPass('setup')} />
                </>
              ) : (
                <>
                  <T v="body" tone="soft">
                    Encrypted cloud backup and restore after reinstalling is part of Pro.
                  </T>
                  <Button label="See plans" icon="award" onPress={() => router.navigate('/pricing' as never)} />
                </>
              )}
            </Card>
          </Reveal>

          <Reveal i={3}>
            <Card style={{ gap: 8 }}>
              <T v="bodyMed">Data retention</T>
              <T v="caption" tone="soft">
                Cloud data is erased after {RETENTION_MONTHS} months of inactivity unless Pro is active. Opening AuraFinance counts as activity.
              </T>
            </Card>
          </Reveal>

          <Reveal i={4}>
            <Card padded={false} style={{ borderColor: c.expense + '55' }}>
              {remoteUpdatedAt ? (
                <>
                  <Row icon="cloud-off" danger title="Delete cloud backup" subtitle="Removes your encrypted copy" onPress={() => void removeBackup()} />
                  <Hairline inset={66} />
                </>
              ) : null}
              <Row icon="user-x" danger title="Delete account" subtitle="Removes account and cloud data" onPress={() => void removeAccount()} />
            </Card>
          </Reveal>
        </>
      )}

      <Sheet visible={pass !== null} onClose={() => (busy === 'backup' || busy === 'restore' ? undefined : setPass(null))} title={pass === 'restore' ? 'Enter backup passphrase' : 'Create a backup passphrase'}>
        <T v="body" tone="soft">
          {pass === 'restore' ? 'Use the passphrase you chose when you set up backup.' : 'It encrypts your data before upload. It cannot be recovered, so keep it somewhere safe.'}
        </T>
        <Field value={phrase} onChangeText={setPhrase} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Passphrase" />
        {pass === 'setup' ? <Field value={phrase2} onChangeText={setPhrase2} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Repeat passphrase" /> : null}
        {phraseErr ? (
          <T v="caption" tone="expense">
            {phraseErr}
          </T>
        ) : null}
        <Button label={pass === 'restore' ? 'Restore' : 'Encrypt and back up'} loading={busy === 'backup' || busy === 'restore'} onPress={() => void submitPass()} />
        {busy === 'backup' || busy === 'restore' ? (
          <T v="caption" tone="mute" align="center">
            Securing your data, this takes a few seconds…
          </T>
        ) : null}
      </Sheet>
    </Screen>
  );
}
