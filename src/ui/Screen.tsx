import React from 'react';
import { RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';

export const TOPBAR_H = 60;

export function useChrome() {
  const insets = useSafeAreaInsets();
  return { top: insets.top + TOPBAR_H, bottom: insets.bottom + 112, inset: insets };
}

export function Screen({
  children,
  scroll = true,
  contentStyle,
  onRefresh,
  refreshing,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const { c } = useTheme();
  const { top, bottom } = useChrome();
  if (!scroll) {
    return <View style={[{ flex: 1, paddingTop: top + 8, paddingHorizontal: 20, paddingBottom: bottom }, contentStyle]}>{children}</View>;
  }
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[{ paddingTop: top + 8, paddingBottom: bottom, paddingHorizontal: 20, gap: 16 }, contentStyle]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="never"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.accent} progressViewOffset={top} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}
