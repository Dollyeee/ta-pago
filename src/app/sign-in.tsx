import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { SegmentedControl } from '@/components/chip';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { friendlyError } from '@/lib/api';
import { peekPendingInvite } from '@/lib/pending-invite';
import { supabase } from '@/lib/supabase';

type Mode = 'login' | 'signup';

export default function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  // veio por um link de convite: quem chega assim geralmente ainda não tem conta
  const [invite] = useState(peekPendingInvite);
  const [mode, setMode] = useState<Mode>(invite ? 'signup' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      Alert.alert('Faltou email ou senha');
      return;
    }
    if (mode === 'signup' && !name.trim()) {
      Alert.alert('Qual é o seu vulgo?', 'É o nome que vai aparecer no ranking.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: trimmedEmail, password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { data: { display_name: name.trim() } },
        });
        if (error) throw error;
        if (!data.session) {
          Alert.alert(
            'Confirme seu email',
            'Mandamos um link pro seu email. Depois de confirmar, volte aqui e entre.'
          );
          setMode('login');
        }
      }
      // com a sessão criada, o layout raiz troca pra tela principal sozinho
    } catch (error) {
      Alert.alert('Eita', friendlyError(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[
        styles.flex,
        {
          backgroundColor: theme.background,
          backgroundImage: `radial-gradient(circle at 20% 0%, ${theme.tint}40 0%, transparent 55%), radial-gradient(circle at 100% 100%, ${theme.accent}26 0%, transparent 50%)`,
        },
      ]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + Spacing.six, paddingBottom: insets.bottom + Spacing.four },
        ]}>
        <View style={styles.hero}>
          <Image source={require('../../assets/images/splash-icon.png')} style={styles.logo} contentFit="contain" />
          <ThemedText type="title" style={styles.brand}>
            Tá Pago
          </ThemedText>
          <ThemedText type="heading" style={styles.center}>
            Treinou? Posta.{'\n'}
            <ThemedText type="heading" themeColor="tint">
              Não treinou? Vai ser cobrado. 👀
            </ThemedText>
          </ThemedText>
        </View>

        {invite && (
          <View style={[styles.invite, { backgroundColor: theme.tintSoft, borderColor: theme.tint }]}>
            <ThemedText type="smallBold" style={styles.center}>
              Te chamaram pra um desafio 👀
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
              Entra ou cria sua conta e o desafio (código {invite}) abre na hora.
            </ThemedText>
          </View>
        )}

        <SegmentedControl
          options={[
            { id: 'login', label: 'Entrar' },
            { id: 'signup', label: 'Criar conta' },
          ]}
          value={mode}
          onChange={setMode}
        />

        <View style={styles.form}>
          {mode === 'signup' && (
            <TextField
              label="Seu vulgo"
              placeholder="Como te chamam na academia"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              maxLength={40}
              textContentType="name"
            />
          )}
          <TextField
            label="Email"
            placeholder="voce@email.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
          />
          <TextField
            label="Senha"
            placeholder={mode === 'signup' ? 'Mínimo 6 caracteres' : 'Sua senha'}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType={mode === 'signup' ? 'newPassword' : 'password'}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            onSubmitEditing={submit}
          />
          <Button title={mode === 'login' ? 'Entrar' : 'Criar conta'} onPress={submit} loading={loading} />
          {mode === 'login' && (
            <Button
              title="Esqueci minha senha"
              variant="ghost"
              size="sm"
              onPress={() => router.push('/forgot-password')}
            />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  hero: {
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  logo: {
    width: 170,
    height: 150,
  },
  center: {
    textAlign: 'center',
  },
  invite: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: 2,
  },
  brand: {
    fontSize: 40,
    lineHeight: 46,
  },
  form: {
    gap: Spacing.three,
  },
});
