import React from 'react';
import { View } from 'react-native';
import Constants from 'expo-constants';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card, Hairline } from '../../ui/Card';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { Reveal } from '../../ui/motion';
import { Pill } from '../../ui/bits';
import { ScreenHeader } from '../../components/common';
import { useAppUpdates } from '../../lib/useAppUpdates';

export default function Updates() {
  const { c } = useTheme();
  const u = useAppUpdates();
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const status = u.pending
    ? { icon: 'arrow-up-circle' as const, title: 'Update ready', body: 'The latest version has been downloaded. Restart to apply it.', tone: 'good' as const }
    : u.downloading
      ? { icon: 'download-cloud' as const, title: 'Downloading…', body: 'Fetching the latest version in the background.', tone: 'neutral' as const }
      : !u.enabled
        ? { icon: 'info' as const, title: 'Updates unavailable', body: 'Over-the-air updates are active in release builds. This development build runs your local code.', tone: 'neutral' as const }
        : u.lastResult === 'error'
          ? { icon: 'wifi-off' as const, title: 'Could not check', body: 'Check your connection and try again.', tone: 'bad' as const }
          : { icon: 'check-circle' as const, title: 'You are up to date', body: 'AuraFinance is running the latest version.', tone: 'good' as const };

  return (
    <Screen>
      <Reveal i={0}>
        <ScreenHeader title="App updates" back />
      </Reveal>
      <Reveal i={1}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
          <View style={{ width: 72, height: 72, borderRadius: 999, backgroundColor: status.tone === 'bad' ? c.expenseSoft : c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={status.icon} size={32} color={status.tone === 'bad' ? c.expense : c.accent} />
          </View>
          <T v="title">{status.title}</T>
          <T v="body" tone="soft" align="center">{status.body}</T>
          <View style={{ alignSelf: 'stretch', marginTop: 8 }}>
            {u.pending ? (
              <Button label="Restart and update" icon="rotate-cw" onPress={() => void u.restart()} />
            ) : (
              <Button label="Check for updates" variant="soft" icon="refresh-cw" loading={u.checking} disabled={!u.enabled} onPress={() => void u.check()} />
            )}
          </View>
        </Card>
      </Reveal>
      <Reveal i={2}>
        <Card padded={false}>
          {[
            ['App version', version],
            ['Runtime', u.runtimeVersion ?? '—'],
            ['Channel', u.channel ?? '—'],
            ['Update ID', u.updateId ? u.updateId.slice(0, 8) : 'Embedded'],
          ].map(([k, v], i) => (
            <View key={k}>
              {i > 0 ? <Hairline inset={16} /> : null}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 16 }}>
                <T v="body" tone="soft">{k}</T>
                <T v="bodyMed">{v}</T>
              </View>
            </View>
          ))}
        </Card>
      </Reveal>
      <Pill label="Checked automatically on launch" icon="clock" />
    </Screen>
  );
}
