import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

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

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: challenge.id } })}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.cardBorder,
          opacity: pressed ? 0.85 : ended ? 0.7 : 1,
        },
      ]}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <ThemedText type="heading" numberOfLines={1}>
            {challenge.name}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {formatRange(challenge.start_date, challenge.end_date)} · {statusLabel(status)}
          </ThemedText>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
      </View>

      {status.state === 'active' && (
        <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
          <View style={[styles.fill, { width: `${Math.round(status.progress * 100)}%`, backgroundColor: theme.tint }]} />
        </View>
      )}

      <View style={styles.stats}>
        <Stat icon="people" text={`${challenge.member_count}`} />
        <Stat
          icon="podium"
          text={challenge.my_rank ? `${rankLabel(challenge.my_rank)} lugar` : 'Sem pontos ainda'}
        />
        <Stat icon="flame" text={`${challenge.my_points} ${unit}`} />
      </View>
    </Pressable>
  );
}

function Stat({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const theme = useTheme();
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={15} color={theme.textSecondary} />
      <ThemedText type="caption" themeColor="textSecondary">
        {text}
      </ThemedText>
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
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  stats: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
