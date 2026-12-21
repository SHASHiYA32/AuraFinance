import React from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../theme/ThemeProvider';
import { Screen } from '../../ui/Screen';
import { T } from '../../ui/Text';
import { Card, Hairline } from '../../ui/Card';
import { Icon } from '../../ui/Icon';
import { Reveal } from '../../ui/motion';
import { Pill } from '../../ui/bits';
import { ScreenHeader } from '../../components/common';
import type { IconName } from '../../store/types';

const PLANNED: { icon: IconName; title: string; body: string }[] = [
  { icon: 'users', title: 'Shared household budget', body: 'One budget the whole family can see and add to.' },
  { icon: 'smile', title: 'Allowances for kids', body: 'Give each child their own pot and watch it grow.' },
  { icon: 'target', title: 'Family goals', body: 'Save together for a holiday, a car or a rainy day.' },
  { icon: 'shield', title: 'Roles and privacy', body: 'Decide who can view, add or manage.' },
];

export default function Family() {
  const { c } = useTheme();
  const float = useSharedValue(0);
  React.useEffect(() => {
    float.value = withRepeat(withSequence(withTiming(-8, { duration: 1600, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.quad) })), -1);
  }, [float]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: float.value }] }));

  return (
    <Screen>
      <Reveal i={0}>
        <ScreenHeader title="Family planning" back />
      </Reveal>
      <Reveal i={1}>
        <View style={{ alignItems: 'center', gap: 16, paddingVertical: 20 }}>
          <Animated.View style={[{ width: 112, height: 112, borderRadius: 56, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, a]}>
            <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
            <Icon name="users" size={46} color="#fff" />
          </Animated.View>
          <Pill tone="good" icon="clock" label="Coming soon" />
          <T v="body" tone="soft" align="center" style={{ paddingHorizontal: 12 }}>
            Plan money together with the people you share a home with. We are building it now and it will arrive in a future update.
          </T>
        </View>
      </Reveal>
      <Reveal i={2}>
        <Card padded={false}>
          {PLANNED.map((p, i) => (
            <View key={p.title}>
              {i > 0 ? <Hairline inset={70} /> : null}
              <View style={{ flexDirection: 'row', gap: 14, padding: 16, alignItems: 'center' }}>
                <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={p.icon} size={18} color={c.accent} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="bodyMed">{p.title}</T>
                  <T v="caption" tone="soft">
                    {p.body}
                  </T>
                </View>
              </View>
            </View>
          ))}
        </Card>
      </Reveal>
    </Screen>
  );
}
