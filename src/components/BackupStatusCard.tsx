import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Card } from '../ui/Card';
import { T } from '../ui/Text';
import { Icon } from '../ui/Icon';
import { Button } from '../ui/Button';
import { Pill } from '../ui/bits';
import { notify } from '../ui/Dialog';
import { useCloud } from '../store/cloud';
import { RETENTION_MONTHS } from '../lib/plans';

const when = (t: string | number | null) => (t ? new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Never');

/** At-a-glance state of the cloud backup: account, passphrase, last backup, cloud copy, auto backup, retention. */
export function BackupStatusCard() {
  const { configured, user, isPro, hasKey, remoteUpdatedAt, lastBackupAt, autoBackup, busy, backupNow } = useCloud();

  let state: { label: string; tone: 'good' | 'bad' | 'neutral' };
  if (!configured) state = { label: 'Not set up', tone: 'neutral' };
  else if (!user) state = { label: 'Signed out', tone: 'neutral' };
  else if (!isPro) state = { label: 'Needs Pro', tone: 'neutral' };
  else if (!hasKey) state = { label: remoteUpdatedAt ? 'Restore available' : 'Passphrase needed', tone: 'bad' };
  else state = { label: 'Protected', tone: 'good' };

  const run = async () => {
    const err = await backupNow();
    void notify(err ? { tone: 'danger', title: 'Backup failed', message: err } : { tone: 'success', icon: 'check-circle', title: 'Backed up', message: 'Your encrypted backup is up to date.' });
  };

  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="cloud" size={18} />
          <T v="heading">Cloud backup</T>
        </View>
        <Pill label={state.label} tone={state.tone} />
      </View>

      <View style={{ gap: 12 }}>
        <Item label="Account" value={user ? user.email : 'Not signed in'} />
        <Item label="Last backup from this phone" value={when(lastBackupAt)} />
        <Item label="Copy in the cloud" value={remoteUpdatedAt ? when(remoteUpdatedAt) : 'None'} />
        <Item label="Automatic backup" value={isPro && hasKey ? (autoBackup ? 'On' : 'Off') : '—'} />
        <Item label="Encryption" value="End to end, only you hold the key" />
        <Item label="Kept for" value={isPro ? 'As long as you stay on Pro' : `${RETENTION_MONTHS} months of inactivity`} />
      </View>

      {user && isPro && hasKey ? <Button label="Back up now" variant="ghost" loading={busy === 'backup'} onPress={() => void run()} /> : null}
      {user && isPro && !hasKey ? <Button label={remoteUpdatedAt ? 'Restore your backup' : 'Set up backup'} onPress={() => router.navigate('/account' as never)} /> : null}
      {!user ? <Button label="Sign in" onPress={() => router.navigate('/account' as never)} /> : null}
    </Card>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <T v="body" tone="mute" style={{ flexShrink: 0 }}>
        {label}
      </T>
      <T v="bodyMed" style={{ flex: 1, textAlign: 'right' }} numberOfLines={1}>
        {value}
      </T>
    </View>
  );
}
