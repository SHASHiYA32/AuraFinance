import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';
import { notifyNow } from './notify';

export type CheckResult = 'disabled' | 'latest' | 'ready' | 'error';

let lastAuto = 0;

/**
 * Over-the-air update flow (EAS Update):
 * check on launch and whenever the app returns to the foreground, download silently,
 * then tell the user a new version is ready and let them restart when it suits them.
 */
export function useAppUpdates() {
  const u = Updates.useUpdates();
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<CheckResult | null>(null);

  const check = useCallback(async (): Promise<CheckResult> => {
    if (!Updates.isEnabled) {
      setLastResult('disabled');
      return 'disabled';
    }
    setBusy(true);
    try {
      const r = await Updates.checkForUpdateAsync();
      if (r.isAvailable) {
        await Updates.fetchUpdateAsync();
        setLastResult('ready');
        return 'ready';
      }
      setLastResult('latest');
      return 'latest';
    } catch {
      setLastResult('error');
      return 'error';
    } finally {
      setBusy(false);
      lastAuto = Date.now();
    }
  }, []);

  const restart = useCallback(async () => {
    try {
      await Updates.reloadAsync();
    } catch {
      // ignore
    }
  }, []);

  return {
    enabled: Updates.isEnabled,
    pending: u.isUpdatePending,
    available: u.isUpdateAvailable,
    downloading: u.isDownloading || busy,
    checking: u.isChecking || busy,
    lastResult,
    lastCheck: u.lastCheckForUpdateTimeSinceRestart ?? null,
    runtimeVersion: Updates.runtimeVersion ?? null,
    channel: Updates.channel ?? null,
    updateId: Updates.updateId ?? null,
    embedded: Updates.isEmbeddedLaunch,
    check,
    restart,
  };
}

/** Mounted once in the shell: automatic checks + a local notification if an update lands while backgrounded. */
export function useAutoUpdateCheck() {
  const { enabled, pending, check } = useAppUpdates();
  const [notified, setNotified] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    void check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - lastAuto > 20 * 60_000) void check();
    });
    return () => sub.remove();
  }, [enabled, check]);

  useEffect(() => {
    if (pending && !notified && AppState.currentState !== 'active') {
      setNotified(true);
      void notifyNow('AuraFinance update ready', 'Open the app to restart into the new version.');
    }
  }, [pending, notified]);
}
