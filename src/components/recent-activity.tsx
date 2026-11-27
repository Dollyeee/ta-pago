import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { activityInfo } from '@/lib/activities';
import { timeAgo } from '@/lib/dates';
import { photoUrl } from '@/lib/supabase';
import type { FeedItem } from '@/lib/types';

/** Últimos treinos da galera, no início (o feed completo fica na aba Feed) */
export function RecentActivity({ items, userId }: { items: FeedItem[]; userId: string }) {
  const theme = useTheme();
  const router = useRouter();
  if (!items.length) return null;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <ThemedText type="heading">Movimento da galera</ThemedText>
        <Pressable onPress={() => router.push('/feed')} hitSlop={8} style={styles.more}>
          <ThemedText type="caption" themeColor="tint" style={styles.bold}>
            Ver feed
          </ThemedText>
          <Ionicons name="chevron-forward" size={14} color={theme.tint} />
        </Pressable>
      </View>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.cardBorder }]}>
        {items.map((item, i) => {
          const activity = activityInfo(item.activity);
          const photo = photoUrl(item.photo_path);
          const name = item.user_id === userId ? 'Você' : (item.author?.display_name.split(' ')[0] ?? 'Alguém');
          return (
            <Pressable
              key={item.id}
              onPress={() => router.push({ pathname: '/checkin/[id]', params: { id: item.id } })}
              style={({ pressed }) => [
                styles.row,
                i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
                pressed && { backgroundColor: theme.backgroundSelected },
              ]}>
              <Avatar name={item.author?.display_name ?? '?'} path={item.author?.avatar_path} size={38} />
              <View style={styles.info}>
                <ThemedText type="small" numberOfLines={1}>
                  <ThemedText type="smallBold">{name}</ThemedText> pagou {item.title ? `“${item.title}”` : 'o treino'}
                </ThemedText>
                <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                  {activity.emoji} {activity.label} · {item.duration_minutes} min · {timeAgo(item.created_at)}
                </ThemedText>
              </View>
              {photo && <Image source={{ uri: photo }} style={styles.thumb} contentFit="cover" transition={150} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
    marginTop: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  bold: {
    fontWeight: 700,
    fontSize: 13,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
  },
});
