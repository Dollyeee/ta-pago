import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput } from 'react-native';

import { Button } from '@/components/button';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { friendlyError, joinChallenge } from '@/lib/api';

export default function JoinChallengeScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);

  async function join() {
    if (code.length < 6) {
      Alert.alert('O código tem 6 letras/números');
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
          onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          placeholder="ABC123"
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus
          maxLength={6}
          onSubmitEditing={join}
          style={[
            styles.code,
            { backgroundColor: theme.backgroundElement, color: theme.text, borderColor: theme.border },
          ]}
        />
        <Button title="Entrar no desafio" onPress={join} loading={joining} disabled={code.length < 6} />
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
