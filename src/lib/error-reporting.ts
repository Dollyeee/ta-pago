// Manda os erros do app pra tabela app_errors do Supabase (ver supabase/updates/004-v1.2.sql).
// Só no app publicado: em desenvolvimento os erros já aparecem na tela.
// Pra ler: select created_at, message, context from app_errors order by created_at desc;
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

import { reportAppError } from '@/lib/api';

const sent = new Set<string>();

export function reportError(error: unknown, extra: Record<string, unknown> = {}) {
  if (__DEV__) return;
  const err = error instanceof Error ? error : new Error(typeof error === 'string' ? error : JSON.stringify(error));
  // "Script error." é o navegador escondendo um erro de script de fora (extensão etc.): não ajuda em nada
  if (err.message === 'Script error.') return;
  // o mesmo erro só vai uma vez por sessão
  const key = err.message.slice(0, 200);
  if (sent.has(key)) return;
  sent.add(key);
  const context = {
    platform: Platform.OS,
    version: Constants.expoConfig?.version ?? null,
    update: Updates.updateId ?? null,
    route: Platform.OS === 'web' ? globalThis.location?.pathname : undefined,
    ...extra,
  };
  reportAppError(err.message, err.stack ?? null, context).catch(() => {});
}

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsLike = { getGlobalHandler(): GlobalHandler; setGlobalHandler(handler: GlobalHandler): void };
type HermesLike = {
  enablePromiseRejectionTracker?: (options: {
    allRejections: boolean;
    onUnhandled: (id: number, rejection: unknown) => void;
  }) => void;
};

let installed = false;

/** Liga a captura de erros soltos (chame uma vez, no layout raiz) */
export function installErrorReporting() {
  if (installed || __DEV__) return;
  installed = true;

  if (Platform.OS === 'web') {
    window.addEventListener('error', (event) => reportError(event.error ?? event.message, { kind: 'window' }));
    window.addEventListener('unhandledrejection', (event) => reportError(event.reason, { kind: 'promise' }));
    return;
  }

  const errorUtils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  const previous = errorUtils?.getGlobalHandler();
  errorUtils?.setGlobalHandler((error, isFatal) => {
    reportError(error, { kind: isFatal ? 'fatal' : 'global' });
    previous?.(error, isFatal);
  });

  // promessas rejeitadas sem catch (no app publicado o React Native não rastreia)
  const hermes = (globalThis as { HermesInternal?: HermesLike }).HermesInternal;
  hermes?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (_id, rejection) => reportError(rejection, { kind: 'promise' }),
  });
}
