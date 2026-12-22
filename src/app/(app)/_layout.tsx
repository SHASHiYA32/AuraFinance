import React, { useEffect } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { Tabs } from 'expo-router/js-tabs';
import { useTheme } from '../../theme/ThemeProvider';
import { MenuProvider, useMenu } from '../../components/MenuContext';
import { MenuPanel } from '../../components/MenuPanel';
import { TopBar } from '../../components/TopBar';
import { GlassTabBar } from '../../components/GlassTabBar';
import { UpdateBanner } from '../../components/UpdateBanner';
import { useData } from '../../store/data';
import { useAutoUpdateCheck } from '../../lib/useAppUpdates';
import { setDailyReminder } from '../../lib/notify';
import { useCloud } from '../../store/cloud';

function Frame() {
  const { c } = useTheme();
  const { p, open, close } = useMenu();
  const { width } = useWindowDimensions();
  const dailyReminder = useData((s) => s.settings.dailyReminder);

  useAutoUpdateCheck();
  useEffect(() => {
    useData.getState().runMaintenance();
    // Cloud: restore session, refresh Pro status and mark the account active (resets the 2-month inactivity clock).
    const cl = useCloud.getState();
    void (cl.ready ? cl.refresh() : cl.init());
    const off = useData.subscribe(() => useCloud.getState().queueBackup());
    return off;
  }, []);
  useEffect(() => {
    void setDailyReminder(dailyReminder);
  }, [dailyReminder]);

  const pushed = useAnimatedStyle(() => ({
    borderRadius: interpolate(p.value, [0, 1], [0, 44]),
    transform: [
      { perspective: 1200 },
      { translateX: -p.value * width * 0.64 },
      { scale: interpolate(p.value, [0, 1], [1, 0.8]) },
      { rotateY: `${p.value * -8}deg` },
    ],
    opacity: interpolate(p.value, [0, 1], [1, 0.9]),
  }));

  return (
    <View style={{ flex: 1, backgroundColor: c.menuBg }}>
      <MenuPanel />
      <Animated.View style={[{ flex: 1, backgroundColor: c.bg, overflow: 'hidden' }, pushed]}>
        <Tabs
          tabBar={(props) => <GlassTabBar {...props} />}
          screenOptions={{ headerShown: false, animation: 'shift', sceneStyle: { backgroundColor: c.bg } }}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="transactions" />
          <Tabs.Screen name="budgets" />
          <Tabs.Screen name="reports" />
          <Tabs.Screen name="settings" options={{ href: null }} />
          <Tabs.Screen name="categories" options={{ href: null }} />
          <Tabs.Screen name="methods" options={{ href: null }} />
          <Tabs.Screen name="recurring" options={{ href: null }} />
          <Tabs.Screen name="data" options={{ href: null }} />
          <Tabs.Screen name="updates" options={{ href: null }} />
          <Tabs.Screen name="pricing" options={{ href: null }} />
          <Tabs.Screen name="account" options={{ href: null }} />
          <Tabs.Screen name="family" options={{ href: null }} />
          <Tabs.Screen name="split" options={{ href: null }} />
          <Tabs.Screen name="split-room" options={{ href: null }} />
        </Tabs>
        <TopBar />
        <UpdateBanner />
        {open ? <Pressable onPress={close} accessibilityLabel="Close menu" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 40 }} /> : null}
      </Animated.View>
    </View>
  );
}

export default function AppLayout() {
  return (
    <MenuProvider>
      <Frame />
    </MenuProvider>
  );
}
