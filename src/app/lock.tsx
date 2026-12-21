import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { confirm } from '../ui/Dialog';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { PinPad } from '../ui/PinPad';
import { Logo } from '../ui/Logo';
import { T } from '../ui/Text';
import { Press } from '../ui/Press';
import { useAuth } from '../store/auth';
import { useData } from '../store/data';
import { biometricAvailable, biometricUnlock, clearAuth, lockoutRemainingMs, verifyPin } from '../lib/auth';

export default function Lock() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const name = useData((s) => s.profile.name);
  const bioEnabled = useData((s) => s.settings.biometric);
  const [bioOk, setBioOk] = useState(false);
  const [lockMs, setLockMs] = useState(0);

  const tryBio = useCallback(async () => {
    if (await biometricUnlock()) useAuth.getState().unlock();
  }, []);

  useEffect(() => {
    void lockoutRemainingMs().then(setLockMs);
    void biometricAvailable().then((ok) => {
      setBioOk(ok);
      if (ok && bioEnabled) void tryBio();
    });
  }, [bioEnabled, tryBio]);

  useEffect(() => {
    if (lockMs <= 0) return;
    const t = setInterval(() => setLockMs((m) => Math.max(0, m - 1000)), 1000);
    return () => clearInterval(t);
  }, [lockMs > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const onComplete = useCallback(async (pin: string) => {
    const r = await verifyPin(pin);
    if (r.ok) {
      useAuth.getState().unlock();
      return null;
    }
    if (r.lockedMs > 0) {
      setLockMs(r.lockedMs);
      return 'Too many attempts. Please wait.';
    }
    return `Incorrect PIN. ${r.triesLeft} ${r.triesLeft === 1 ? 'try' : 'tries'} left before a timeout.`;
  }, []);

  const forgot = async () => {
    const ok = await confirm({
      tone: 'danger',
      icon: 'refresh-ccw',
      title: 'Reset AuraFinance?',
      message: 'Your data is encrypted on this device and cannot be recovered without your PIN. Resetting erases everything on this device and starts fresh.',
      confirmLabel: 'Erase and reset',
      requireText: 'RESET',
    });
    if (!ok) return;
    await useData.getState().eraseAll();
    await clearAuth();
    useAuth.getState().reset();
  };

  const secs = Math.ceil(lockMs / 1000);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 20, alignItems: 'center', justifyContent: 'space-between' }}>
      <Animated.View entering={FadeIn.duration(500)} style={{ alignItems: 'center', gap: 14 }}>
        <Logo size={54} />
        <T v="label" tone="mute">
          AuraFinance
        </T>
      </Animated.View>
      <Animated.View entering={FadeIn.delay(120).duration(500)}>
        <PinPad
          title={name ? `Welcome back, ${name.split(' ')[0]}` : 'Welcome back'}
          subtitle="Enter your PIN to unlock"
          onComplete={onComplete}
          onBiometric={bioOk && bioEnabled ? () => void tryBio() : undefined}
          disabled={lockMs > 0}
          caption={lockMs > 0 ? `Try again in ${secs}s` : null}
        />
      </Animated.View>
      <Press onPress={() => void forgot()} hitSlop={12}>
        <T v="caption" tone="mute">
          Forgot PIN?
        </T>
      </Press>
    </View>
  );
}
