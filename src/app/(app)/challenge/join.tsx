import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fetchChallengePreview, friendlyError, joinChallenge, type ChallengePreview } from '@/lib/api';
import { formatRange } from '@/lib/dates';

const cleanCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

export default function JoinChallengeScreen() {
  const router = useRouter();
  const theme = useTheme();
  // o link de convite (tapago.../convite/ABC123) chega aqui com o código preenchido
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState(() => cleanCode(params.code ?? ''));
  const [joining, setJoining] = useState(false);
  const [lookup, setLookup] = useState<{ code: string; preview: ChallengePreview | null } | null>(null);

  // com o código completo, mostra qual desafio é antes de entrar
  useEffect(() => {
    if (code.length < 6) return;
    let current = true;
    fetchChallengePreview(code)
      .then((preview) => {
        if (current) setLookup({ code, preview });
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [code]);
  // undefined: ainda não sei; null: código não existe
  const preview = code.length === 6 && lookup?.code === code ? lookup.preview : undefined;

  async function join() {
    if (code.length < 6) {
      Alert.alert('O código tem 6 letras/números');
      return;
    }
    if (preview?.already_member) {
      router.replace({ pathname: '/challenge/[id]', params: { id: preview.id } });
      return;
    }
    setJoining(true);
    try {
      const id = await joinChallenge(code);
      router.replace({ pathname: '/challenge/[id]', params: { id } });
    } catch (e) {
      Alert.alert('Não deu pra entrar', friendlyError(e));
      setJoining(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Entrar num desafio" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <ThemedText style={styles.emoji}>🔑</ThemedText>
        <ThemedText type="subtitle" style={styles.center}>
          Digite o código de convite
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          Quem criou o desafio encontra o código na tela do desafio.
        </ThemedText>
        <TextInput
          value={code}
          onChangeText={(t) => setCode(cleanCode(t))}
          placeholder="ABC123"
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus={!params.code}
          maxLength={6}
          onSubmitEditing={join}
          style={[
            styles.code,
            { backgroundColor: theme.backgroundElement, color: theme.text, borderColor: theme.border },
          ]}
        />
        {preview && (
          <View style={[styles.preview, { backgroundColor: theme.backgroundElement, borderColor: theme.tint }]}>
            <ThemedText type="caption" themeColor="tint" style={styles.kicker}>
              {preview.already_member ? 'Você já tá nesse' : 'Te chamaram pro'}
            </ThemedText>
            <ThemedText type="subtitle">{preview.name}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {formatRange(preview.start_date, preview.end_date)} · {preview.member_count}{' '}
              {preview.member_count === 1 ? 'pessoa' : 'pessoas'} na galera
            </ThemedText>
          </View>
        )}
        {preview === null && (
          <ThemedText type="small" themeColor="danger" style={styles.center}>
            Esse código não existe. Confere com quem te convidou.
          </ThemedText>
        )}
        <Button
          title={preview?.already_member ? 'Abrir o desafio' : 'Entrar no desafio'}
          onPress={join}
          loading={joining}
          disabled={code.length < 6 || preview === null}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  emoji: {
    fontSize: 56,
    lineHeight: 68,
    textAlign: 'center',
  },
  center: {
    textAlign: 'center',
  },
  preview: {
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  kicker: {
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    fontWeight: 800,
  },
  code: {
    height: 72,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 32,
    fontWeight: 800,
    letterSpacing: 8,
    textAlign: 'center',
    fontFamily: 'monospace',
    marginVertical: Spacing.three,
  },
});
