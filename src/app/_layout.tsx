import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, type PropsWithChildren } from 'react';
import { Appearance, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { UpdateBanner } from '@/components/update-banner';
import { WebDialogs } from '@/components/web-dialogs';
import { DEFAULT_THEME, Radius, Spacing, Themes } from '@/constants/theme';
import { useResolvedTheme } from '@/hooks/use-theme';
import { installErrorReporting, reportError } from '@/lib/error-reporting';
import { usePushController } from '@/lib/notifications';
import { usePendingInvite } from '@/lib/pending-invite';
import { isSupabaseConfigured } from '@/lib/supabase';
import { SessionProvider, useSession } from '@/providers/session';
import { ThemePreferenceProvider, useThemePreference } from '@/providers/theme-preference';

SplashScreen.preventAutoHideAsync();
installErrorReporting();

/** Tela de erro (fica fora dos provedores de tema, então usa as cores do tema padrão) */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const palette = Themes[DEFAULT_THEME].dark;
  useEffect(() => {
    reportError(error, { kind: 'tela' });
  }, [error]);
  return (
    <View style={[errorStyles.screen, { backgroundColor: palette.background }]}>
      <Text style={errorStyles.emoji}>😵</Text>
      <Text style={[errorStyles.title, { color: palette.text }]}>Deu ruim aqui</Text>
      <Text style={[errorStyles.message, { color: palette.textSecondary }]}>
        O erro já foi avisado pra ser consertado. Tenta de novo?
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={retry}
        style={[errorStyles.button, { backgroundColor: palette.tint }]}>
        <Text style={[errorStyles.buttonText, { color: palette.onTint }]}>Tentar de novo</Text>
      </Pressable>
    </View>
  );
}

const errorStyles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.five,
    gap: Spacing.three,
  },
  emoji: {
    fontSize: 56,
    lineHeight: 68,
  },
  title: {
    fontSize: 24,
    fontWeight: 800,
  },
  message: {
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
  },
  button: {
    marginTop: Spacing.two,
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.three,
    borderRadius: Radius.md,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: 700,
  },
});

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
  usePendingInvite(loggedIn);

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
