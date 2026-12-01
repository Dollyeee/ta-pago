// Link de convite: boratreinar://convite/ABC123 (app) ou /ta-pago/app/convite/ABC123 (web app).
// Fica fora das rotas protegidas: funciona com ou sem conta.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { savePendingInvite } from '@/lib/pending-invite';
import { useSession } from '@/providers/session';

export default function InviteLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, isLoading } = useSession();
  const router = useRouter();
  const theme = useTheme();

  useEffect(() => {
    if (isLoading) return;
    const clean = String(code ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);
    if (Platform.OS === 'web') {
      // este link já foi tratado aqui; o web app não precisa reabri-lo depois do login
      try {
        if (sessionStorage.getItem('ta-pago.rota')?.startsWith('/convite/')) sessionStorage.removeItem('ta-pago.rota');
      } catch {
        // sem sessionStorage
      }
    }
    if (session) {
      router.replace({ pathname: '/challenge/join', params: { code: clean } });
    } else {
      savePendingInvite(clean);
      router.replace('/sign-in');
    }
  }, [code, session, isLoading, router]);

  return (
    <View style={[styles.center, { backgroundColor: theme.background }]}>
      <ActivityIndicator color={theme.tint} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
