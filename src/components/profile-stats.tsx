import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ComponentProps } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useGradients, useTheme } from '@/hooks/use-theme';
import { computeAchievements } from '@/lib/achievements';
import { fetchChampionCount, fetchMyStats, fetchRestDays, type MyStats } from '@/lib/api';
import { addDays, currentStreak, toISODate } from '@/lib/dates';

const HEATMAP_WEEKS = 10;

/** Números, mapa das últimas semanas e conquistas de um usuário (eu ou um amigo) */
export function ProfileStats({ userId }: { userId: string }) {
  const theme = useTheme();
  const { brand } = useGradients();
  const [stats, setStats] = useState<MyStats | null>(null);
  const [championCount, setChampionCount] = useState(0);
  const [restDays, setRestDays] = useState<string[]>([]);
  const today = toISODate();

  useFocusEffect(
    useCallback(() => {
      fetchMyStats(userId)
        .then(setStats)
        .catch(() => {});
      fetchChampionCount(userId, toISODate())
        .then(setChampionCount)
        .catch(() => {});
      fetchRestDays(userId)
        .then(setRestDays)
        .catch(() => {});
    }, [userId])
  );

  const trainedDays = new Set(stats?.dates ?? []);
  const achievements = stats ? computeAchievements(stats, championCount) : [];
  const unlocked = achievements.filter((a) => a.unlocked).length;
  const card = { backgroundColor: theme.backgroundElement, borderColor: theme.cardBorder };

  return (
    <>
      <View style={styles.statsGrid}>
        <StatBox icon="flame" value={stats ? currentStreak(stats.dates, today, restDays) : '–'} label="dias seguidos" />
        <StatBox icon="calendar" value={stats?.days ?? '–'} label="dias treinados" />
        <StatBox icon="checkmark-done" value={stats?.checkins ?? '–'} label="treinos pagos" />
        <StatBox icon="time" value={stats ? Math.round(stats.minutes / 60) : '–'} label="horas de treino" />
      </View>

      <View style={[styles.section, card]}>
        <ThemedText type="smallBold">Últimas {HEATMAP_WEEKS} semanas</ThemedText>
        <View style={styles.heatmap}>
          {Array.from({ length: HEATMAP_WEEKS }, (_, week) => (
            <View key={week} style={styles.heatColumn}>
              {Array.from({ length: 7 }, (_, day) => {
                const offset = (HEATMAP_WEEKS - 1 - week) * 7 + (6 - day);
                const date = addDays(today, -offset);
                return (
                  <View
                    key={day}
                    style={[
                      styles.heatCell,
                      trainedDays.has(date)
                        ? { backgroundColor: theme.tint, backgroundImage: brand }
                        : { backgroundColor: theme.backgroundSelected },
                    ]}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </View>

      {stats && (
        <View style={[styles.section, card]}>
          <ThemedText type="smallBold">
            Conquistas · {unlocked}/{achievements.length}
          </ThemedText>
          <View style={styles.badges}>
            {achievements.map((a) => (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                accessibilityLabel={`${a.title}${a.unlocked ? '' : ', bloqueada'}`}
                onPress={() =>
                  Alert.alert(
                    `${a.emoji} ${a.title}`,
                    a.unlocked ? a.description : `${a.description}\n\nAinda não desbloqueada${a.progress ? ` (${a.progress})` : ''}.`
                  )
                }
                style={[styles.badge, !a.unlocked && styles.locked]}>
                <View
                  style={[
                    styles.badgeIcon,
                    {
                      backgroundColor: a.unlocked ? theme.tintSoft : theme.backgroundSelected,
                      borderColor: a.unlocked ? theme.tint : 'transparent',
                    },
                  ]}>
                  <ThemedText style={styles.badgeEmoji}>{a.emoji}</ThemedText>
                </View>
                <ThemedText type="caption" style={styles.badgeTitle} numberOfLines={2}>
                  {a.title}
                </ThemedText>
                {!!a.progress && (
                  <ThemedText type="caption" themeColor="textSecondary">
                    {a.progress}
                  </ThemedText>
                )}
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </>
  );
}

function StatBox({
  icon,
  value,
  label,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  value: number | string;
  label: string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.statBox, { backgroundColor: theme.backgroundElement, borderColor: theme.cardBorder }]}>
      <View style={[styles.statIcon, { backgroundColor: theme.tintSoft }]}>
        <Ionicons name={icon} size={18} color={theme.tint} />
      </View>
      <ThemedText type="subtitle" style={styles.statValue}>
        {value}
      </ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  statBox: {
    flexBasis: '48%',
    flexGrow: 1,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  statValue: {
    fontSize: 26,
    lineHeight: 32,
  },
  section: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  heatmap: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heatColumn: {
    gap: 4,
  },
  heatCell: {
    width: 22,
    height: 22,
    borderRadius: 5,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: Spacing.three,
  },
  badge: {
    width: '33.33%',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.one,
  },
  locked: {
    opacity: 0.4,
  },
  badgeIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeEmoji: {
    fontSize: 26,
    lineHeight: 32,
  },
  badgeTitle: {
    textAlign: 'center',
  },
});
