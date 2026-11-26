import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ScreenHeader } from '@/components/screen-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ACTIVITIES } from '@/lib/activities';
import { fetchCheckin, friendlyError, updateCheckin } from '@/lib/api';
import type { FeedItem } from '@/lib/types';

const DURATIONS = [30, 45, 60, 90];

/** Edita atividade, título, duração e descrição (a foto e a data ficam como estão) */
export default function EditCheckinScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [item, setItem] = useState<FeedItem | null>(null);
  const [activity, setActivity] = useState('gym');
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchCheckin(id)
      .then((c) => {
        if (!c) return;
        setItem(c);
        setActivity(c.activity);
        setTitle(c.title ?? '');
        setDuration(c.duration_minutes ? String(c.duration_minutes) : '');
        setDescription(c.description ?? '');
      })
      .catch((e) => Alert.alert('Erro', friendlyError(e)));
  }, [id]);

  async function save() {
    if (!item) return;
    setSaving(true);
    try {
      await updateCheckin(item, {
        activity,
        title: title.trim() || null,
        duration_minutes: duration ? Math.min(1440, parseInt(duration, 10)) : null,
        description: description.trim() || null,
      });
      router.back();
    } catch (e) {
      Alert.alert('Não deu pra salvar', friendlyError(e));
      setSaving(false);
    }
  }

  if (!item) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ScreenHeader title="Editar treino" />
        <ActivityIndicator style={styles.loading} color={theme.tint} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Editar treino" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.five }]}>
        <View style={styles.group}>
          <ThemedText type="smallBold">Atividade</ThemedText>
          <View style={styles.chips}>
            {ACTIVITIES.map((a) => (
              <Chip
                key={a.id}
                label={`${a.emoji} ${a.label}`}
                selected={activity === a.id}
                onPress={() => setActivity(a.id)}
              />
            ))}
          </View>
        </View>

        <TextField label="Título" value={title} onChangeText={setTitle} maxLength={80} />

        <View style={styles.group}>
          <ThemedText type="smallBold">Duração</ThemedText>
          <View style={styles.chips}>
            {DURATIONS.map((d) => (
              <Chip
                key={d}
                label={`${d} min`}
                selected={duration === String(d)}
                onPress={() => setDuration(duration === String(d) ? '' : String(d))}
              />
            ))}
          </View>
          <TextField
            placeholder="Ou digite os minutos"
            value={duration}
            onChangeText={(t) => setDuration(t.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={4}
          />
        </View>

        <TextField
          label="Descrição (opcional)"
          value={description}
          onChangeText={setDescription}
          maxLength={1000}
          multiline
        />

        {item.challenge_names.length > 0 && (
          <ThemedText type="caption" themeColor="textSecondary">
            A mudança vale em todos os desafios onde esse treino foi postado.
          </ThemedText>
        )}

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
