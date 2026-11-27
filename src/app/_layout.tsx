import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, type PropsWithChildren } from 'react';
import { Appearance, Platform } from 'react-native';

import { UpdateBanner } from '@/components/update-banner';
import { WebDialogs } from '@/components/web-dialogs';
import { Themes } from '@/constants/theme';
import { useResolvedTheme } from '@/hooks/use-theme';
import { usePushController } from '@/lib/notifications';
import { isSupabaseConfigured } from '@/lib/supabase';
import { SessionProvider, useSession } from '@/providers/session';
import { ThemePreferenceProvider, useThemePreference } from '@/providers/theme-preference';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <ThemePreferenceProvider>
      <SessionProvider>
        <AppTheme>
          <SplashScreenController />
          <RootNavigator />
          <UpdateBanner />
          <WebDialogs />
        </AppTheme>
      </SessionProvider>
    </ThemePreferenceProvider>
  );
}

function AppTheme({ children }: PropsWithChildren) {
  const { name, scheme, palette } = useResolvedTheme();
  const forced = Themes[name].forceScheme;
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: palette.tint,
      background: palette.background,
      card: palette.background,
      text: palette.text,
      border: palette.border,
    },
  };

  // Carrega a fonte de título do tema escolhido (até lá, usa a do sistema)
  const { loadThemeFonts } = useThemePreference();
  useEffect(() => {
    loadThemeFonts([name]);
  }, [name, loadThemeFonts]);

  // Tema que força escuro também deixa escuros os pop-ups e menus nativos do Android
  // (não existe no navegador)
  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(forced ?? 'unspecified');
  }, [forced]);

  // Fundo da janela atrás das telas (evita piscar branco nas transições)
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palette.background).catch(() => {});
    // web app: a barra do navegador (Android) acompanha o tema
    if (Platform.OS === 'web') document.querySelector('meta[name="theme-color"]')?.setAttribute('content', palette.background);
  }, [palette.background]);

  return (
    <ThemeProvider value={navigationTheme}>
      {children}
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

function SplashScreenController() {
  const { isLoading } = useSession();
  useEffect(() => {
    if (!isLoading) SplashScreen.hide();
  }, [isLoading]);
  return null;
}

function RootNavigator() {
  const { session, userId } = useSession();
  const loggedIn = isSupabaseConfigured && !!session;
  usePushController(loggedIn ? userId : null);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={loggedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={isSupabaseConfigured && !session}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="forgot-password" />
      </Stack.Protected>
      <Stack.Protected guard={!isSupabaseConfigured}>
        <Stack.Screen name="setup" />
      </Stack.Protected>
    </Stack>
  );
}
