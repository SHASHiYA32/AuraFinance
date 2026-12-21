import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { T } from '../ui/Text';
import { Icon } from '../ui/Icon';
import { Press } from '../ui/Press';
import { TOPBAR_H } from '../ui/Screen';
import { useAppUpdates } from '../lib/useAppUpdates';

export function UpdateBanner() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const u = useAppUpdates();
  const [dismissed, setDismissed] = useState(false);
  const show = !dismissed && (u.pending || u.downloading || u.available);
  if (!show) return null;
  return (
    <Animated.View
      entering={FadeInUp.duration(360).springify().damping(18)}
      exiting={FadeOutUp.duration(200)}
      style={{ position: 'absolute', top: insets.top + TOPBAR_H + 8, left: 16, right: 16, zIndex: 15 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.ink, borderRadius: 999, paddingVertical: 12, paddingLeft: 16, paddingRight: 10 }}>
        {u.pending ? <Icon name="arrow-up-circle" size={20} color={c.bg} /> : <ActivityIndicator color={c.bg} />}
        <View style={{ flex: 1 }}>
          <T v="bodyMed" color={c.bg} style={{ fontSize: 14 }}>
            {u.pending ? 'A new version is ready' : 'Downloading update…'}
          </T>
          {u.pending ? (
            <T v="caption" color={c.bg} style={{ opacity: 0.7 }}>
              Restart to get the latest improvements.
            </T>
          ) : null}
        </View>
        {u.pending ? (
          <Press onPress={() => void u.restart()} style={{ backgroundColor: c.accent, paddingHorizontal: 14, height: 36, borderRadius: 999, justifyContent: 'center' }}>
            <T v="bodyMed" color={c.accentInk} style={{ fontSize: 13.5 }}>
              Restart
            </T>
          </Press>
        ) : null}
        <Press onPress={() => setDismissed(true)} hitSlop={8} style={{ padding: 6 }}>
          <Icon name="x" size={16} color={c.bg} />
        </Press>
      </View>
    </Animated.View>
  );
}
