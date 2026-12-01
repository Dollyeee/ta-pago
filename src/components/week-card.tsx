import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useGradients, useTheme } from '@/hooks/use-theme';
import type { WeekSummary } from '@/lib/api';
import { addDays, formatShortDate } from '@/lib/dates';

type Props = { summary: WeekSummary; userId: string };

/** Semana da galera: dias pagos de cada um (segunda a domingo), quem lidera e o caloteiro */
export function WeekCard({ summary, userId }: Props) {
  const theme = useTheme();
  const { brand } = useGradients();
  const router = useRouter();
  const { members } = summary;
  if (members.length < 2) return null;

  const leaderDays = members[0]?.days ?? 0;
  const shamed = [...members].filter((m) => m.nudges > 0).sort((a, b) => b.nudges - a.nudges)[0];
  const firstName = (m: { user_id: string; display_name: string }) =>
    m.user_id === userId ? 'Você' : m.display_name.split(' ')[0];

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <ThemedText type="heading">Semana da galera</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {formatShortDate(summary.week_start)} → {formatShortDate(addDays(summary.week_start, 6))}
        </ThemedText>
      </View>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.cardBorder }]}>
        {members.map((m) => {
          const me = m.user_id === userId;
          const leading = leaderDays > 0 && m.days === leaderDays;
          return (
            <Pressable
              key={m.user_id}
              accessibilityRole="button"
              accessibilityLabel={`${firstName(m)}: ${m.days} de 7 dias`}
              onPress={() => router.push({ pathname: '/user/[id]', params: { id: m.user_id } })}
              style={styles.row}>
              <Avatar name={m.display_name} path={m.avatar_path} size={30} />
              <ThemedText type="smallBold" numberOfLines={1} style={[styles.name, me && { color: theme.tint }]}>
                {firstName(m)}
                {leading ? ' 👑' : ''}
              </ThemedText>
              <View style={styles.bar}>
                {Array.from({ length: 7 }, (_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.segment,
                      i < m.days
                        ? { backgroundColor: theme.tint, backgroundImage: brand }
                        : { backgroundColor: theme.backgroundSelected },
                    ]}
                  />
                ))}
              </View>
              <ThemedText type="smallBold" style={styles.count}>
                {m.days}
              </ThemedText>
            </Pressable>
          );
        })}
        {shamed && (
          <View style={[styles.shame, { borderColor: theme.border }]}>
            <ThemedText type="caption" themeColor="textSecondary">
              Caloteiro da semana:{' '}
              <ThemedText type="caption" style={styles.bold}>
                {firstName(shamed)}
              </ThemedText>{' '}
              ({shamed.nudges} {shamed.nudges === 1 ? 'cobrança' : 'cobranças'}) 😅
            </ThemedText>
          </View>
        )}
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
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two + 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
  },
  name: {
    width: 86,
  },
  bar: {
    flex: 1,
    flexDirection: 'row',
    gap: 3,
  },
  segment: {
    flex: 1,
    height: 10,
    borderRadius: 3,
  },
  count: {
    width: 18,
    textAlign: 'right',
  },
  shame: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two + 2,
  },
  bold: {
    fontWeight: 800,
  },
});
