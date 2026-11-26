import { useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { ScreenHeader } from '@/components/screen-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { friendlyError } from '@/lib/api';
import { supabase } from '@/lib/supabase';

/**
 * Esqueci minha senha: manda um código por email, a pessoa digita o código e a senha nova.
 * Ao validar o código o Supabase já loga a pessoa, e o app vai sozinho pras abas.
 */
export default function ForgotPasswordScreen() {
  const theme = useTheme();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendCode() {
    const address = email.trim().toLowerCase();
    if (!address.includes('@')) {
      Alert.alert('Digite seu email', 'O mesmo que você usa pra entrar no app.');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(address);
      if (error) throw error;
      setEmail(address);
      setStep('code');
    } catch (e) {
      Alert.alert('Não deu pra enviar', friendlyError(e));
    } finally {
      setLoading(false);
    }
  }

  async function confirm() {
    if (code.trim().length < 6) {
      Alert.alert('Digite o código', 'Ele chegou no seu email (confira o spam também).');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Senha curta', 'A nova senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'recovery' });
      if (error) throw error;
      // já está logado: troca a senha antes da tela sumir
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        Alert.alert('Você entrou, mas a senha não mudou', `${friendlyError(updateError)}\n\nTroque em Perfil › Trocar senha.`);
      } else {
        Alert.alert('Senha trocada ✅', 'Pronto, você já está dentro do app.');
      }
    } catch (e) {
      Alert.alert('Não deu certo', friendlyError(e));
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Esqueci minha senha" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {step === 'email' ? (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              A gente manda um código pro seu email. Com ele você cria uma senha nova.
            </ThemedText>
            <TextField
              label="Email"
              placeholder="voce@email.com"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              onSubmitEditing={sendCode}
            />
            <Button title="Enviar código" icon="mail" onPress={sendCode} loading={loading} />
          </>
        ) : (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              Mandamos um código para {email}. Pode demorar um minutinho; confira também o spam.
            </ThemedText>
            <TextField
              label="Código"
              placeholder="Código do email"
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, ''))}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={10}
            />
            <TextField
              label="Nova senha"
              placeholder="Mínimo 6 caracteres"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="new-password"
              onSubmitEditing={confirm}
            />
            <Button title="Trocar senha e entrar" icon="key" onPress={confirm} loading={loading} />
            <Button title="Reenviar código" variant="ghost" size="sm" onPress={sendCode} disabled={loading} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});
