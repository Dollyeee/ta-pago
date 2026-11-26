import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { activityInfo } from '@/lib/activities';
import { addDays, formatTime, toISODate } from '@/lib/dates';
import { healthConnectStatus, openHealthConnect, readWorkoutsSince, type HealthStatus, type ImportedWorkout } from '@/lib/health';

/** Escolhe um treino do Health Connect (hoje ou ontem) pra virar check-in */
export default function ImportWorkoutScreen() {
  const { challengeId } = useLocalSearchParams<{ challengeId?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const [status, setStatus] = useState<HealthStatus | null>(null);
  const [workouts, setWorkouts] = useState<ImportedWorkout[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [denied, setDenied] = useState(false);

  const today = toISODate();
  const yesterday = addDays(today, -1);

  useEffect(() => {
    healthConnectStatus().then(setStatus);
  }, []);

  async function load() {
    setLoading(true);
    setDenied(false);
    try {
      const result = await readWorkoutsSince(yesterday);
      if (result === 'denied') setDenied(true);
      else setWorkouts(result.filter((w) => w.date === today || w.date === yesterday));
    } catch (e) {
      Alert.alert('Não deu pra ler os treinos', e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function pick(w: ImportedWorkout) {
    router.replace({
      pathname: '/checkin/new',
      params: {
        ...(challengeId ? { challengeId } : {}),
        activity: w.activity,
        title: w.title,
        duration: String(Math.min(w.minutes, 1440)),
        day: w.date === today ? 'today' : 'yesterday',
      },
    });
  }

  let content;
  if (status === null) {
    content = <ActivityIndicator style={styles.loading} color={theme.tint} />;
  } else if (status === 'unavailable') {
    content = (
      <EmptyState
        emoji="⌚"
        title="Health Connect indisponível"
        message="Ele vem no Android 14 ou mais novo. Em versões anteriores, instale o app Health Connect da Play Store."
      />
    );
  } else if (status === 'needs-update') {
    content = (
      <View style={styles.center}>
        <EmptyState emoji="⌚" title="Atualize o Health Connect" message="O app Health Connect precisa ser instalado ou atualizado." />
        <Button
          title="Abrir na Play Store"
          icon="logo-google-playstore"
          onPress={() => Linking.openURL('market://details?id=com.google.android.apps.healthdata')}
        />
      </View>
    );
  } else if (workouts === null) {
    content = (
      <View style={styles.center}>
        <ThemedText style={styles.bigEmoji}>⌚</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          Puxa os treinos que o seu relógio, Google Fit, Samsung Health ou Strava salvaram no Health Connect. O app
          só lê os treinos (tipo e duração), nada mais.
        </ThemedText>
        {denied && (
          <ThemedText type="caption" themeColor="danger" style={styles.centerText}>
            Sem permissão pra ler os treinos. Libere o Tá Pago no Health Connect.
          </ThemedText>
        )}
        <Button title="Buscar treinos de hoje e ontem" icon="download-outline" onPress={load} loading={loading} />
        {denied && <Button title="Abrir Health Connect" variant="ghost" size="sm" onPress={openHealthConnect} />}
      </View>
    );
  } else {
    content = (
      <FlatList
        data={workouts}
        keyExtractor={(w) => w.id}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.two }} />}
        ListEmptyComponent={
          <EmptyState emoji="🤷" title="Nenhum treino encontrado" message="Nada registrado hoje nem ontem no Health Connect." />
        }
        renderItem={({ item }) => {
          const info = activityInfo(item.activity);
          return (
            <Pressable
              onPress={() => pick(item)}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: theme.backgroundElement, borderColor: theme.cardBorder, opacity: pressed ? 0.8 : 1 },
              ]}>
              <ThemedText style={styles.rowEmoji}>{info.emoji}</ThemedText>
              <View style={styles.flex}>
                <ThemedText type="smallBold">{item.title || info.label}</ThemedText>
                <ThemedText type="caption" themeColor="textSecondary">
                  {item.date === today ? 'Hoje' : 'Ontem'} às {formatTime(item.startTime)} · {item.minutes} min
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
            </Pressable>
          );
        }}
      />
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Importar treino" />
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  loading: {
    marginTop: Spacing.six,
  },
  center: {
    padding: Spacing.four,
    gap: Spacing.three,
    alignItems: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  centerText: {
    textAlign: 'center',
  },
  bigEmoji: {
    fontSize: 56,
    lineHeight: 68,
  },
  list: {
    padding: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  rowEmoji: {
    fontSize: 26,
    lineHeight: 32,
  },
});
