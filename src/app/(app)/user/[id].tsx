import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CheckinCard } from '@/components/checkin-card';
import { EmptyState } from '@/components/empty-state';
import { ProfileStats } from '@/components/profile-stats';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useReactionToggle } from '@/hooks/use-reaction-toggle';
import { useTheme } from '@/hooks/use-theme';
import { fetchFeed, fetchProfile } from '@/lib/api';
import type { FeedItem, Profile } from '@/lib/types';
import { useUserId } from '@/providers/session';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Perfil de um amigo: números, conquistas e treinos (dos desafios em comum) */
export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const myId = useUserId();
  const theme = useTheme();
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [feed, setFeed] = useState<FeedItem[]>([]);

  const loadFeed = useCallback(() => {
    fetchFeed({ userId: id })
      .then((page) => setFeed(page.items))
      .catch(() => {});
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      fetchProfile(id)
        .then(setProfile)
        .catch(() => setProfile((current) => current ?? null));
      loadFeed();
    }, [id, loadFeed])
  );

  const onToggleReaction = useReactionToggle(myId, setFeed, loadFeed);

  if (profile === undefined) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ScreenHeader />
        <ActivityIndicator style={styles.loading} color={theme.tint} />
      </View>
    );
  }

  if (profile === null) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ScreenHeader />
        <EmptyState emoji="🤷" title="Perfil não encontrado" message="Essa conta pode ter sido excluída." />
      </View>
    );
  }

  const since = new Date(profile.created_at);
  const isMe = profile.id === myId;

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScreenHeader title={isMe ? 'Você' : profile.display_name} />
      <FlatList
        data={feed}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.identity}>
              <Avatar name={profile.display_name} path={profile.avatar_path} size={88} />
              <ThemedText type="subtitle">{profile.display_name}</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                No Tá Pago desde {MONTHS[since.getMonth()]}/{since.getFullYear()}
              </ThemedText>
            </View>
            <ProfileStats userId={profile.id} />
            <ThemedText type="smallBold">Treinos recentes</ThemedText>
          </View>
        }
        renderItem={({ item }) => (
          <CheckinCard item={item} userId={myId} onToggleReaction={onToggleReaction} showChallenge />
        )}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.three }} />}
        ListEmptyComponent={
          <ThemedText type="caption" themeColor="textSecondary">
            Nenhum treino nos desafios que vocês têm em comum.
          </ThemedText>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  loading: {
    marginTop: Spacing.six,
  },
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.six,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: {
    gap: Spacing.four,
    marginBottom: Spacing.three,
  },
  identity: {
    alignItems: 'center',
    gap: Spacing.two,
  },
});
