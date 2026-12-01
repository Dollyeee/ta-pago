// Convite aberto por quem ainda não entrou na conta: guarda o código até o login e depois
// abre a tela de entrar no desafio com ele (link: boratreinar://convite/ABC123 ou .../app/convite/ABC123)
import 'expo-sqlite/localStorage/install';

import { useRouter } from 'expo-router';
import { useEffect } from 'react';

const KEY = 'ta-pago.convite';

export function savePendingInvite(code: string) {
  try {
    localStorage.setItem(KEY, code);
  } catch {
    // sem armazenamento: a pessoa digita o código depois
  }
}

export function peekPendingInvite(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function takePendingInvite(): string | null {
  const code = peekPendingInvite();
  if (code) {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // idem
    }
  }
  return code;
}

/** Logou com um convite pendente: vai pra tela de entrar no desafio */
export function usePendingInvite(loggedIn: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!loggedIn) return;
    const code = takePendingInvite();
    if (!code) return;
    // espera a navegação do login terminar (senão ela passa por cima)
    const timer = setTimeout(() => router.push({ pathname: '/challenge/join', params: { code } }), 300);
    return () => clearTimeout(timer);
  }, [loggedIn, router]);
}
