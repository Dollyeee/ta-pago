import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { LeaderboardRow as Row } from '@/lib/types';

type Props = {
  members: Row[];
  /** user_ids de quem já fez check-in hoje */
  trained: Set<string>;
  userId: string;
  onOpen: (row: Row) => void;
  onNudge: (row: Row) => void;
};

/** "Quem treinou hoje": quem falta aparece apagado e dá pra cutucar */
export function TodayBar({ members, trained, userId, onOpen, onNudge }: Props) {
  const theme = useTheme();
  const done = members.filter((m) => trained.has(m.user_id));
  const missing = members.filter((m) => !trained.has(m.user_id));
  const canNudgeSomeone = missing.some((m) => m.user_id !== userId);

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.cardBorder }]}>
      <View style={styles.header}>
        <ThemedText type="smallBold">Hoje</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {done.length}/{members.length} já pagaram
        </ThemedText>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.people}>
        {[...done, ...missing].map((m) => {
          const ok = trained.has(m.user_id);
          const me = m.user_id === userId;
          const nudgeable = !ok && !me;
          return (
            <Pressable
              key={m.user_id}
              accessibilityRole="button"
              accessibilityLabel={nudgeable ? `Cobrar ${m.display_name}` : `Perfil de ${m.display_name}`}
              onPress={() => (nudgeable ? onNudge(m) : onOpen(m))}
              onLongPress={() => onOpen(m)}
              style={styles.person}>
              <View style={[styles.ring, { borderColor: ok ? theme.success : theme.border, opacity: ok ? 1 : 0.5 }]}>
                <Avatar name={m.display_name} path={m.avatar_path} size={44} />
              </View>
              {ok && (
                <View style={[styles.badge, { backgroundColor: theme.success, borderColor: theme.backgroundElement }]}>
                  <Ionicons name="checkmark" size={12} color={theme.background} />
                </View>
              )}
              {nudgeable && (
                <View style={[styles.badge, { backgroundColor: theme.tint, borderColor: theme.backgroundElement }]}>
                  <ThemedText style={styles.badgeEmoji}>👉</ThemedText>
                </View>
              )}
              <ThemedText type="caption" numberOfLines={1} style={styles.name}>
                {me ? 'Você' : m.display_name.split(' ')[0]}
              </ThemedText>
            </Pressable>
          );
        })}
      </ScrollView>

      {canNudgeSomeone && (
        <ThemedText type="caption" themeColor="textSecondary">
          Toca em quem tá devendo pra cobrar 👉
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  people: {
    gap: Spacing.three,
  },
  person: {
    width: 56,
    alignItems: 'center',
    gap: Spacing.one,
  },
  ring: {
    borderWidth: 2.5,
    borderRadius: 26,
    padding: 2,
  },
  badge: {
    position: 'absolute',
    top: 34,
    right: 2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeEmoji: {
    fontSize: 10,
    lineHeight: 13,
  },
  name: {
    maxWidth: 56,
  },
});
