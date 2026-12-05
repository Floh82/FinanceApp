import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { usePalette } from '@/constants/theme';
import { loadKeys } from '@/lib/api-keys';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { c, dark } = usePalette();

  useEffect(() => {
    SplashScreen.hideAsync();
    // API-Schlüssel der Zusatzquellen aus dem verschlüsselten Speicher laden
    loadKeys().catch(() => {});
  }, []);

  const base = dark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, background: c.bg, card: c.tabBar, text: c.text, border: c.border, primary: c.accent },
  };

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.accent,
          headerTitleStyle: { color: c.text },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.bg },
          headerBackTitle: 'Zurück',
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="stock/[symbol]" options={{ title: '' }} />
        <Stack.Screen name="filters" options={{ title: 'Filter', presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}
