import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ChallengeRulesFields, type RulesValue } from '@/components/challenge-rules-fields';
import { Chip } from '@/components/chip';
import { ScreenHeader } from '@/components/screen-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { scoringInfo } from '@/lib/activities';
import { fetchChallenge, friendlyError, updateChallenge } from '@/lib/api';
import { addDays, diffDays, formatRange } from '@/lib/dates';
import type { Challenge } from '@/lib/types';

const END_STEPS = [-7, -1, 1, 7];

/** Dono edita nome, descrição, data de término e regras */
export default function EditChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [endDate, setEndDate] = useState('');
  const [rules, setRules] = useState<RulesValue>({ minMinutes: 0, onePerDay: false, stake: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchChallenge(id)
      .then((c) => {
        if (!c) return;
        setChallenge(c);
        setName(c.name);
        setDescription(c.description ?? '');
        setEndDate(c.end_date);
        setRules({ minMinutes: c.min_minutes, onePerDay: c.one_per_day, stake: c.stake ?? '' });
      })
      .catch((e) => Alert.alert('Erro', friendlyError(e)));
  }, [id]);

  if (!challenge) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ScreenHeader title="Editar desafio" />
        <ActivityIndicator style={styles.loading} color={theme.tint} />
      </View>
    );
  }

  const duration = diffDays(challenge.start_date, endDate) + 1;

  async function save() {
    if (!challenge) return;
    if (!name.trim()) {
      Alert.alert('O desafio precisa de um nome');
      return;
    }
    setSaving(true);
    try {
      await updateChallenge(challenge.id, {
        name: name.trim(),
        description: description.trim() || null,
        end_date: endDate,
        min_minutes: rules.minMinutes,
        one_per_day: challenge.scoring === 'checkins' && rules.onePerDay,
        stake: rules.stake.trim() || null,
      });
      router.back();
    } catch (e) {
      Alert.alert('Não deu pra salvar', friendlyError(e));
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Editar desafio" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.five }]}>
        <TextField label="Nome" value={name} onChangeText={setName} maxLength={60} />
        <TextField
          label="Descrição (opcional)"
          value={description}
          onChangeText={setDescription}
          maxLength={500}
          multiline
        />

        <View style={styles.group}>
          <ThemedText type="smallBold">Termina em</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {formatRange(challenge.start_date, endDate)} · {duration} {duration === 1 ? 'dia' : 'dias'}
          </ThemedText>
          <View style={styles.chips}>
            {END_STEPS.map((step) => {
              const next = addDays(endDate, step);
              const invalid = next < challenge.start_date || diffDays(challenge.start_date, next) >= 365;
              return (
                <Chip
                  key={step}
                  label={`${step > 0 ? '+' : '−'}${Math.abs(step)} ${Math.abs(step) === 1 ? 'dia' : 'dias'}`}
                  selected={false}
                  onPress={() => !invalid && setEndDate(next)}
                />
              );
            })}
          </View>
        </View>

        <ThemedText type="caption" themeColor="textSecondary">
          Pontuação: {scoringInfo(challenge.scoring).label.toLowerCase()} (não dá pra mudar depois de criado).
        </ThemedText>

        <ChallengeRulesFields value={rules} onChange={setRules} scoring={challenge.scoring} />

        <Button title="Salvar" icon="checkmark" onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  loading: {
    marginTop: Spacing.six,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  group: {
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
