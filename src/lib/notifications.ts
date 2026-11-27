import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { registerPushToken, unregisterPushToken } from '@/lib/api';

// Guarda o token deste celular pra conseguir desregistrar ao sair da conta
const TOKEN_KEY = 'bora-treinar.push-token';

/** Push remoto não existe no Expo Go (Android) nem na web */
const pushUnavailable = isRunningInExpoGo() || Platform.OS === 'web';

if (!pushUnavailable) {
  // Notificação chegando com o app aberto: mostra o banner mesmo assim
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** 'needs-install' só acontece no web app (iPhone sem o app na Tela de Início); ver notifications.web.ts */
export type PushStatus = 'granted' | 'undetermined' | 'denied' | 'unavailable' | 'needs-install';

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  // o servidor manda channelId "default"; no Android 13+ o pedido de permissão só aparece depois de existir um canal
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Atividade da galera',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 120, 200],
    lightColor: '#9D4DFF',
  });
}

async function currentStatus(): Promise<PushStatus> {
  if (pushUnavailable) return 'unavailable';
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return 'granted';
  return canAskAgain ? 'undetermined' : 'denied';
}

/** Pede permissão (se `ask`) e registra o token deste celular pro usuário logado */
export async function enablePush(ask: boolean): Promise<PushStatus> {
  if (pushUnavailable) return 'unavailable';
  await ensureChannel();
  let status = await currentStatus();
  if (status === 'undetermined' && ask) {
    await Notifications.requestPermissionsAsync();
    status = await currentStatus();
  }
  if (status !== 'granted') return status;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await registerPushToken(token);
  try {
    globalThis.localStorage?.setItem(TOKEN_KEY, token);
  } catch {
    // sem armazenamento: só não vai conseguir desregistrar depois
  }
  return 'granted';
}

/** Para de mandar notificações pra este celular (ao sair ou excluir a conta) */
export async function disablePush() {
  if (pushUnavailable) return;
  try {
    const token = globalThis.localStorage?.getItem(TOKEN_KEY);
    if (!token) return;
    await unregisterPushToken(token);
    globalThis.localStorage?.removeItem(TOKEN_KEY);
  } catch {
    // sem internet: o token fica órfão e a Expo avisa que o aparelho não está mais registrado
  }
}

/** Status da permissão (atualiza quando o app volta pro primeiro plano) + ações pro Perfil */
export function usePushStatus() {
  const [status, setStatus] = useState<PushStatus>('undetermined');

  useEffect(() => {
    currentStatus()
      .then(setStatus)
      .catch(() => {});
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active')
        currentStatus()
          .then(setStatus)
          .catch(() => {});
    });
    return () => subscription.remove();
  }, []);

  return {
    status,
    enable: async () => setStatus(await enablePush(true)),
    disable: disablePush,
    openSettings: () => Linking.openSettings(),
  };
}

/**
 * Com alguém logado: registra o celular pra receber push (pede permissão na primeira vez)
 * e abre a tela certa quando a pessoa toca numa notificação.
 */
export function usePushController(userId: string | null) {
  const router = useRouter();

  useEffect(() => {
    if (!userId || pushUnavailable) return;
    enablePush(true).catch(() => {});
  }, [userId]);

  useEffect(() => {
    if (!userId || pushUnavailable) return;

    function open(notification: Notifications.Notification) {
      const url = notification.request.content.data?.url;
      if (typeof url === 'string' && url.startsWith('/')) router.push(url as Href);
    }

    // app foi aberto tocando na notificação
    const last = Notifications.getLastNotificationResponse();
    if (last) {
      open(last.notification);
      Notifications.clearLastNotificationResponse();
    }
    const subscription = Notifications.addNotificationResponseReceivedListener((response) =>
      open(response.notification)
    );
    return () => subscription.remove();
  }, [userId, router]);
}
