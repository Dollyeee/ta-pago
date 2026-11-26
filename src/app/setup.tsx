import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Aparece só enquanto o .env não tiver as chaves do Supabase */
export default function SetupScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.container, { paddingTop: insets.top + Spacing.five }]}>
      <ThemedText style={styles.emoji}>🛠️</ThemedText>
      <ThemedText type="title">Falta configurar o Supabase</ThemedText>
      <ThemedText themeColor="textSecondary">
        O app precisa saber onde fica o banco de dados. Abra o arquivo .env na raiz do projeto e preencha:
      </ThemedText>
      <View style={[styles.code, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="caption" style={styles.mono}>
          EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co{'\n'}
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
        </ThemedText>
      </View>
      <ThemedText themeColor="textSecondary">
        Os dois valores ficam no painel do Supabase, no botão &quot;Connect&quot;. Depois reinicie o
        servidor (npx expo start) e o app abre normalmente. O passo a passo completo está no README.md.
      </ThemedText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  emoji: {
    fontSize: 56,
    lineHeight: 68,
  },
  code: {
    padding: Spacing.three,
    borderRadius: Radius.md,
  },
  mono: {
    fontFamily: 'monospace',
  },
});
