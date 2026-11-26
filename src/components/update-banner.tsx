import Ionicons from '@expo/vector-icons/Ionicons';
import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState, Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Procura atualização (EAS Update) e baixa em segundo plano. Só funciona no APK, não no modo dev. */
export async function checkForAppUpdate(): Promise<'downloaded' | 'none' | 'unavailable'> {
  if (__DEV__ || !Updates.isEnabled) return 'unavailable';
  const result = await Updates.checkForUpdateAsync();
  if (!result.isAvailable) return 'none';
  await Updates.fetchUpdateAsync();
  return 'downloaded';
}

/**
 * Procura atualização ao abrir o app e sempre que ele volta pro primeiro plano.
 * Quando a versão nova termina de baixar, mostra um aviso pra reiniciar.
 */
export function UpdateBanner() {
  const { isUpdatePending } = Updates.useUpdates();
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  useEffect(() => {
    const check = () => checkForAppUpdate().catch(() => {});
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, []);

  if (!isUpdatePending) return null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => Updates.reloadAsync()}
      style={[styles.banner, { top: insets.top + Spacing.two, backgroundColor: theme.text }]}>
      <Ionicons name="sparkles" size={18} color={theme.background} />
      <Text style={[styles.text, { color: theme.background }]}>Versão nova na área. Toca pra atualizar ⚡</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
    borderRadius: Radius.pill,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  text: {
    fontSize: 14,
    fontWeight: 700,
  },
});
