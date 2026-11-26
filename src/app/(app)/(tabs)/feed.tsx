import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { CheckinCard } from '@/components/checkin-card';
import { EmptyState } from '@/components/empty-state';
import { StatusBarScrim } from '@/components/status-bar-scrim';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useReactionToggle } from '@/hooks/use-reaction-toggle';
import { useRealtime } from '@/hooks/use-realtime';
import { useTheme } from '@/hooks/use-theme';
import { fetchFeed, friendlyError } from '@/lib/api';
import type { FeedItem } from '@/lib/types';
import { useUserId } from '@/providers/session';

export default function FeedScreen() {
  const userId = useUserId();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const page = await fetchFeed();
      setItems(page.items);
      setCursor(page.cursor);
      setError(null);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setLoaded(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  useRealtime('feed', [{ table: 'checkins' }, { table: 'comments' }, { table: 'reactions' }], load);

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchFeed({ before: cursor });
      setItems((current) => {
        const seen = new Set(current.map((i) => i.batch_id ?? i.id));
        return [...current, ...page.items.filter((i) => !seen.has(i.batch_id ?? i.id))];
      });
      setCursor(page.cursor);
    } catch {
      // tenta de novo no próximo scroll
    } finally {
      setLoadingMore(false);
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const onToggleReaction = useReactionToggle(userId, setItems, load);

  return (
    <>
      <FlatList
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.four }]}
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <CheckinCard item={item} userId={userId} onToggleReaction={onToggleReaction} showChallenge />
        )}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.three }} />}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.tint} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.flex}>
              <ThemedText type="title">Feed</ThemedText>
              <ThemedText themeColor="textSecondary">Quem pagou o treino, na hora 🔥</ThemedText>
            </View>
            <Button title="Pagar" icon="checkmark" size="sm" onPress={() => router.push('/checkin/new')} />
          </View>
        }
        ListEmptyComponent={
          !loaded ? (
            <ActivityIndicator style={styles.loading} color={theme.tint} />
          ) : error ? (
            <EmptyState emoji="📡" title="Deu ruim pra carregar" message={error} />
          ) : (
            <EmptyState
              emoji="🏃"
              title="Feed parado"
              message="Quando alguém pagar o treino, aparece aqui na hora."
            />
          )
        }
        ListFooterComponent={loadingMore ? <ActivityIndicator style={styles.more} color={theme.tint} /> : undefined}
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginBottom: Spacing.four,
  },
  flex: {
    flex: 1,
  },
  loading: {
    marginTop: Spacing.six,
  },
  more: {
    marginVertical: Spacing.four,
  },
});
