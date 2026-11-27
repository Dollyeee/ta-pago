import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useGradients, useTheme } from '@/hooks/use-theme';
import { addDays, currentStreak, parseISODate, toISODate } from '@/lib/dates';

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

type Props = {
  /** dias em que a pessoa treinou (null enquanto carrega) */
  dates: string[] | null;
  /** tem desafio rolando (sem isso não dá pra pagar treino) */
  canCheckIn: boolean;
  onCheckIn: () => void;
};

/** Cartão do topo do início: hoje tá pago ou devendo, sequência e a semana */
export function TodayCard({ dates, canCheckIn, onCheckIn }: Props) {
  const theme = useTheme();
  const { brand, soft } = useGradients();
  const today = toISODate();
  const trained = new Set(dates ?? []);
  const paid = trained.has(today);
  const streak = currentStreak(trained, today);

  // semana de segunda a domingo
  const mondayOffset = (parseISODate(today).getDay() + 6) % 7;
  const week = WEEKDAYS.map((label, i) => {
    const date = addDays(today, i - mondayOffset);
    return { label, date, day: Number(date.slice(8)), done: trained.has(date), future: date > today };
  });
  const doneThisWeek = week.filter((d) => d.done).length;
  const longDate = parseISODate(today).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const todayLabel = longDate.charAt(0).toUpperCase() + longDate.slice(1);

  const title = dates === null ? ' ' : paid ? 'Hoje tá pago ✅' : 'Hoje tá devendo 👀';
  const message = paid
    ? streak > 1
      ? `Sequência de ${streak} dias garantida. Amanhã tem mais.`
      : 'Treino garantido. Amanhã começa a sequência.'
    : streak > 0
      ? `Paga o treino e mantém a sequência de ${streak} ${streak === 1 ? 'dia' : 'dias'}.`
      : 'Bora começar uma sequência nova?';

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.backgroundElement, backgroundImage: soft, borderColor: theme.cardBorder },
      ]}>
      <View style={styles.top}>
        <ThemedText type="caption" themeColor="textSecondary">
          {todayLabel}
        </ThemedText>
        <View style={[styles.streak, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <ThemedText type="caption">🔥</ThemedText>
          <ThemedText type="smallBold">{streak}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {streak === 1 ? 'dia' : 'dias'}
          </ThemedText>
        </View>
      </View>

      <View style={styles.texts}>
        <ThemedText type="subtitle">{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {message}
        </ThemedText>
      </View>

      <View style={styles.week}>
        {week.map((d) => {
          const isToday = d.date === today;
          return (
            <View key={d.date} style={styles.dayColumn}>
              <ThemedText
                type="caption"
                themeColor={isToday ? 'tint' : 'textSecondary'}
                style={[styles.weekday, isToday && styles.bold]}>
                {d.label}
              </ThemedText>
              <View
                style={[
                  styles.dayDot,
                  d.done
                    ? { backgroundColor: theme.tint, backgroundImage: brand }
                    : { backgroundColor: theme.backgroundSelected, opacity: d.future ? 0.45 : 1 },
                  isToday && !d.done && { borderWidth: 2, borderColor: theme.tint, borderStyle: 'dashed' },
                ]}>
                {d.done ? (
                  <Ionicons name="checkmark" size={16} color={theme.onTint} />
                ) : (
                  <ThemedText type="caption" themeColor={isToday ? 'text' : 'textSecondary'}>
                    {d.day}
                  </ThemedText>
                )}
              </View>
            </View>
          );
        })}
      </View>
      <ThemedText type="caption" themeColor="textSecondary">
        {doneThisWeek} de 7 dias pagos nesta semana
      </ThemedText>

      {canCheckIn &&
        (paid ? (
          <Button title="Pagar outro treino" icon="add" variant="secondary" onPress={onCheckIn} />
        ) : (
          <Button title="Pagar o treino" icon="checkmark-circle" onPress={onCheckIn} />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg + 4,
    borderWidth: 1,
    padding: Spacing.three + 4,
    gap: Spacing.three,
    overflow: 'hidden',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  texts: {
    gap: Spacing.one,
  },
  week: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayColumn: {
    alignItems: 'center',
    gap: Spacing.one + 2,
  },
  weekday: {
    fontSize: 11,
  },
  bold: {
    fontWeight: 800,
  },
  dayDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
