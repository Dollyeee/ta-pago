import type { Scoring } from '@/lib/types';

export const ACTIVITIES = [
  { id: 'gym', label: 'Musculação', emoji: '🏋️' },
  { id: 'run', label: 'Corrida', emoji: '🏃' },
  { id: 'bike', label: 'Bike', emoji: '🚴' },
  { id: 'walk', label: 'Caminhada', emoji: '🚶' },
  { id: 'swim', label: 'Natação', emoji: '🏊' },
  { id: 'sport', label: 'Esporte', emoji: '⚽' },
  { id: 'fight', label: 'Luta', emoji: '🥊' },
  { id: 'functional', label: 'Funcional', emoji: '🤸' },
  { id: 'yoga', label: 'Yoga', emoji: '🧘' },
  { id: 'other', label: 'Outro', emoji: '✨' },
] as const;

export function activityInfo(id: string) {
  return ACTIVITIES.find((a) => a.id === id) ?? ACTIVITIES[ACTIVITIES.length - 1];
}

export const REACTION_EMOJIS = ['🔥', '💪', '👏', '😂'] as const;

export const SCORING_OPTIONS: { id: Scoring; label: string; unit: string; description: string }[] = [
  {
    id: 'days',
    label: 'Dias treinados',
    unit: 'dias',
    description: '1 ponto por dia pago, não importa quantos treinos no dia.',
  },
  {
    id: 'checkins',
    label: 'Treinos',
    unit: 'treinos',
    description: 'Cada treino pago vale 1 ponto. Treinou 2x no dia, 2 pontos.',
  },
  {
    id: 'minutes',
    label: 'Minutos',
    unit: 'min',
    description: 'Soma os minutos. Quem passar mais tempo amassando vence.',
  },
];

export function scoringInfo(scoring: Scoring) {
  return SCORING_OPTIONS.find((s) => s.id === scoring) ?? SCORING_OPTIONS[0];
}
