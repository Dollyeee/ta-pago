import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import * as Updates from 'expo-updates';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { ProfileStats } from '@/components/profile-stats';
import { StatusBarScrim } from '@/components/status-bar-scrim';
import { TextField } from '@/components/text-field';
import { ThemePicker } from '@/components/theme-picker';
import { ThemedText } from '@/components/themed-text';
import { checkForAppUpdate } from '@/components/update-banner';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { deleteMyAccount, deletePhoto, friendlyError, updateProfile } from '@/lib/api';
import { usePushStatus } from '@/lib/notifications';
import { pickPhoto, uploadPhoto } from '@/lib/photos';
import type { Profile } from '@/lib/types';
import { useSession, useUserId } from '@/providers/session';

export default function ProfileScreen() {
  const userId = useUserId();
  const router = useRouter();
  const { profile, refreshProfile, signOut } = useSession();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const push = usePushStatus();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const displayName = profile?.display_name ?? '';
  const card = { backgroundColor: theme.backgroundElement, borderColor: theme.cardBorder };

  async function saveName() {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await updateProfile(userId, { display_name: trimmed });
      await refreshProfile();
      setEditing(false);
    } catch (e) {
      Alert.alert('Não deu pra salvar', friendlyError(e));
    } finally {
      setSaving(false);
    }
  }

  async function changeAvatar(source: 'camera' | 'library') {
    const photo = await pickPhoto(source, [1, 1]);
    if (!photo) return;
    setUploading(true);
    try {
      const oldPath = profile?.avatar_path;
      const path = await uploadPhoto(photo, userId, 'avatar');
      await updateProfile(userId, { avatar_path: path });
      await refreshProfile();
      if (oldPath) await deletePhoto(oldPath);
    } catch (e) {
      Alert.alert('Não deu pra trocar a foto', friendlyError(e));
    } finally {
      setUploading(false);
    }
  }

  function askAvatarSource() {
    Alert.alert('Foto de perfil', undefined, [
      { text: 'Câmera', onPress: () => changeAvatar('camera') },
      { text: 'Galeria', onPress: () => changeAvatar('library') },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  async function togglePreference(key: keyof Pick<Profile, 'notify_activity' | 'daily_reminder'>, value: boolean) {
    try {
      await updateProfile(userId, { [key]: value });
      await refreshProfile();
      // no web o pedido de permissão só pode sair direto de um toque (botão "Ativar notificações")
      if (value && push.status !== 'granted' && Platform.OS !== 'web') await push.enable();
    } catch (e) {
      Alert.alert('Não deu pra salvar', friendlyError(e));
    }
  }

  function enableNotifications() {
    // sem await antes: no iPhone o pedido de permissão só aparece dentro do toque
    push.enable().catch((e) => Alert.alert('Não deu pra ativar', friendlyError(e)));
  }

  async function checkUpdate() {
    setCheckingUpdate(true);
    try {
      const result = await checkForAppUpdate();
      if (result === 'none') Alert.alert('Tá em dia ✅', 'Você já tá na versão mais nova.');
      if (result === 'unavailable')
        Alert.alert('Indisponível', 'Atualizações automáticas só funcionam no app instalado pelo APK.');
      // 'downloaded': o aviso "Nova versão pronta" aparece no topo da tela
    } catch (e) {
      Alert.alert('Não deu pra verificar', friendlyError(e));
    } finally {
      setCheckingUpdate(false);
    }
  }

  function confirmSignOut() {
    Alert.alert('Sair da conta?', undefined, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => signOut() },
    ]);
  }

  function confirmDeleteAccount() {
    Alert.alert(
      'Excluir sua conta?',
      'Seus treinos, fotos, comentários e mensagens são apagados pra sempre. Os desafios que você criou passam pra outro participante.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Continuar',
          style: 'destructive',
          onPress: () =>
            Alert.alert('Tem certeza mesmo?', 'Não dá pra desfazer.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Excluir conta',
                style: 'destructive',
                onPress: async () => {
                  setDeleting(true);
                  try {
                    await push.disable();
                    await deleteMyAccount(userId);
                  } catch (e) {
                    Alert.alert('Não deu pra excluir', friendlyError(e));
                    setDeleting(false);
                  }
                },
              },
            ]),
        },
      ]
    );
  }

  return (
    <>
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.four }]}>
        <View style={styles.identity}>
          <View
            pointerEvents="none"
            style={[styles.halo, { backgroundImage: `radial-gradient(circle, ${theme.tint}55 0%, transparent 65%)` }]}
          />
          <Pressable onPress={askAvatarSource} accessibilityRole="button" accessibilityLabel="Trocar foto">
            <Avatar name={displayName} path={profile?.avatar_path} size={104} ring={theme.tint} />
            <View style={[styles.cameraBadge, { backgroundColor: theme.tint, borderColor: theme.background }]}>
              {uploading ? (
                <ActivityIndicator size="small" color={theme.onTint} />
              ) : (
                <Ionicons name="camera" size={16} color={theme.onTint} />
              )}
            </View>
          </Pressable>

          {editing ? (
            <View style={styles.editRow}>
              <View style={styles.flex}>
                <TextField value={name} onChangeText={setName} autoFocus maxLength={40} onSubmitEditing={saveName} />
              </View>
              <Button title="Salvar" size="sm" onPress={saveName} loading={saving} />
            </View>
          ) : (
            <Pressable
              style={styles.nameRow}
              onPress={() => {
                setName(displayName);
                setEditing(true);
              }}>
              <ThemedText type="subtitle">{displayName}</ThemedText>
              <Ionicons name="pencil" size={16} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>

        <ProfileStats userId={userId} />

        <View style={[styles.section, card]}>
          <ThemedText type="smallBold">Tema</ThemedText>
          <ThemePicker />
        </View>

        <View style={[styles.section, card]}>
          <ThemedText type="smallBold">Notificações</ThemedText>
          {push.status === 'denied' && (
            <Pressable
              onPress={push.openSettings}
              disabled={Platform.OS === 'web'}
              style={[styles.warning, { borderColor: theme.danger }]}>
              <Ionicons name="notifications-off" size={18} color={theme.danger} />
              <ThemedText type="caption" style={styles.flex}>
                {Platform.OS === 'web'
                  ? 'As notificações estão bloqueadas pra esse site. Libera nas configurações do navegador (no iPhone: Ajustes › Notificações › Tá Pago).'
                  : 'As notificações estão bloqueadas no celular. Toque aqui pra liberar nas configurações.'}
              </ThemedText>
            </Pressable>
          )}
          {push.status === 'needs-install' && (
            <View style={[styles.warning, { borderColor: theme.tint }]}>
              <Ionicons name="share-outline" size={18} color={theme.tint} />
              <ThemedText type="caption" style={styles.flex}>
                Pra receber notificação no iPhone, põe o Tá Pago na Tela de Início: no Safari, toca em Compartilhar e
                depois em “Adicionar à Tela de Início”. Aí é só abrir por lá e ativar aqui.
              </ThemedText>
            </View>
          )}
          {push.status === 'unavailable' && (
            <ThemedText type="caption" themeColor="textSecondary">
              {Platform.OS === 'web'
                ? 'Esse navegador não recebe notificações. No iPhone precisa do iOS 16.4 ou mais novo.'
                : 'Notificações só funcionam no app instalado pelo APK.'}
            </ThemedText>
          )}
          {Platform.OS === 'web' && push.status === 'undetermined' && (
            <Button title="Ativar notificações" icon="notifications" size="sm" onPress={enableNotifications} />
          )}
          <SwitchRow
            title="Atividade da galera"
            subtitle="Treinos pagos, comentários, chat e cobranças"
            value={profile?.notify_activity ?? true}
            onChange={(v) => togglePreference('notify_activity', v)}
          />
          <SwitchRow
            title="Lembrete às 20h"
            subtitle="Só se o treino do dia ainda tá devendo"
            value={profile?.daily_reminder ?? true}
            onChange={(v) => togglePreference('daily_reminder', v)}
          />
        </View>

        <View style={[styles.section, card]}>
          <ThemedText type="smallBold">Conta</ThemedText>
          <MenuRow icon="key-outline" title="Trocar senha" onPress={() => router.push('/account/password')} />
          <MenuRow
            icon="trash-outline"
            title={deleting ? 'Excluindo...' : 'Excluir minha conta'}
            danger
            onPress={confirmDeleteAccount}
          />
        </View>

        <View style={[styles.section, card]}>
          <ThemedText type="smallBold">Sobre o app</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            Versão {Constants.expoConfig?.version ?? '?'}
            {Platform.OS === 'web' ? ' · web (atualiza sozinha)' : ''}
            {Updates.updateId ? ` · atualização ${Updates.updateId.slice(0, 8)}` : ''}
            {Updates.channel ? ` · canal ${Updates.channel}` : ''}
          </ThemedText>
          {Platform.OS !== 'web' && (
            <Button
              title="Procurar atualização"
              icon="refresh"
              variant="secondary"
              size="sm"
              onPress={checkUpdate}
              loading={checkingUpdate}
            />
          )}
        </View>

        <Button title="Sair da conta" variant="danger" icon="log-out-outline" onPress={confirmSignOut} />
      </ScrollView>
      <StatusBarScrim />
    </>
  );
}

function SwitchRow({
  title,
  subtitle,
  value,
  onChange,
}: {
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.switchRow}>
      <View style={styles.flex}>
        <ThemedText type="small">{title}</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {subtitle}
        </ThemedText>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: theme.tint, false: theme.backgroundSelected }}
        thumbColor={theme.onTint}
      />
    </View>
  );
}

function MenuRow({
  icon,
  title,
  onPress,
  danger,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  onPress: () => void;
  danger?: boolean;
}): ReactNode {
  const theme = useTheme();
  const color = danger ? theme.danger : theme.text;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.menuRow}>
      <Ionicons name={icon} size={20} color={color} />
      <ThemedText type="small" style={[styles.flex, { color }]}>
        {title}
      </ThemedText>
      <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  identity: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  halo: {
    position: 'absolute',
    top: -70,
    width: 260,
    height: 260,
    alignSelf: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    alignSelf: 'stretch',
  },
  flex: {
    flex: 1,
  },
  section: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.one,
  },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.two,
  },
});
