/** Web: best-effort. Browsers cannot schedule a daily reminder while the app is closed, so that setting is a no-op here. */
export async function ensureNotifyPermission(): Promise<boolean> {
  try {
    if (typeof Notification === 'undefined') return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    return (await Notification.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

export async function notifyNow(title: string, body: string): Promise<void> {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, icon: '/icon-192.png' });
    else new Notification(title, { body });
  } catch {
    // ignore
  }
}

export async function setDailyReminder(_on: boolean): Promise<void> {}

export function crossing(before: number, after: number, limit: number): 'near' | 'over' | null {
  if (limit <= 0) return null;
  if (before <= limit && after > limit) return 'over';
  if (before < limit * 0.8 && after >= limit * 0.8 && after <= limit) return 'near';
  return null;
}
