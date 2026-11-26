import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ChallengeRulesFields, type RulesValue } from '@/components/challenge-rules-fields';
import { Chip } from '@/components/chip';
import { ScreenHeader } from '@/components/screen-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SCORING_OPTIONS } from '@/lib/activities';
import { createChallenge, friendlyError } from '@/lib/api';
import { addDays, formatRange, toISODate } from '@/lib/dates';
import type { Scoring } from '@/lib/types';
import { inviteMessage } from '@/lib/invite';

const DURATIONS = [7, 14, 21, 30, 60, 90];

function nextMonday(today: string) {
  const day = new Date().getDay(); // 0 = domingo
  return addDays(today, ((8 - day) % 7) || 7);
}

export default function NewChallengeScreen() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const today = toISODate();

  const startOptions = [
    { id: 'today', label: 'Hoje', date: today },
    { id: 'tomorrow', label: 'Amanhã', date: addDays(today, 1) },
    { id: 'monday', label: 'Próxima segunda', date: nextMonday(today) },
  ];

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startId, setStartId] = useState('today');
  const [days, setDays] = useState(30);
  const [customDays, setCustomDays] = useState('');
  const [scoring, setScoring] = useState<Scoring>('days');
  const [rules, setRules] = useState<RulesValue>({ minMinutes: 0, onePerDay: false, stake: '' });
  const [saving, setSaving] = useState(false);

  const startDate = startOptions.find((o) => o.id === startId)?.date ?? today;
  const duration = customDays ? Math.max(1, Math.min(365, parseInt(customDays, 10) || 1)) : days;
  const endDate = addDays(startDate, duration - 1);

  async function create() {
    if (!name.trim()) {
      Alert.alert('Dá um nome pro desafio', 'Tipo "Projeto shape 2027" ou "30 dias sem migué"');
      return;
    }
    setSaving(true);
    try {
      const challenge = await createChallenge({
        name: name.trim(),
        description: description.trim() || null,
        scoring,
        start_date: startDate,
        end_date: endDate,
        min_minutes: rules.minMinutes,
        one_per_day: scoring === 'checkins' && rules.onePerDay,
        stake: rules.stake.trim() || null,
      });
      router.replace({ pathname: '/challenge/[id]', params: { id: challenge.id } });
      Alert.alert('Desafio no ar! 🔥', `Código: ${challenge.invite_code}. Manda pros parça.`, [
        { text: 'Depois', style: 'cancel' },
        { text: 'Chamar a galera', onPress: () => Share.share({ message: inviteMessage(challenge) }) },
      ]);
    } catch (e) {
      Alert.alert('Não deu pra criar', friendlyError(e));
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Novo desafio" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.five }]}>
        <TextField
          label="Nome"
          placeholder="Ex: Projeto shape 2027"
          value={name}
          onChangeText={setName}
          maxLength={60}
        />
        <TextField
          label="Descrição (opcional)"
          placeholder="Regras, prêmio, castigo pro último... 😈"
          value={description}
          onChangeText={setDescription}
          maxLength={500}
          multiline
        />

        <View style={styles.group}>
          <ThemedText type="smallBold">Começa</ThemedText>
          <View style={styles.chips}>
            {startOptions.map((option) => (
              <Chip
                key={option.id}
                label={option.label}
                selected={startId === option.id}
                onPress={() => setStartId(option.id)}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <ThemedText type="smallBold">Duração</ThemedText>
          <View style={styles.chips}>
            {DURATIONS.map((d) => (
              <Chip
                key={d}
                label={`${d} dias`}
                selected={!customDays && days === d}
                onPress={() => {
                  setDays(d);
                  setCustomDays('');
                }}
              />
            ))}
          </View>
          <TextField
            placeholder="Ou digite quantos dias"
            value={customDays}
            onChangeText={(t) => setCustomDays(t.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={3}
          />
          <ThemedText type="caption" themeColor="textSecondary">
            {formatRange(startDate, endDate)} · {duration} {duration === 1 ? 'dia' : 'dias'}
          </ThemedText>
        </View>

        <View style={styles.group}>
          <ThemedText type="smallBold">Como pontua</ThemedText>
          {SCORING_OPTIONS.map((option) => {
            const selected = scoring === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => setScoring(option.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={[
                  styles.option,
                  {
                    backgroundColor: selected ? theme.tintSoft : theme.backgroundElement,
                    borderColor: selected ? theme.tint : 'transparent',
                  },
                ]}>
                <ThemedText type="smallBold" themeColor={selected ? 'tint' : 'text'}>
                  {option.label}
                </ThemedText>
                <ThemedText type="caption" themeColor="textSecondary">
                  {option.description}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        <ChallengeRulesFields value={rules} onChange={setRules} scoring={scoring} />

        <Button title="Criar desafio" icon="trophy" onPress={create} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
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
  option: {
    borderRadius: Radius.md,
    borderWidth: 1.5,
    padding: Spacing.three,
    gap: 2,
  },
});
