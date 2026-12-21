import React, { useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SpaceGrotesk_500Medium, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import { useAuth } from '../store/auth';
import { useData, useHydrated } from '../store/data';
import { Logo } from '../ui/Logo';
import { DialogHost } from '../ui/Dialog';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Root() {
  const { c, isDark } = useTheme();
  const status = useAuth((s) => s.status);
  const hydrated = useHydrated();
  const [covered, setCovered] = useState(false);
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  useEffect(() => {
    void useAuth.getState().init();
  }, []);

  const ready = fontsLoaded && hydrated && status !== 'loading';
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  // Auto-lock + privacy cover for the app switcher.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const auth = useAuth.getState();
      if (next === 'active') {
        setCovered(false);
        const t = auth.backgroundedAt;
        if (auth.status === 'unlocked' && t && Date.now() > auth.suppressUntil) {
          const limit = useData.getState().settings.autoLockSec * 1000;
          if (Date.now() - t >= limit) auth.lock();
        }
        auth.markBackground(null);
      } else {
        setCovered(true);
        if (next === 'background' && auth.backgroundedAt == null) auth.markBackground(Date.now());
      }
    });
    return () => sub.remove();
  }, []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />;

  return (
    <View style={[{ flex: 1, backgroundColor: c.bg }, Platform.OS === 'web' && { width: '100%', maxWidth: 520, alignSelf: 'center' }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'fade' }}>
        <Stack.Protected guard={status === 'setup'}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'locked'}>
          <Stack.Screen name="lock" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'unlocked'}>
          <Stack.Screen name="(app)" />
          <Stack.Screen name="add" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack.Protected>
      </Stack>
      <DialogHost />
      {covered && status !== 'setup' ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
          <Logo size={64} />
        </View>
      ) : null}
    </View>
  );
}

export default function Layout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <Root />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
