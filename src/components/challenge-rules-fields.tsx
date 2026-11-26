import { StyleSheet, Switch, View } from 'react-native';

import { Chip } from '@/components/chip';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Scoring } from '@/lib/types';

export type RulesValue = { minMinutes: number; onePerDay: boolean; stake: string };

const MIN_OPTIONS = [0, 20, 30, 45, 60];

/** Regras opcionais do desafio: duração mínima, 1 por dia e aposta */
export function ChallengeRulesFields({
  value,
  onChange,
  scoring,
}: {
  value: RulesValue;
  onChange: (value: RulesValue) => void;
  scoring: Scoring;
}) {
  const theme = useTheme();

  return (
    <View style={styles.group}>
      <ThemedText type="smallBold">Regras (opcional)</ThemedText>

      <ThemedText type="caption" themeColor="textSecondary">
        Treino mínimo pra pontuar
      </ThemedText>
      <View style={styles.chips}>
        {MIN_OPTIONS.map((m) => (
          <Chip
            key={m}
            label={m === 0 ? 'Qualquer um' : `${m} min`}
            selected={value.minMinutes === m}
            onPress={() => onChange({ ...value, minMinutes: m })}
          />
        ))}
      </View>

      {scoring === 'checkins' && (
        <View style={styles.switchRow}>
          <View style={styles.flex}>
            <ThemedText type="small">Só 1 treino por dia conta</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              Evita alguém postar 5 treinos no mesmo dia pra subir no ranking.
            </ThemedText>
          </View>
          <Switch
            value={value.onePerDay}
            onValueChange={(onePerDay) => onChange({ ...value, onePerDay })}
            trackColor={{ true: theme.tint, false: theme.backgroundSelected }}
            thumbColor={theme.onTint}
          />
        </View>
      )}

      <TextField
        label="Aposta"
        placeholder="Ex: quem perder paga o açaí 🍧"
        value={value.stake}
        onChangeText={(stake) => onChange({ ...value, stake })}
        maxLength={140}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.one,
  },
  flex: {
    flex: 1,
  },
});
