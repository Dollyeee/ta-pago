import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { rankLabel } from '@/components/challenge-card';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useGradients, useTheme } from '@/hooks/use-theme';
import { scoringInfo } from '@/lib/activities';
import type { LeaderboardRow as Row, Scoring } from '@/lib/types';

type Props = {
  row: Row;
  scoring: Scoring;
  isMe: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
};

export function LeaderboardRow({ row, scoring, isMe, onPress, onLongPress }: Props) {
  const theme = useTheme();
  const { soft } = useGradients();
  const medal = row.points > 0 && row.rank <= 3;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: isMe ? theme.tintSoft : theme.backgroundElement,
          backgroundImage: isMe ? soft : undefined,
          borderColor: isMe ? theme.tint : theme.cardBorder,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      {medal ? (
        <ThemedText style={[styles.rank, styles.medal]}>{rankLabel(row.rank)}</ThemedText>
      ) : (
        <View style={[styles.rankBadge, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText type="caption" themeColor="textSecondary" style={styles.rankNumber}>
            {row.points > 0 ? row.rank : '–'}
          </ThemedText>
        </View>
      )}
      <Avatar name={row.display_name} path={row.avatar_path} size={40} />
      <View style={styles.info}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {row.display_name}
          {isMe ? ' (você)' : ''}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
          {row.days} {row.days === 1 ? 'dia' : 'dias'} · {row.checkins} {row.checkins === 1 ? 'treino' : 'treinos'} · {row.minutes} min
        </ThemedText>
      </View>
      <View style={styles.points}>
        <ThemedText type="subtitle" themeColor={isMe ? 'tint' : 'text'}>
          {row.points}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {scoringInfo(scoring).unit}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
  },
  rank: {
    width: 30,
    textAlign: 'center',
    fontWeight: 800,
  },
  medal: {
    fontSize: 24,
    lineHeight: 30,
  },
  rankBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNumber: {
    fontWeight: 800,
    fontSize: 13,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  points: {
    alignItems: 'flex-end',
  },
});
