import type { Challenge } from '@/lib/types';

export function inviteMessage(challenge: Pick<Challenge, 'name' | 'invite_code'>) {
  return (
    `Tá devendo treino? 👀 Entra no meu desafio "${challenge.name}" no app Tá Pago.\n\n` +
    `Código de convite: ${challenge.invite_code}\n` +
    `(no app: Desafios › Entrar com código)\n\n` +
    `Ainda não tem o app? Android ou iPhone: https://dollyeee.github.io/ta-pago/`
  );
}
