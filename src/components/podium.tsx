import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useGradients, useTheme } from '@/hooks/use-theme';
import { scoringInfo } from '@/lib/activities';
import type { LeaderboardRow as Row, Scoring } from '@/lib/types';

type Props = {
  /** os três primeiros, em ordem */
  top: Row[];
  scoring: Scoring;
  userId: string;
  onOpen: (row: Row) => void;
  onLongPress?: (row: Row) => void;
};

// 2º à esquerda, 1º no meio, 3º à direita
const SLOTS = [
  { index: 1, medal: '🥈', height: 62, avatar: 58 },
  { index: 0, medal: '🥇', height: 88, avatar: 74 },
  { index: 2, medal: '🥉', height: 46, avatar: 58 },
];

/** Pódio dos três primeiros do ranking */
export function Podium({ top, scoring, userId, onOpen, onLongPress }: Props) {
  const theme = useTheme();
  const { brand } = useGradients();
  const unit = scoringInfo(scoring).unit;

  return (
    <View style={styles.podium}>
      {SLOTS.map(({ index, medal, height, avatar }) => {
        const row = top[index];
        if (!row) return <View key={index} style={styles.column} />;
        const first = index === 0;
        const me = row.user_id === userId;
        return (
          <Pressable
            key={row.user_id}
            accessibilityRole="button"
            accessibilityLabel={`${index + 1}º lugar: ${row.display_name}, ${row.points} ${unit}`}
            onPress={() => onOpen(row)}
            onLongPress={onLongPress ? () => onLongPress(row) : undefined}
            style={({ pressed }) => [styles.column, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
            {first && <ThemedText style={styles.crown}>👑</ThemedText>}
            <Avatar
              name={row.display_name}
              path={row.avatar_path}
              size={avatar}
              ring={first ? theme.tint : me ? theme.accent : theme.border}
            />
            <View style={styles.texts}>
              <ThemedText type="smallBold" numberOfLines={1} style={me && { color: theme.tint }}>
                {me ? 'Você' : row.display_name.split(' ')[0]}
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {row.points} {unit}
              </ThemedText>
            </View>
            <View
              style={[
                styles.step,
                { height },
                first
                  ? { backgroundColor: theme.tint, backgroundImage: brand, boxShadow: `0px 8px 24px -8px ${theme.glow}` }
                  : { backgroundColor: theme.backgroundSelected, borderColor: theme.cardBorder, borderWidth: 1 },
              ]}>
              <ThemedText style={styles.medal}>{medal}</ThemedText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  podium: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
    paddingTop: Spacing.three,
  },
  column: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  crown: {
    fontSize: 22,
    lineHeight: 26,
    marginBottom: -6,
  },
  texts: {
    alignItems: 'center',
    gap: 1,
    maxWidth: '100%',
  },
  step: {
    alignSelf: 'stretch',
    borderTopLeftRadius: Radius.md,
    borderTopRightRadius: Radius.md,
    alignItems: 'center',
    paddingTop: Spacing.two,
  },
  medal: {
    fontSize: 22,
    lineHeight: 28,
  },
});
