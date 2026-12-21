import React, { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { font } from '../theme/tokens';
import { T } from './Text';

export function Field({ label, hint, error, style, ...rest }: TextInputProps & { label?: string; hint?: string; error?: string }) {
  const { c } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      {label ? (
        <T v="label" tone="mute">
          {label}
        </T>
      ) : null}
      <TextInput
        placeholderTextColor={c.inkMute}
        selectionColor={c.accent}
        {...rest}
        onFocus={(e) => {
          setFocus(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          rest.onBlur?.(e);
        }}
        style={[
          {
            minHeight: 56,
            borderRadius: rest.multiline ? 26 : 999,
            paddingHorizontal: 22,
            paddingVertical: 12,
            fontFamily: font.body,
            fontSize: 16,
            color: c.ink,
            backgroundColor: c.surface2,
            borderWidth: 1.5,
            borderColor: error ? c.expense : focus ? c.accent : 'transparent',
          },
          style,
        ]}
      />
      {error ? (
        <T v="caption" tone="expense">
          {error}
        </T>
      ) : hint ? (
        <T v="caption" tone="mute">
          {hint}
        </T>
      ) : null}
    </View>
  );
}
