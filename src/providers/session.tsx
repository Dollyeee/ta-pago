import type { Session } from '@supabase/supabase-js';
import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from 'react';

import { fetchProfile } from '@/lib/api';
import { disablePush } from '@/lib/notifications';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

type SessionContextValue = {
  session: Session | null;
  userId: string | null;
  profile: Profile | null;
  isLoading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession precisa estar dentro de <SessionProvider>');
  return value;
}

/** Atalho pra telas que só existem com usuário logado */
export function useUserId(): string {
  const { userId } = useSession();
  if (!userId) throw new Error('Usuário não está logado');
  return userId;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  // guarda de quem é o perfil, pra nunca mostrar o perfil antigo depois de trocar de conta
  const [loadedProfile, setLoadedProfile] = useState<{ userId: string; profile: Profile | null } | null>(null);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const userId = session?.user.id ?? null;
  const profile = userId && loadedProfile?.userId === userId ? loadedProfile.profile : null;

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .finally(() => setIsLoading(false));

    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!userId) return;
    try {
      const fresh = await fetchProfile(userId);
      setLoadedProfile({ userId, profile: fresh });
    } catch {
      // sem internet: mantém o perfil que já estava carregado
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    fetchProfile(userId)
      .then((fresh) => setLoadedProfile({ userId, profile: fresh }))
      .catch(() => {});
  }, [userId]);

  const signOut = useCallback(async () => {
    // tira o celular da lista de push antes de perder a sessão
    await disablePush();
    await supabase.auth.signOut();
  }, []);

  return (
    <SessionContext value={{ session, userId, profile, isLoading, refreshProfile, signOut }}>
      {children}
    </SessionContext>
  );
}
