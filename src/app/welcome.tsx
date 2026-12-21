import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { Logo } from '../ui/Logo';
import { T } from '../ui/Text';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Press } from '../ui/Press';
import { Icon } from '../ui/Icon';
import { PinPad } from '../ui/PinPad';
import { useData } from '../store/data';
import { useAuth } from '../store/auth';
import { CURRENCIES } from '../lib/money';
import { biometricAvailable, biometricUnlock, setPin } from '../lib/auth';
import type { IconName } from '../store/types';

type Step = 'intro' | 'profile' | 'pin' | 'confirm' | 'bio';

const POINTS: { icon: IconName; title: string; body: string }[] = [
  { icon: 'lock', title: 'Private by design', body: 'Everything stays on this phone, encrypted.' },
  { icon: 'credit-card', title: 'No card numbers, ever', body: 'We track payments, not cards. Numbers and CVVs are stripped.' },
  { icon: 'pie-chart', title: 'Clear monthly picture', body: 'Budgets, overspending and savings at a glance.' },
];

export default function Welcome() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('intro');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [first, setFirst] = useState('');

  const finish = async (biometric: boolean) => {
    const d = useData.getState();
    d.updateProfile({ name: name.trim(), email: email.trim(), createdAt: Date.now() });
    d.updateSettings({ currency, biometric });
    await setPin(first);
    useAuth.getState().finishSetup();
  };

  const wrap = (key: string, children: React.ReactNode) => (
    <Animated.View key={key} entering={FadeInRight.duration(380)} exiting={FadeOutLeft.duration(200)} style={{ flex: 1 }}>
      {children}
    </Animated.View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20, paddingHorizontal: 24 }}>
      {step === 'intro' &&
        wrap(
          'intro',
          <View style={{ flex: 1, justifyContent: 'space-between' }}>
            <View style={{ gap: 28, paddingTop: 24 }}>
              <Animated.View entering={FadeInDown.duration(500)}>
                <Logo size={56} />
              </Animated.View>
              <Animated.View entering={FadeInDown.delay(80).duration(500)} style={{ gap: 12 }}>
                <T v="hero">Your money, quietly in order.</T>
                <T v="body" tone="soft">
                  Track spending, plan a budget and see exactly where the month went.
                </T>
              </Animated.View>
              <View style={{ gap: 18, marginTop: 8 }}>
                {POINTS.map((p, i) => (
                  <Animated.View key={p.title} entering={FadeInDown.delay(220 + i * 90).duration(500)} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                    <View style={{ width: 42, height: 42, borderRadius: 999, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={p.icon} size={19} color={c.accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T v="bodyMed">{p.title}</T>
                      <T v="caption" tone="soft">
                        {p.body}
                      </T>
                    </View>
                  </Animated.View>
                ))}
              </View>
            </View>
            <Button label="Get started" onPress={() => setStep('profile')} />
          </View>,
        )}

      {step === 'profile' &&
        wrap(
          'profile',
          <View style={{ flex: 1, justifyContent: 'space-between' }}>
            <ScrollView contentContainerStyle={{ gap: 22, paddingTop: 12 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={{ gap: 8 }}>
                <T v="display">About you</T>
                <T v="body" tone="soft">
                  Used only on this device to personalise the app.
                </T>
              </View>
              <Field label="Name" value={name} onChangeText={setName} placeholder="Your name" autoCapitalize="words" autoComplete="name" />
              <Field label="Email (optional)" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
              <View style={{ gap: 10 }}>
                <T v="label" tone="mute">
                  Currency
                </T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {CURRENCIES.map((cur) => {
                    const on = cur.code === currency;
                    return (
                      <Press key={cur.code} onPress={() => setCurrency(cur.code)} style={{ paddingHorizontal: 14, height: 40, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? c.accent : c.surface2 }}>
                        <T v="bodyMed" color={on ? c.accentInk : c.ink} style={{ fontSize: 14 }}>
                          {cur.code}
                        </T>
                      </Press>
                    );
                  })}
                </View>
              </View>
            </ScrollView>
            <Button label="Continue" disabled={name.trim().length < 1} onPress={() => setStep('pin')} />
          </View>,
        )}

      {step === 'pin' &&
        wrap(
          'pin',
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <PinPad
              title="Create a PIN"
              subtitle="6 digits to protect your data"
              caption="Avoid birthdays and repeated digits"
              onComplete={(p) => {
                setFirst(p);
                setStep('confirm');
                return null;
              }}
            />
          </View>,
        )}

      {step === 'confirm' &&
        wrap(
          'confirm',
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <PinPad
              title="Confirm your PIN"
              subtitle="Enter it once more"
              onComplete={async (p) => {
                if (p !== first) return 'PINs do not match. Try again.';
                if (await biometricAvailable()) setStep('bio');
                else await finish(false);
                return null;
              }}
            />
          </View>,
        )}

      {step === 'bio' &&
        wrap(
          'bio',
          <View style={{ flex: 1, justifyContent: 'space-between' }}>
            <View style={{ gap: 20, paddingTop: 40, alignItems: 'center' }}>
              <View style={{ width: 88, height: 88, borderRadius: 999, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="unlock" size={38} color={c.accent} />
              </View>
              <T v="display" align="center">
                Unlock with biometrics?
              </T>
              <T v="body" tone="soft" align="center">
                Use Face ID or your fingerprint for quicker access. Your PIN always works as a fallback.
              </T>
            </View>
            <View style={{ gap: 10 }}>
              <Button
                label="Enable biometrics"
                onPress={async () => {
                  const ok = await biometricUnlock('Enable biometric unlock');
                  await finish(ok);
                }}
              />
              <Button label="Not now" variant="ghost" onPress={() => void finish(false)} />
            </View>
          </View>,
        )}
    </View>
  );
}
