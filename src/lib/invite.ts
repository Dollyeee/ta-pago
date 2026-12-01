import type { Challenge } from '@/lib/types';

/** Página do site que abre o app (ou o web app no iPhone) já entrando no desafio */
export function inviteLink(code: string) {
  return `https://dollyeee.github.io/ta-pago/convite/?c=${code}`;
}

export function inviteMessage(challenge: Pick<Challenge, 'name' | 'invite_code'>) {
  return (
    `Tá devendo treino? 👀 Entra no meu desafio "${challenge.name}" no Tá Pago:\n` +
    `${inviteLink(challenge.invite_code)}\n\n` +
    `(Já tem o app? Desafios › Entrar › código ${challenge.invite_code})`
  );
}
