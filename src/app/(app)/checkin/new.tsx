import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ScreenHeader } from '@/components/screen-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ACTIVITIES } from '@/lib/activities';
import { createCheckins, fetchChallengesList, friendlyError } from '@/lib/api';
import { addDays, toISODate } from '@/lib/dates';
import { pickPhoto, uploadPhoto, type PickedPhoto } from '@/lib/photos';
import type { Challenge } from '@/lib/types';
import { useUserId } from '@/providers/session';

const DURATIONS = [30, 45, 60, 90];

export default function NewCheckinScreen() {
  // activity/title/duration/day chegam preenchidos quando o treino vem do Health Connect
  const params = useLocalSearchParams<{
    challengeId?: string;
    activity?: string;
    title?: string;
    duration?: string;
    day?: string;
  }>();
  const { challengeId } = params;
  const userId = useUserId();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [activity, setActivity] = useState<string>(params.activity ?? 'gym');
  const [title, setTitle] = useState(params.title ?? '');
  const [duration, setDuration] = useState(params.duration ?? '');
  const [description, setDescription] = useState('');
  const [day, setDay] = useState<'today' | 'yesterday'>(params.day === 'yesterday' ? 'yesterday' : 'today');
  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set(challengeId ? [challengeId] : []));
  const [saving, setSaving] = useState(false);

  const date = day === 'today' ? toISODate() : addDays(toISODate(), -1);
  const eligible = (challenges ?? []).filter((c) => c.start_date <= date && date <= c.end_date);

  useEffect(() => {
    fetchChallengesList()
      .then((list) => {
        setChallenges(list);
        if (!challengeId) {
          // sem desafio específico: já marca todos os que estão valendo hoje
          const today = toISODate();
          setSelected(new Set(list.filter((c) => c.start_date <= today && today <= c.end_date).map((c) => c.id)));
        }
      })
      .catch((e) => Alert.alert('Não deu pra carregar seus desafios', friendlyError(e)));
  }, [challengeId]);

  function toggleChallenge(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function choosePhoto(source: 'camera' | 'library') {
    try {
      const picked = await pickPhoto(source);
      if (picked) setPhoto(picked);
    } catch (e) {
      Alert.alert('Não deu pra abrir a foto', friendlyError(e));
    }
  }

  async function submit() {
    const ids = eligible.filter((c) => selected.has(c.id)).map((c) => c.id);
    if (ids.length === 0) {
      Alert.alert('Escolhe pelo menos um desafio', 'Esse treino vai contar onde?');
      return;
    }
    const minutes = duration ? parseInt(duration, 10) : null;
    if (minutes !== null && (Number.isNaN(minutes) || minutes > 1440)) {
      Alert.alert('Duração estranha aí', 'Coloca em minutos.');
      return;
    }

    setSaving(true);
    try {
      const photo_path = photo ? await uploadPhoto(photo, userId) : null;
      await createCheckins(
        {
          activity,
          title: title.trim() || null,
          description: description.trim() || null,
          duration_minutes: minutes,
          photo_path,
          checkin_date: date,
        },
        ids
      );
      router.back();
    } catch (e) {
      Alert.alert('Não deu pra postar', friendlyError(e));
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Pagar o treino" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.five }]}>
        {photo ? (
          <View>
            <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" />
            <View style={styles.photoActions}>
              <Button title="Trocar" icon="camera" size="sm" variant="secondary" onPress={() => choosePhoto('library')} />
              <Button title="Remover" icon="trash" size="sm" variant="secondary" onPress={() => setPhoto(null)} />
            </View>
          </View>
        ) : (
          <View style={[styles.photoPlaceholder, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
            <ThemedText style={styles.photoEmoji}>📸</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Foto do treino (opcional, mas a galera quer ver)
            </ThemedText>
            <View style={styles.photoButtons}>
              <Button title="Câmera" icon="camera" size="sm" onPress={() => choosePhoto('camera')} />
              <Button title="Galeria" icon="images" size="sm" variant="secondary" onPress={() => choosePhoto('library')} />
            </View>
          </View>
        )}

        {Platform.OS === 'android' && (
          <Button
            title="Importar do relógio / Google Fit"
            icon="watch-outline"
            variant="secondary"
            size="sm"
            onPress={() =>
              router.replace({ pathname: '/checkin/import', params: challengeId ? { challengeId } : {} })
            }
          />
        )}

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

        <TextField
          label="Título"
          placeholder="Ex: Dia de perna, sofri 🦵"
          value={title}
          onChangeText={setTitle}
          maxLength={80}
        />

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
          placeholder="Bateu PR? Passou mal? Conta aí"
          value={description}
          onChangeText={setDescription}
          maxLength={1000}
          multiline
        />

        <View style={styles.group}>
          <ThemedText type="smallBold">Quando</ThemedText>
          <View style={styles.chips}>
            <Chip label="Hoje" selected={day === 'today'} onPress={() => setDay('today')} />
            <Chip label="Ontem" selected={day === 'yesterday'} onPress={() => setDay('yesterday')} />
          </View>
        </View>

        <View style={styles.group}>
          <ThemedText type="smallBold">Vale pra quais desafios</ThemedText>
          {challenges === null ? (
            <ActivityIndicator color={theme.tint} />
          ) : eligible.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              Nenhum desafio valendo nessa data. Crie um ou entre com um código.
            </ThemedText>
          ) : (
            eligible.map((c) => {
              const on = selected.has(c.id);
              return (
                <Pressable
                  key={c.id}
                  onPress={() => toggleChallenge(c.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={[
                    styles.challengeRow,
                    {
                      backgroundColor: on ? theme.tintSoft : theme.backgroundElement,
                      borderColor: on ? theme.tint : 'transparent',
                    },
                  ]}>
                  <Ionicons
                    name={on ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={on ? theme.tint : theme.textSecondary}
                  />
                  <ThemedText type="smallBold" style={styles.flex} numberOfLines={1}>
                    {c.name}
                  </ThemedText>
                </Pressable>
              );
            })
          )}
        </View>

        <Button title="Tá pago ✅" icon="checkmark-done" onPress={submit} loading={saving} />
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
  photo: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderRadius: Radius.lg,
  },
  photoActions: {
    position: 'absolute',
    bottom: Spacing.three,
    right: Spacing.three,
    flexDirection: 'row',
    gap: Spacing.two,
  },
  photoPlaceholder: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  photoEmoji: {
    fontSize: 40,
    lineHeight: 50,
  },
  photoButtons: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  group: {
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  challengeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
});
