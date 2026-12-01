import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionTile } from '@/components/action-tile';
import { Avatar } from '@/components/avatar';
import { ChallengeCard } from '@/components/challenge-card';
import { EmptyState } from '@/components/empty-state';
import { RecentActivity } from '@/components/recent-activity';
import { StatusBarScrim } from '@/components/status-bar-scrim';
import { ThemedText } from '@/components/themed-text';
import { TodayCard } from '@/components/today-card';
import { WeekCard } from '@/components/week-card';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useRealtime } from '@/hooks/use-realtime';
import { useTheme } from '@/hooks/use-theme';
import {
  cancelRestDay,
  fetchFeed,
  fetchMyChallenges,
  fetchMyStats,
  fetchRestDays,
  fetchWeekSummary,
  friendlyError,
  takeRestDay,
  type WeekSummary,
} from '@/lib/api';
import { challengeStatus, toISODate } from '@/lib/dates';
import type { ChallengeSummary, FeedItem } from '@/lib/types';
import { useSession, useUserId } from '@/providers/session';

const ORDER = { active: 0, upcoming: 1, ended: 2 } as const;
const RECENT_COUNT = 4;

/** Entrada suave das seções, uma depois da outra */
const enter = (i: number) => FadeInDown.duration(380).delay(60 * i);

export default function ChallengesScreen() {
  const userId = useUserId();
  const { profile } = useSession();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [challenges, setChallenges] = useState<ChallengeSummary[] | null>(null);
  const [dates, setDates] = useState<string[] | null>(null);
  const [restDays, setRestDays] = useState<string[]>([]);
  const [week, setWeek] = useState<WeekSummary | null>(null);
  const [recent, setRecent] = useState<FeedItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    // estatísticas e feed são extras: se falharem, o início continua funcionando
    fetchMyStats(userId)
      .then((s) => setDates(s.dates))
      .catch(() => setDates((d) => d ?? []));
    fetchFeed()
      .then((f) => setRecent(f.items.slice(0, RECENT_COUNT)))
      .catch(() => {});
    fetchRestDays(userId)
      .then(setRestDays)
      .catch(() => {});
    fetchWeekSummary()
      .then(setWeek)
      .catch(() => {});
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
  useRealtime('home', [{ table: 'challenge_members' }, { table: 'checkins' }, { table: 'rest_days' }], load);

  function confirmRest() {
    Alert.alert('Tirar folga hoje? 😴', 'Sua sequência não quebra e ninguém pode te cobrar hoje. Vale uma por semana.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Tirar folga',
        onPress: async () => {
          try {
            await takeRestDay(toISODate());
            await load();
          } catch (e) {
            Alert.alert('Não deu pra tirar folga', friendlyError(e));
          }
        },
      },
    ]);
  }

  async function cancelRest() {
    try {
      await cancelRestDay(toISODate());
      await load();
    } catch (e) {
      Alert.alert('Não deu pra cancelar', friendlyError(e));
    }
  }

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const hasActive = !!challenges?.some((c) => challengeStatus(c.start_date, c.end_date).state === 'active');
  const firstName = profile?.display_name.split(' ')[0] ?? '';

  return (
    <>
      <FlatList
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.three }]}
        data={challenges ?? []}
        keyExtractor={(c) => c.id}
        renderItem={({ item, index }) => (
          <Animated.View entering={enter(4 + index)}>
            <ChallengeCard challenge={item} />
          </Animated.View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.three }} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.tint} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Animated.View entering={enter(0)} style={styles.greeting}>
              <View style={styles.flex}>
                <ThemedText type="caption" themeColor="textSecondary" style={styles.kicker}>
                  Tá Pago
                </ThemedText>
                <ThemedText type="title">Fala{firstName ? `, ${firstName}` : ''} 👊</ThemedText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Abrir meu perfil"
                onPress={() => router.push('/profile')}>
                <Avatar name={profile?.display_name ?? ''} path={profile?.avatar_path} size={46} ring={theme.tint} />
              </Pressable>
            </Animated.View>

            <Animated.View entering={enter(1)}>
              <TodayCard
                dates={dates}
                restDays={restDays}
                canCheckIn={hasActive}
                onCheckIn={() => router.push('/checkin/new')}
                onRest={confirmRest}
                onCancelRest={cancelRest}
              />
            </Animated.View>

            <Animated.View entering={enter(2)} style={styles.actions}>
              <ActionTile
                icon="add"
                title="Criar desafio"
                subtitle="Chama a galera"
                onPress={() => router.push('/challenge/new')}
              />
              <ActionTile
                icon="key"
                title="Entrar"
                subtitle="Tenho um código"
                onPress={() => router.push('/challenge/join')}
              />
            </Animated.View>

            {error && (
              <ThemedText type="small" themeColor="danger">
                {error}
              </ThemedText>
            )}
            {!!challenges?.length && (
              <Animated.View entering={enter(3)} style={styles.sectionTitle}>
                <ThemedText type="heading">Seus desafios</ThemedText>
                <View style={[styles.count, { backgroundColor: theme.tintSoft }]}>
                  <ThemedText type="caption" themeColor="tint" style={styles.countText}>
                    {challenges.length}
                  </ThemedText>
                </View>
              </Animated.View>
            )}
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
        ListFooterComponent={
          <>
            {week && <WeekCard summary={week} userId={userId} />}
            <RecentActivity items={recent} userId={userId} />
          </>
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
  greeting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  kicker: {
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    fontWeight: 700,
  },
  flex: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two + 2,
  },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  count: {
    minWidth: 22,
    height: 22,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  countText: {
    fontWeight: 800,
  },
  loading: {
    marginTop: Spacing.six,
  },
});
