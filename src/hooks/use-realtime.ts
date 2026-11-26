import { useEffect, useEffectEvent } from 'react';

import { supabase } from '@/lib/supabase';

export type RealtimeSubscription = { table: string; filter?: string };

/**
 * Escuta INSERT/UPDATE/DELETE nas tabelas indicadas e chama `onChange`
 * (agrupando rajadas de eventos em uma chamada só). O RLS do Supabase garante
 * que só chegam eventos de linhas que o usuário pode ver.
 *
 * O servidor só começa a mandar eventos alguns segundos depois do canal
 * conectar (mensagem "Subscribed to PostgreSQL"). Isso acontece ao abrir a tela
 * e toda vez que o canal reconecta (ex.: app voltou do segundo plano), então
 * nesse momento recarregamos uma vez pra pegar o que mudou no intervalo.
 */
export function useRealtime(
  name: string,
  subscriptions: RealtimeSubscription[],
  onChange: () => void,
  enabled = true
) {
  const handleChange = useEffectEvent(onChange);
  const key = JSON.stringify(subscriptions);

  useEffect(() => {
    if (!enabled) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => handleChange(), 300);
    };

    const channel = supabase.channel(`${name}-${Math.random().toString(36).slice(2)}`);
    for (const sub of JSON.parse(key) as RealtimeSubscription[]) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: sub.table, filter: sub.filter },
        schedule
      );
    }
    channel.on('system', {}, (payload: { extension?: string; status?: string }) => {
      if (payload.extension === 'postgres_changes' && payload.status === 'ok') schedule();
    });
    channel.subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [name, key, enabled]);
}
