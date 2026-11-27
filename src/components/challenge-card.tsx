import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { scoringInfo } from '@/lib/activities';
import { challengeStatus, formatRange, statusLabel } from '@/lib/dates';
import type { ChallengeSummary } from '@/lib/types';

const MEDALS = ['🥇', '🥈', '🥉'];

export function rankLabel(rank: number) {
  return MEDALS[rank - 1] ?? `${rank}º`;
}

export function ChallengeCard({ challenge }: { challenge: ChallengeSummary }) {
  const router = useRouter();
  const theme = useTheme();
  const status = challengeStatus(challenge.start_date, challenge.end_date);
  const ended = status.state === 'ended';
  const unit = scoringInfo(challenge.scoring).unit;
  const dot = { active: theme.success, upcoming: theme.accent, ended: theme.textSecondary }[status.state];

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: challenge.id } })}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.cardBorder,
          opacity: ended ? 0.75 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}>
      <View style={styles.top}>
        <View style={[styles.status, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <View style={[styles.dot, { backgroundColor: dot }]} />
          <ThemedText type="caption">{statusLabel(status)}</ThemedText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
      </View>

      <View style={styles.titles}>
        <ThemedText type="heading" style={styles.name} numberOfLines={1}>
          {challenge.name}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {formatRange(challenge.start_date, challenge.end_date)} · pontua por {scoringInfo(challenge.scoring).label.toLowerCase()}
        </ThemedText>
      </View>

      <View style={[styles.stats, { borderColor: theme.border }]}>
        <Stat
          value={challenge.my_rank ? rankLabel(challenge.my_rank) : '–'}
          label={challenge.my_rank ? 'sua posição' : 'sem pontos'}
        />
        <View style={[styles.divider, { backgroundColor: theme.border }]} />
        <Stat value={String(challenge.my_points)} label={unit} />
        <View style={[styles.divider, { backgroundColor: theme.border }]} />
        <Stat value={String(challenge.member_count)} label="na galera" />
      </View>

      {status.state === 'active' && (
        <View style={styles.progress}>
          <ProgressBar value={status.progress} style={styles.flex} />
          <ThemedText type="caption" themeColor="textSecondary">
            {Math.round(status.progress * 100)}%
          </ThemedText>
        </View>
      )}
    </Pressable>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <ThemedText type="subtitle" style={styles.statValue}>
        {value}
      </ThemedText>
      <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg + 2,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  titles: {
    gap: 2,
  },
  name: {
    fontSize: 19,
    lineHeight: 24,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.two + 2,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  statValue: {
    fontSize: 20,
    lineHeight: 26,
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
  },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
