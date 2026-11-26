import type { MyStats } from '@/lib/api';
import { addDays } from '@/lib/dates';

export type Achievement = {
  id: string;
  emoji: string;
  title: string;
  description: string;
  unlocked: boolean;
  /** "3/7" enquanto não desbloqueou */
  progress?: string;
};

/** Maior sequência de dias seguidos com treino */
export function longestStreak(dates: string[]): number {
  const set = new Set(dates);
  let best = 0;
  for (const date of set) {
    if (set.has(addDays(date, -1))) continue; // só começa a contar no 1º dia de cada sequência
    let length = 1;
    while (set.has(addDays(date, length))) length++;
    best = Math.max(best, length);
  }
  return best;
}

function goal(id: string, emoji: string, title: string, description: string, value: number, target: number): Achievement {
  return {
    id,
    emoji,
    title,
    description,
    unlocked: value >= target,
    progress: value >= target ? undefined : `${Math.min(value, target)}/${target}`,
  };
}

/** Conquistas calculadas a partir dos treinos (sem tabela no banco: sempre batem com os dados) */
export function computeAchievements(stats: MyStats, championCount: number): Achievement[] {
  const streak = longestStreak(stats.dates);
  const hours = (iso: string) => new Date(iso).getHours();
  const earlyBird = stats.rows.some((r) => hours(r.created_at) < 7);
  const nightOwl = stats.rows.some((r) => hours(r.created_at) >= 22);
  const longest = Math.max(0, ...stats.rows.map((r) => r.duration_minutes ?? 0));
  const activities = new Set(stats.rows.map((r) => r.activity)).size;

  return [
    goal('first', '🎉', 'Primeiro pago', 'Pagou o primeiro treino.', stats.checkins, 1),
    goal('week', '🔥', 'Semana de fogo', 'Treinou 7 dias seguidos.', streak, 7),
    goal('month', '🦾', 'Mês de ferro', 'Treinou 30 dias seguidos.', streak, 30),
    goal('fifty', '🏅', '50 treinos', 'Pagou 50 treinos.', stats.checkins, 50),
    goal('hundred', '💯', '100 treinos', 'Pagou 100 treinos.', stats.checkins, 100),
    goal('hours', '⏳', '24 horas', 'Somou 24 horas de treino.', Math.floor(stats.minutes / 60), 24),
    goal('marathon', '⏱️', 'Maratonista', 'Fez um treino de 2 horas ou mais.', longest, 120),
    goal('variety', '🎨', 'Eclético', 'Fez 5 tipos diferentes de atividade.', activities, 5),
    {
      id: 'early',
      emoji: '🌅',
      title: 'Madrugador',
      description: 'Postou um treino antes das 7h.',
      unlocked: earlyBird,
    },
    {
      id: 'owl',
      emoji: '🦉',
      title: 'Coruja',
      description: 'Postou um treino depois das 22h.',
      unlocked: nightOwl,
    },
    goal('champion', '🏆', 'Campeão', 'Terminou um desafio em 1º lugar.', championCount, 1),
  ];
}
