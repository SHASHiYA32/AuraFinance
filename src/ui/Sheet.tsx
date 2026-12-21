import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { T } from './Text';

/**
 * Bottom drawer. Springs up from the edge, follows the finger when dragged by its handle
 * and flies away on a swipe down or a tap on the backdrop.
 */
export function Sheet({
  visible,
  onClose,
  title,
  children,
  dismissable = true,
  scroll = true,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  dismissable?: boolean;
  scroll?: boolean;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();
  const p = useSharedValue(0);
  const ty = useSharedValue(0);
  const [mounted, setMounted] = useState(visible);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const canDismiss = useRef(dismissable);
  canDismiss.current = dismissable;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      ty.value = 0;
      p.value = withSpring(1, { damping: 21, stiffness: 190, mass: 0.9 });
    } else {
      p.value = withTiming(0, { duration: 240, easing: Easing.in(Easing.cubic) }, (done) => {
        if (done) runOnJS(setMounted)(false);
      });
    }
  }, [visible, p, ty]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => canDismiss.current,
      onMoveShouldSetPanResponder: () => canDismiss.current,
      onPanResponderMove: (_e, g) => {
        ty.value = g.dy > 0 ? g.dy : g.dy / 6;
      },
      onPanResponderRelease: (_e, g) => {
        if (g.dy > 110 || g.vy > 0.9) {
          ty.value = withTiming(H, { duration: 220, easing: Easing.out(Easing.cubic) });
          closeRef.current();
        } else {
          ty.value = withSpring(0, { damping: 17, stiffness: 240 });
        }
      },
      onPanResponderTerminate: () => {
        ty.value = withSpring(0, { damping: 17, stiffness: 240 });
      },
    }),
  ).current;

  const back = useAnimatedStyle(() => ({ opacity: p.value * (1 - Math.min(1, Math.max(0, ty.value) / (H * 0.5))) }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * H * 0.7 + ty.value }] }));

  if (!mounted) return null;
  const Body = scroll ? ScrollView : View;
  const bodyProps = scroll ? { showsVerticalScrollIndicator: false, keyboardShouldPersistTaps: 'handled' as const, bounces: false, style: { flexGrow: 0 }, contentContainerStyle: { gap: 16, paddingBottom: 4 } } : { style: { gap: 16 } };

  return (
    <Modal visible transparent animationType="none" onRequestClose={() => { if (dismissable) onClose(); }} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }, back]}>
          <Pressable style={{ flex: 1 }} onPress={() => { if (dismissable) onClose(); }} accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          style={[
            {
              backgroundColor: c.surface,
              borderTopLeftRadius: 38,
              borderTopRightRadius: 38,
              paddingHorizontal: 22,
              paddingBottom: insets.bottom + 18,
              maxHeight: H * 0.92,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: c.line,
              borderBottomWidth: 0,
            },
            panel,
          ]}
        >
          <View {...pan.panHandlers} style={{ alignItems: 'center', paddingTop: 12, paddingBottom: 16 }}>
            <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: c.line }} />
          </View>
          <Body {...(bodyProps as object)}>
            {title ? <T v="title">{title}</T> : null}
            {children}
          </Body>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
