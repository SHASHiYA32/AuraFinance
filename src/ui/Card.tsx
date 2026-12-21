import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radius } from '../theme/tokens';

export function Card({ style, children, padded = true, ...rest }: ViewProps & { style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const { c, isDark } = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: c.surface,
          borderRadius: radius.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.line,
          padding: padded ? 18 : 0,
        },
        !isDark && { shadowColor: '#15152B', shadowOpacity: 0.05, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 1 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Hairline({ inset = 0 }: { inset?: number }) {
  const { c } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.line, marginLeft: inset }} />;
}
