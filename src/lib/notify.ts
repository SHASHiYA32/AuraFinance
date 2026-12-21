import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
} catch {
  // Notifications are best-effort.
}

const DAILY_ID = 'aura-daily-reminder';

export async function ensureNotifyPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'AuraFinance',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    const req = await Notifications.requestPermissionsAsync();
    return req.granted;
  } catch {
    return false;
  }
}

export async function notifyNow(title: string, body: string): Promise<void> {
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (!cur.granted) return;
    await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
  } catch {
    // ignore
  }
}

export async function setDailyReminder(on: boolean): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(DAILY_ID).catch(() => undefined);
    if (!on) return;
    if (!(await ensureNotifyPermission())) return;
    await Notifications.scheduleNotificationAsync({
      identifier: DAILY_ID,
      content: { title: 'Log today’s spending', body: 'A quick check keeps your budget honest.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 21, minute: 0 },
    });
  } catch {
    // ignore
  }
}

/** Fires when a new expense pushes spending across 80% or 100% of a limit. */
export function crossing(before: number, after: number, limit: number): 'near' | 'over' | null {
  if (limit <= 0) return null;
  if (before <= limit && after > limit) return 'over';
  if (before < limit * 0.8 && after >= limit * 0.8 && after <= limit) return 'near';
  return null;
}
