import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useGradients, useTheme } from '@/hooks/use-theme';
import { addDays, currentStreak, parseISODate, toISODate, weekStart } from '@/lib/dates';

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

type Props = {
  /** dias em que a pessoa treinou (null enquanto carrega) */
  dates: string[] | null;
  /** dias de folga (1 por semana) */
  restDays: string[];
  /** tem desafio rolando (sem isso não dá pra pagar treino) */
  canCheckIn: boolean;
  onCheckIn: () => void;
  onRest: () => void;
  onCancelRest: () => void;
};

/** Cartão do topo do início: hoje tá pago, devendo ou de folga, a sequência e a semana */
export function TodayCard({ dates, restDays, canCheckIn, onCheckIn, onRest, onCancelRest }: Props) {
  const theme = useTheme();
  const { brand, soft } = useGradients();
  const today = toISODate();
  const trained = new Set(dates ?? []);
  const rest = new Set(restDays);
  const paid = trained.has(today);
  const resting = !paid && rest.has(today);
  const streak = currentStreak(trained, today, rest);

  // semana de segunda a domingo
  const monday = weekStart(today);
  const week = WEEKDAYS.map((label, i) => {
    const date = addDays(monday, i);
    const done = trained.has(date);
    return { label, date, day: Number(date.slice(8)), done, rested: !done && rest.has(date), future: date > today };
  });
  // a folga da semana já foi usada em outro dia?
  const restUsed = week.some((d) => d.rested && d.date !== today);
  const doneThisWeek = week.filter((d) => d.done).length;
  const longDate = parseISODate(today).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const todayLabel = longDate.charAt(0).toUpperCase() + longDate.slice(1);

  const title = dates === null ? ' ' : paid ? 'Hoje tá pago ✅' : resting ? 'Hoje é folga 😴' : 'Hoje tá devendo 👀';
  const message = paid
    ? streak > 1
      ? `Sequência de ${streak} dias garantida. Amanhã tem mais.`
      : 'Treino garantido. Amanhã começa a sequência.'
    : resting
      ? streak > 0
        ? `Sequência de ${streak} ${streak === 1 ? 'dia' : 'dias'} protegida e ninguém te cobra hoje. Amanhã volta!`
        : 'Descansa que amanhã tem mais.'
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
                    : d.rested
                      ? { backgroundColor: theme.tintSoft, borderWidth: 1, borderColor: theme.tint }
                      : { backgroundColor: theme.backgroundSelected, opacity: d.future ? 0.45 : 1 },
                  isToday && !d.done && !d.rested && { borderWidth: 2, borderColor: theme.tint, borderStyle: 'dashed' },
                ]}>
                {d.done ? (
                  <Ionicons name="checkmark" size={16} color={theme.onTint} />
                ) : d.rested ? (
                  <Ionicons name="moon" size={14} color={theme.tint} />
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

      {canCheckIn && paid && <Button title="Pagar outro treino" icon="add" variant="secondary" onPress={onCheckIn} />}
      {canCheckIn && resting && (
        <View style={styles.row}>
          <Button title="Cancelar folga" variant="ghost" size="sm" onPress={onCancelRest} style={styles.flex} />
          <Button title="Pagar treino" icon="barbell" variant="secondary" size="sm" onPress={onCheckIn} style={styles.flex} />
        </View>
      )}
      {canCheckIn && !paid && !resting && (
        <>
          <Button title="Pagar o treino" icon="checkmark-circle" onPress={onCheckIn} />
          {restUsed ? (
            <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
              Folga da semana já usada 😴
            </ThemedText>
          ) : (
            <Button title="Tirar folga hoje 😴" variant="ghost" size="sm" onPress={onRest} />
          )}
        </>
      )}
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
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  center: {
    textAlign: 'center',
  },
  dayDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
