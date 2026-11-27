import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { activityInfo, REACTION_EMOJIS } from '@/lib/activities';
import { timeAgo } from '@/lib/dates';
import { photoUrl } from '@/lib/supabase';
import type { FeedItem, Reaction } from '@/lib/types';

type Props = {
  item: FeedItem;
  userId: string;
  onToggleReaction: (item: FeedItem, emoji: string) => void;
  showChallenge?: boolean;
  /** na tela de detalhe o card não é clicável e mostra o texto inteiro */
  expanded?: boolean;
};

export function CheckinCard({ item, userId, onToggleReaction, showChallenge, expanded }: Props) {
  const router = useRouter();
  const theme = useTheme();
  const activity = activityInfo(item.activity);
  const photo = photoUrl(item.photo_path);
  const authorName = item.author?.display_name ?? 'Alguém';

  const open = () => router.push({ pathname: '/checkin/[id]', params: { id: item.id } });
  const tags = (
    <>
      <Text style={[styles.tag, { backgroundColor: photo ? `${theme.background}D9` : theme.tintSoft, color: theme.tint }]}>
        {activity.emoji} {activity.label}
      </Text>
      {!!item.duration_minutes && (
        <Text style={[styles.tag, { backgroundColor: photo ? `${theme.background}D9` : theme.backgroundSelected, color: theme.text }]}>
          ⏱ {item.duration_minutes} min
        </Text>
      )}
    </>
  );

  return (
    <Pressable
      disabled={expanded}
      onPress={open}
      style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.cardBorder }]}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Perfil de ${authorName}`}
        onPress={() => router.push({ pathname: '/user/[id]', params: { id: item.user_id } })}
        style={styles.header}>
        <Avatar name={authorName} path={item.author?.avatar_path} size={38} />
        <View style={styles.headerText}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {authorName}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
            {timeAgo(item.created_at)}
            {showChallenge && item.challenge_names.length > 0 && ` · ${item.challenge_names.join(', ')}`}
          </ThemedText>
        </View>
      </Pressable>

      {photo && (
        <View>
          <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" transition={200} />
          {/* a foto se funde no cartão e os selos ficam por cima dela */}
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundImage: `linear-gradient(0deg, ${theme.backgroundElement} 0%, transparent 30%)` },
            ]}
          />
          <View style={[styles.tags, styles.tagsOnPhoto]}>{tags}</View>
        </View>
      )}

      <View style={styles.body}>
        {!photo && <View style={styles.tags}>{tags}</View>}
        {!!item.title && <ThemedText type="heading">{item.title}</ThemedText>}
        {!!item.description && (
          <ThemedText type="small" numberOfLines={expanded ? undefined : 3}>
            {item.description}
          </ThemedText>
        )}
      </View>

      <View style={styles.footer}>
        <ReactionBar
          reactions={item.reactions}
          userId={userId}
          onToggle={(emoji) => onToggleReaction(item, emoji)}
        />
        {!expanded && (
          <Pressable onPress={open} hitSlop={8} style={styles.comments}>
            <Ionicons name="chatbubble-outline" size={18} color={theme.textSecondary} />
            <ThemedText type="smallBold" themeColor="textSecondary">
              {item.comment_count}
            </ThemedText>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
}

export function ReactionBar({
  reactions,
  userId,
  onToggle,
}: {
  reactions: Reaction[];
  userId: string;
  onToggle: (emoji: string) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.reactions}>
      {REACTION_EMOJIS.map((emoji) => {
        const count = reactions.filter((r) => r.emoji === emoji).length;
        const mine = reactions.some((r) => r.emoji === emoji && r.user_id === userId);
        return (
          <Pressable
            key={emoji}
            accessibilityRole="button"
            accessibilityLabel={`Reagir com ${emoji}`}
            accessibilityState={{ selected: mine }}
            onPress={() => onToggle(emoji)}
            hitSlop={4}
            style={({ pressed }) => [
              styles.reaction,
              {
                backgroundColor: mine ? theme.tintSoft : theme.backgroundSelected,
                borderColor: mine ? theme.tint : 'transparent',
                transform: [{ scale: pressed ? 0.92 : 1 }],
              },
            ]}>
            <Text style={styles.reactionEmoji}>{emoji}</Text>
            {count > 0 && (
              <Text style={[styles.reactionCount, { color: mine ? theme.tint : theme.textSecondary }]}>
                {count}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Aplica (ou desfaz) uma reação localmente, antes do servidor responder */
export function withToggledReaction<T extends Pick<FeedItem, 'id' | 'reactions'>>(
  items: T[],
  checkinId: string,
  userId: string,
  emoji: string
): T[] {
  return items.map((it) => {
    if (it.id !== checkinId) return it;
    const mine = it.reactions.some((r) => r.emoji === emoji && r.user_id === userId);
    return {
      ...it,
      reactions: mine
        ? it.reactions.filter((r) => !(r.emoji === emoji && r.user_id === userId))
        : [...it.reactions, { emoji, user_id: userId }],
    };
  });
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
    padding: Spacing.three,
    paddingBottom: Spacing.two + Spacing.one,
  },
  headerText: {
    flex: 1,
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 5,
  },
  body: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  tagsOnPhoto: {
    position: 'absolute',
    left: Spacing.three,
    bottom: Spacing.two,
  },
  tag: {
    fontSize: 13,
    fontWeight: 700,
    paddingHorizontal: Spacing.two + Spacing.one,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.three,
  },
  comments: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  reactions: {
    flexDirection: 'row',
    gap: Spacing.two - 2,
  },
  reaction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: Spacing.two + 2,
    height: 34,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
  },
  reactionEmoji: {
    fontSize: 16,
  },
  reactionCount: {
    fontSize: 13,
    fontWeight: 700,
  },
});
