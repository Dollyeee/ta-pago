import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ChallengeCard } from '@/components/challenge-card';
import { EmptyState } from '@/components/empty-state';
import { StatusBarScrim } from '@/components/status-bar-scrim';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useRealtime } from '@/hooks/use-realtime';
import { useTheme } from '@/hooks/use-theme';
import { fetchMyChallenges, friendlyError } from '@/lib/api';
import { challengeStatus } from '@/lib/dates';
import type { ChallengeSummary } from '@/lib/types';
import { useSession, useUserId } from '@/providers/session';

const ORDER = { active: 0, upcoming: 1, ended: 2 } as const;

export default function ChallengesScreen() {
  const userId = useUserId();
  const { profile } = useSession();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [challenges, setChallenges] = useState<ChallengeSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await fetchMyChallenges(userId);
      list.sort(
        (a, b) =>
          ORDER[challengeStatus(a.start_date, a.end_date).state] -
            ORDER[challengeStatus(b.start_date, b.end_date).state] || a.end_date.localeCompare(b.end_date)
      );
      setChallenges(list);
      setError(null);
    } catch (e) {
      setError(friendlyError(e));
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  useRealtime('home', [{ table: 'challenge_members' }, { table: 'checkins' }], load);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const hasActive = challenges?.some((c) => challengeStatus(c.start_date, c.end_date).state === 'active');
  const firstName = profile?.display_name.split(' ')[0] ?? '';

  return (
    <>
      <FlatList
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.four }]}
        data={challenges ?? []}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <ChallengeCard challenge={item} />}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.three }} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.tint} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <View>
              <ThemedText type="title">Fala{firstName ? `, ${firstName}` : ''} 👊</ThemedText>
              <ThemedText themeColor="textSecondary">Hoje já tá pago ou vai deixar pra amanhã? 👀</ThemedText>
            </View>

            {hasActive && (
              <Button title="Pagar o treino" icon="checkmark-circle" onPress={() => router.push('/checkin/new')} />
            )}

            <View style={styles.actions}>
              <Button
                title="Criar desafio"
                icon="add"
                variant="secondary"
                size="sm"
                style={styles.flex}
                onPress={() => router.push('/challenge/new')}
              />
              <Button
                title="Entrar com código"
                icon="key"
                variant="secondary"
                size="sm"
                style={styles.flex}
                onPress={() => router.push('/challenge/join')}
              />
            </View>

            {error && (
              <ThemedText type="small" themeColor="danger">
                {error}
              </ThemedText>
            )}
            {!!challenges?.length && <ThemedText type="subtitle">Seus desafios</ThemedText>}
          </View>
        }
        ListEmptyComponent={
          challenges === null ? (
            error ? undefined : (
              <ActivityIndicator style={styles.loading} color={theme.tint} />
            )
          ) : (
            <EmptyState
              emoji="🏆"
              title="Nada aqui ainda"
              message="Cria um desafio e chama os parça, ou entra num com o código que te mandaram."
            />
          )
        }
      />
      <StatusBarScrim />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.five,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: {
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  loading: {
    marginTop: Spacing.six,
  },
});
