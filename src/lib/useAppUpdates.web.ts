import { useCallback, useEffect, useState } from 'react';

export type CheckResult = 'disabled' | 'latest' | 'ready' | 'error';

/**
 * Web update notice. Every deploy publishes /version.json; we remember the one we started with
 * and tell the user when it changes. "Restart" just reloads the page into the new build.
 */
let baseline: string | null = null;
let pendingFlag = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function fetchVersion(): Promise<string | null> {
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    return String(((await r.json()) as { build?: string }).build ?? '');
  } catch {
    return null;
  }
}

export function useAppUpdates() {
  const [, force] = useState(0);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<CheckResult | null>(null);

  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);

  const check = useCallback(async (): Promise<CheckResult> => {
    setBusy(true);
    try {
      const v = await fetchVersion();
      if (v == null) {
        setLastResult('error');
        return 'error';
      }
      if (baseline == null) baseline = v;
      if (v !== baseline) {
        pendingFlag = true;
        emit();
        setLastResult('ready');
        return 'ready';
      }
      setLastResult('latest');
      return 'latest';
    } finally {
      setBusy(false);
    }
  }, []);

  const restart = useCallback(async () => {
    try {
      const regs = await navigator.serviceWorker?.getRegistrations();
      await Promise.all((regs ?? []).map((r) => r.update()));
    } catch {
      // ignore
    }
    window.location.reload();
  }, []);

  return {
    enabled: true,
    pending: pendingFlag,
    available: pendingFlag,
    downloading: false,
    checking: busy,
    lastResult,
    lastCheck: null as Date | null,
    runtimeVersion: baseline,
    channel: 'web' as string | null,
    updateId: baseline,
    embedded: false,
    check,
    restart,
  };
}

export function useAutoUpdateCheck() {
  const { check } = useAppUpdates();
  useEffect(() => {
    void check();
    const onVis = () => document.visibilityState === 'visible' && void check();
    document.addEventListener('visibilitychange', onVis);
    const t = setInterval(() => void check(), 30 * 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      clearInterval(t);
    };
  }, [check]);
}
