const pad = (n: number) => String(n).padStart(2, '0');

/** Data local no formato YYYY-MM-DD (o que vai pro banco) */
export function toISODate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Converte YYYY-MM-DD para meia-noite local (evita o bug de fuso do new Date('2026-01-01')) */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Diferença em dias inteiros (b - a) */
export function diffDays(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function formatShortDate(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function formatRange(start: string, end: string): string {
  return `${formatShortDate(start)} → ${formatShortDate(end)}`;
}

export function timeAgo(timestamp: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(timestamp).getTime()) / 1000);
  if (seconds < 60) return 'agora';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d`;
  return formatShortDate(toISODate(new Date(timestamp)));
}

export function formatTime(timestamp: string): string {
  const d = new Date(timestamp);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export type ChallengeStatus =
  | { state: 'upcoming'; daysUntilStart: number }
  | { state: 'active'; daysLeft: number; progress: number }
  | { state: 'ended' };

export function challengeStatus(start: string, end: string, today = toISODate()): ChallengeStatus {
  if (today < start) return { state: 'upcoming', daysUntilStart: diffDays(today, start) };
  if (today > end) return { state: 'ended' };
  const total = diffDays(start, end) + 1;
  const elapsed = diffDays(start, today) + 1;
  return { state: 'active', daysLeft: diffDays(today, end), progress: elapsed / total };
}

export function statusLabel(status: ChallengeStatus): string {
  switch (status.state) {
    case 'upcoming':
      return status.daysUntilStart === 1 ? 'Começa amanhã' : `Começa em ${status.daysUntilStart} dias`;
    case 'active':
      if (status.daysLeft === 0) return 'Último dia!';
      return status.daysLeft === 1 ? 'Termina amanhã' : `Faltam ${status.daysLeft} dias`;
    case 'ended':
      return 'Encerrado';
  }
}

/**
 * Dias seguidos com treino terminando hoje (ou ontem, se ainda não treinou hoje).
 * Dia de folga não conta ponto, mas também não quebra a sequência.
 */
export function currentStreak(dates: Iterable<string>, today = toISODate(), restDays: Iterable<string> = []): number {
  const trained = new Set(dates);
  const rest = new Set(restDays);
  let cursor = trained.has(today) || rest.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (trained.has(cursor) || rest.has(cursor)) {
    if (trained.has(cursor)) streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Segunda-feira da semana de uma data (a semana do app vai de segunda a domingo) */
export function weekStart(iso = toISODate()): string {
  return addDays(iso, -((parseISODate(iso).getDay() + 6) % 7));
}
