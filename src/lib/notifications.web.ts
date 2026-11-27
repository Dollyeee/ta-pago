// Versão web (iPhone e navegador) de notifications.ts: Web Push com o service worker public/sw.js.
// Mesma interface do app nativo; o envio sai do banco pela Edge Function web-push.
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { registerWebPush, unregisterWebPush } from '@/lib/api';

export type PushStatus = 'granted' | 'undetermined' | 'denied' | 'unavailable' | 'needs-install';

// Guarda a assinatura deste navegador pra conseguir desregistrar ao sair da conta
const ENDPOINT_KEY = 'bora-treinar.web-push';
// rota pedida antes do app carregar (gravada pelo public/index.html)
const PENDING_ROUTE_KEY = 'ta-pago.rota';
const VAPID_PUBLIC_KEY = process.env.EXPO_PUBLIC_WEB_PUSH_PUBLIC_KEY ?? '';
// subpasta do site no GitHub Pages ('' no servidor de desenvolvimento)
const BASE = process.env.EXPO_BASE_URL ?? '';

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Aberto pela Tela de Início (e não numa aba do navegador) */
export function isInstalledWebApp() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function supported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!VAPID_PUBLIC_KEY;
}

function currentStatus(): PushStatus {
  // No iPhone o Web Push só existe com o app na Tela de Início (iOS 16.4 ou mais novo)
  if (!supported()) return isIos() && !isInstalledWebApp() ? 'needs-install' : 'unavailable';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.permission === 'denied' ? 'denied' : 'undetermined';
}

let registration: Promise<ServiceWorkerRegistration> | null = null;
function serviceWorker() {
  registration ??= navigator.serviceWorker
    .register(`${BASE}/sw.js`, { scope: `${BASE}/` })
    .then(() => navigator.serviceWorker.ready);
  return registration;
}

function base64UrlToBytes(value: string) {
  const base64 = (value + '='.repeat((4 - (value.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

function sameKey(a: ArrayBuffer | null, b: Uint8Array) {
  if (!a || a.byteLength !== b.length) return false;
  const bytes = new Uint8Array(a);
  return bytes.every((value, i) => value === b[i]);
}

/** Pede permissão (se `ask`) e registra a assinatura deste navegador pro usuário logado */
export async function enablePush(ask: boolean): Promise<PushStatus> {
  const status = currentStatus();
  if (status !== 'granted' && status !== 'undetermined') return status;
  if (status === 'undetermined') {
    if (!ask) return status;
    // Tem que ser a primeira coisa depois do toque: o Safari só mostra o pedido dentro do gesto
    const result = await Notification.requestPermission();
    if (result !== 'granted') return result === 'denied' ? 'denied' : 'undetermined';
  }

  const key = base64UrlToBytes(VAPID_PUBLIC_KEY);
  const { pushManager } = await serviceWorker();
  let subscription = await pushManager.getSubscription();
  if (subscription && !sameKey(subscription.options.applicationServerKey, key)) {
    // chave VAPID trocou: a assinatura antiga não serve mais
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });

  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error('O navegador não devolveu a assinatura de notificação.');
  await registerWebPush(endpoint, keys.p256dh, keys.auth);
  try {
    localStorage.setItem(ENDPOINT_KEY, endpoint);
  } catch {
    // sem armazenamento: só não vai conseguir desregistrar depois
  }
  return 'granted';
}

/** Para de mandar notificações pra este navegador (ao sair ou excluir a conta) */
export async function disablePush() {
  if (!supported()) return;
  try {
    const endpoint = localStorage.getItem(ENDPOINT_KEY);
    if (endpoint) await unregisterWebPush(endpoint);
    localStorage.removeItem(ENDPOINT_KEY);
    const current = await navigator.serviceWorker.getRegistration(`${BASE}/`);
    await (await current?.pushManager.getSubscription())?.unsubscribe();
  } catch {
    // sem internet: a assinatura fica órfã e some quando o serviço de push recusar
  }
}

/** Status da permissão (atualiza quando o app volta pro primeiro plano) + ações pro Perfil */
export function usePushStatus() {
  const [status, setStatus] = useState<PushStatus>(currentStatus);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setStatus(currentStatus());
    });
    return () => subscription.remove();
  }, []);

  return {
    status,
    // sem await antes do enablePush: o pedido de permissão precisa sair no mesmo toque
    enable: () => enablePush(true).then(setStatus),
    disable: disablePush,
    // navegador não tem atalho pras configurações; o Perfil explica onde liberar
    openSettings: () => {},
  };
}

/**
 * Com alguém logado: mantém a assinatura deste navegador registrada (sem pedir permissão, que no
 * iPhone só pode sair de um toque) e abre a tela certa quando a pessoa toca numa notificação.
 */
export function usePushController(userId: string | null) {
  const router = useRouter();

  useEffect(() => {
    if (!userId) return;
    enablePush(false).catch(() => {});

    // Abriu por uma notificação ou link direto (?__p=, ver public/index.html): enquanto a sessão
    // carrega o app passa pela tela de entrar e cai no início, então volta pra rota pedida
    let pending: string | null = null;
    try {
      pending = sessionStorage.getItem(PENDING_ROUTE_KEY);
      sessionStorage.removeItem(PENDING_ROUTE_KEY);
    } catch {
      // sem sessionStorage: abre no início mesmo
    }
    if (!pending?.startsWith('/') || pending === '/') return;
    const route = pending;
    const timer = setTimeout(() => {
      const here = location.pathname.slice(BASE.length) || '/';
      if (here !== route.split('?')[0]) router.push(route as Href);
    }, 150);
    return () => clearTimeout(timer);
  }, [userId, router]);

  useEffect(() => {
    if (!supported()) return;
    function onMessage(event: MessageEvent) {
      const url = event.data?.url;
      if (event.data?.type === 'open' && typeof url === 'string' && url.startsWith('/')) router.push(url as Href);
    }
    navigator.serviceWorker.addEventListener('message', onMessage);
    // registra o service worker já na abertura, pra ele receber os toques nas notificações
    serviceWorker().catch(() => {});
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [router]);
}
