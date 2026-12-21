import { router } from 'expo-router';
import { confirm } from '../ui/Dialog';
import { useCloud } from '../store/cloud';

/** Returns true if the user is Pro. Otherwise shows an upgrade drawer and returns false. */
export async function requirePro(feature: string): Promise<boolean> {
  if (useCloud.getState().isPro) return true;
  const go = await confirm({
    tone: 'info',
    icon: 'award',
    title: 'This is a Pro feature',
    message: `${feature} is included with AuraFinance Pro.`,
    confirmLabel: 'See plans',
    cancelLabel: 'Not now',
  });
  if (go) router.navigate('/pricing' as never);
  return false;
}
