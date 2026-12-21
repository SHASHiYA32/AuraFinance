import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { Press } from './Press';
import { T } from './Text';
import { Icon } from './Icon';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'] as const;

export const PIN_LENGTH = 6;

function Dot({ filled }: { filled: boolean }) {
  const { c } = useTheme();
  const s = useSharedValue(filled ? 1 : 0);
  React.useEffect(() => {
    s.value = withSpring(filled ? 1 : 0, { damping: 12, stiffness: 320 });
  }, [filled, s]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 0.85 + s.value * 0.35 }], opacity: 0.35 + s.value * 0.65 }));
  return <Animated.View style={[{ width: 14, height: 14, borderRadius: 7, backgroundColor: filled ? c.accent : c.inkMute }, a]} />;
}

export function PinPad({
  title,
  subtitle,
  onComplete,
  onBiometric,
  disabled,
  caption,
}: {
  title: string;
  subtitle?: string;
  /** Return an error message to shake and clear, or null on success. */
  onComplete: (pin: string) => Promise<string | null> | string | null;
  onBiometric?: () => void;
  disabled?: boolean;
  caption?: string | null;
}) {
  const { c } = useTheme();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shake = useSharedValue(0);
  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const submit = useCallback(
    async (value: string) => {
      setBusy(true);
      const err = await onComplete(value);
      setBusy(false);
      if (err) {
        setError(err);
        shake.value = withSequence(
          withTiming(-12, { duration: 50 }),
          withTiming(12, { duration: 90 }),
          withTiming(-8, { duration: 80 }),
          withTiming(0, { duration: 60 }),
        );
        setPin('');
      }
    },
    [onComplete, shake],
  );

  const press = (k: (typeof KEYS)[number]) => {
    if (disabled || busy) return;
    if (k === 'bio') return onBiometric?.();
    if (k === 'del') {
      setError(null);
      return setPin((p) => p.slice(0, -1));
    }
    setError(null);
    setPin((p) => {
      if (p.length >= PIN_LENGTH) return p;
      const next = p + k;
      if (next.length === PIN_LENGTH) setTimeout(() => void submit(next), 120);
      return next;
    });
  };

  return (
    <View style={{ alignItems: 'center', gap: 28 }}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <T v="display" align="center">
          {title}
        </T>
        {subtitle ? (
          <T v="body" tone="soft" align="center">
            {subtitle}
          </T>
        ) : null}
      </View>
      <Animated.View style={[{ flexDirection: 'row', gap: 18, height: 20, alignItems: 'center' }, rowStyle]}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <Dot key={i} filled={i < pin.length} />
        ))}
      </Animated.View>
      <View style={{ minHeight: 20 }}>
        <T v="caption" tone={error ? 'expense' : 'mute'} align="center">
          {error ?? caption ?? ' '}
        </T>
      </View>
      <View style={{ width: 300, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14, opacity: disabled ? 0.4 : 1 }}>
        {KEYS.map((k) => {
          const hidden = k === 'bio' && !onBiometric;
          return (
            <Press
              key={k}
             
              disabled={hidden}
              onPress={() => press(k)}
              accessibilityLabel={k === 'del' ? 'Delete' : k === 'bio' ? 'Use biometrics' : k}
              style={{ width: 86, height: 66, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: k === 'bio' || k === 'del' ? 'transparent' : c.surface, borderWidth: k === 'bio' || k === 'del' ? 0 : 0.5, borderColor: c.line, opacity: hidden ? 0 : 1 }}
            >
              {k === 'del' ? <Icon name="delete" size={22} /> : k === 'bio' ? <Icon name="unlock" size={22} color={c.accent} /> : <T v="title" style={{ fontSize: 26 }}>{k}</T>}
            </Press>
          );
        })}
      </View>
    </View>
  );
}
