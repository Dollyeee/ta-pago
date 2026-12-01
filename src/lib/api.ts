import { PHOTOS_BUCKET, supabase } from '@/lib/supabase';
import type {
  Author,
  Challenge,
  ChallengeSummary,
  Checkin,
  Comment,
  FeedItem,
  LeaderboardRow,
  Message,
  Profile,
  Reaction,
  Scoring,
} from '@/lib/types';

/** Mensagens de erro do Supabase em português */
export function friendlyError(error: unknown): string {
  const message =
    typeof error === 'object' && error && 'message' in error ? String(error.message) : String(error);
  if (/invalid login credentials/i.test(message)) return 'Email ou senha incorretos.';
  if (/user already registered/i.test(message)) return 'Já existe uma conta com esse email.';
  if (/password should be at least/i.test(message)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/email not confirmed/i.test(message)) return 'Confirme seu email antes de entrar.';
  if (/unable to validate email|invalid format/i.test(message)) return 'Esse email não parece válido.';
  if (/rate limit/i.test(message)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  if (/invalid_code/i.test(message)) return 'Código inválido. Confere com quem te convidou.';
  if (/row-level security/i.test(message)) return 'Sem permissão pra isso (o desafio está no período certo?).';
  if (/network request failed|failed to fetch/i.test(message)) return 'Sem conexão com a internet.';
  if (/messages_one_nudge_per_day|duplicate key/i.test(message)) return 'Já cobrou essa pessoa hoje. Deixa ela respirar 😅';
  if (/invalid_nudge/i.test(message)) return 'Não dá pra cobrar essa pessoa.';
  if (/target_resting/i.test(message)) return 'Hoje é dia de folga dessa pessoa. Deixa ela descansar 😴';
  if (/rest_trained/i.test(message)) return 'Você já pagou treino nesse dia, não precisa de folga 💪';
  if (/rest_week_used/i.test(message)) return 'Você já usou a folga dessa semana. Semana que vem tem outra 😉';
  if (/rest_invalid_day/i.test(message)) return 'A folga vale só pra hoje ou ontem.';
  if (/rematch_not_ended/i.test(message)) return 'A revanche só rola depois que o desafio acabar.';
  if (/not_member/i.test(message)) return 'Você não tá nesse desafio.';
  if (/token has expired|otp.*(expired|invalid)|invalid.*otp/i.test(message)) return 'Código inválido ou expirado. Peça outro.';
  if (/should be different from the old/i.test(message)) return 'A nova senha precisa ser diferente da atual.';
  if (/for security purposes/i.test(message)) return 'Espere alguns segundos antes de pedir outro código.';
  if (/permission denied/i.test(message)) return 'Sem permissão pra isso.';
  return message;
}

function check<T>({ data, error }: { data: T; error: unknown }): T {
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------
// Perfil
// ---------------------------------------------------------------------

export async function fetchProfile(userId: string): Promise<Profile | null> {
  return check(await supabase.from('profiles').select('*').eq('id', userId).maybeSingle());
}

export async function updateProfile(
  userId: string,
  changes: Partial<Pick<Profile, 'display_name' | 'avatar_path' | 'notify_activity' | 'daily_reminder'>>
) {
  check(await supabase.from('profiles').update(changes).eq('id', userId));
}

export type StatRow = Pick<
  Checkin,
  'id' | 'batch_id' | 'checkin_date' | 'duration_minutes' | 'activity' | 'created_at'
>;
export type MyStats = { checkins: number; days: number; minutes: number; dates: string[]; rows: StatRow[] };

/** Totais de um usuário. Pra amigos, só conta o que aparece nos desafios em comum (RLS). */
export async function fetchMyStats(userId: string): Promise<MyStats> {
  const rows = check(
    await supabase
      .from('checkins')
      .select('id, batch_id, checkin_date, duration_minutes, activity, created_at')
      .eq('user_id', userId)
  ) as StatRow[];

  // o mesmo treino postado em 2 desafios conta uma vez só
  const batches = new Map<string, (typeof rows)[number]>();
  for (const r of rows) batches.set(r.batch_id ?? r.id, r);
  const unique = [...batches.values()];
  const dates = [...new Set(unique.map((r) => r.checkin_date))];

  return {
    checkins: unique.length,
    days: dates.length,
    minutes: unique.reduce((sum, r) => sum + (r.duration_minutes ?? 0), 0),
    dates,
    rows: unique,
  };
}

// ---------------------------------------------------------------------
// Desafios
// ---------------------------------------------------------------------

export function pointsFor(row: Pick<LeaderboardRow, 'days' | 'checkins' | 'minutes'>, scoring: Scoring) {
  if (scoring === 'checkins') return row.checkins;
  if (scoring === 'minutes') return row.minutes;
  return row.days;
}

export async function fetchLeaderboard(challengeId: string, scoring: Scoring): Promise<LeaderboardRow[]> {
  const rows = check(await supabase.rpc('challenge_leaderboard', { cid: challengeId })) as Omit<
    LeaderboardRow,
    'points' | 'rank'
  >[];

  const scored = (rows ?? []).map((r) => {
    const base = { ...r, checkins: Number(r.checkins), days: Number(r.days), minutes: Number(r.minutes) };
    return { ...base, points: pointsFor(base, scoring), rank: 0 };
  });
  scored.sort(
    (a, b) =>
      b.points - a.points || b.checkins - a.checkins || a.display_name.localeCompare(b.display_name)
  );
  // empate divide a posição (1, 1, 3...)
  scored.forEach((r, i) => {
    r.rank = i > 0 && r.points === scored[i - 1].points ? scored[i - 1].rank : i + 1;
  });
  return scored;
}

export async function fetchMyChallenges(userId: string): Promise<ChallengeSummary[]> {
  const rows = check(
    await supabase
      .from('challenges')
      .select('*, members:challenge_members(count)')
      .order('end_date', { ascending: false })
  ) as (Challenge & { members: { count: number }[] })[];

  return Promise.all(
    rows.map(async ({ members, ...challenge }) => {
      const board = await fetchLeaderboard(challenge.id, challenge.scoring);
      const me = board.find((r) => r.user_id === userId);
      return {
        ...challenge,
        member_count: members[0]?.count ?? board.length,
        my_rank: me && me.points > 0 ? me.rank : null,
        my_points: me?.points ?? 0,
      };
    })
  );
}

/** Lista simples dos meus desafios (sem ranking), pra escolher onde postar o check-in */
export async function fetchChallengesList(): Promise<Challenge[]> {
  return check(await supabase.from('challenges').select('*').order('end_date', { ascending: true })) ?? [];
}

export async function fetchChallenge(id: string): Promise<Challenge | null> {
  return check(await supabase.from('challenges').select('*').eq('id', id).maybeSingle());
}

export async function createChallenge(
  input: Pick<Challenge, 'name' | 'description' | 'scoring' | 'start_date' | 'end_date'> &
    Partial<Pick<Challenge, 'min_minutes' | 'one_per_day' | 'stake'>>
): Promise<Challenge> {
  const created = check(await supabase.from('challenges').insert(input).select().single());
  if (!created) throw new Error('O desafio não foi criado');
  return created;
}

export type ChallengeChanges = Partial<
  Pick<Challenge, 'name' | 'description' | 'start_date' | 'end_date' | 'min_minutes' | 'one_per_day' | 'stake'>
>;

/** Só o dono consegue (RLS); código de convite e dono não mudam */
export async function updateChallenge(challengeId: string, changes: ChallengeChanges) {
  check(await supabase.from('challenges').update(changes).eq('id', challengeId));
}

/** Dono tira alguém do desafio */
export async function removeMember(challengeId: string, userId: string) {
  const removed = check(
    await supabase.from('challenge_members').delete().eq('challenge_id', challengeId).eq('user_id', userId).select()
  );
  if (!removed?.length) throw new Error('Sem permissão pra isso.');
}

/** Quem já fez check-in hoje nesse desafio */
// ---------------------------------------------------------------------
// Folga (1 por semana, mantém a sequência)
// ---------------------------------------------------------------------

/** Dias de folga de alguém (eu ou um amigo de desafio) */
export async function fetchRestDays(userId: string): Promise<string[]> {
  const rows = check(await supabase.from('rest_days').select('day').eq('user_id', userId)) as { day: string }[];
  return rows.map((r) => r.day);
}

/** Quem dessa lista tirou folga no dia */
export async function fetchRestingOn(userIds: string[], day: string): Promise<Set<string>> {
  if (!userIds.length) return new Set();
  const rows = check(
    await supabase.from('rest_days').select('user_id').in('user_id', userIds).eq('day', day)
  ) as { user_id: string }[];
  return new Set(rows.map((r) => r.user_id));
}

export async function takeRestDay(day: string) {
  check(await supabase.rpc('take_rest_day', { p_day: day }));
}

export async function cancelRestDay(day: string) {
  check(await supabase.rpc('cancel_rest_day', { p_day: day }));
}

// ---------------------------------------------------------------------
// Resumo da semana
// ---------------------------------------------------------------------

export type WeekMember = { user_id: string; display_name: string; avatar_path: string | null; days: number; nudges: number };
export type WeekSummary = { week_start: string; members: WeekMember[] };

/** Dias pagos e cobranças recebidas por cada um da galera na semana atual (segunda a domingo) */
export async function fetchWeekSummary(): Promise<WeekSummary> {
  return check(await supabase.rpc('week_summary')) as WeekSummary;
}

// ---------------------------------------------------------------------
// Erros do app (vão pra tabela app_errors; ninguém lê pelo app)
// ---------------------------------------------------------------------

export async function reportAppError(message: string, stack: string | null, context: Record<string, unknown>) {
  await supabase.rpc('report_app_error', { p_message: message, p_stack: stack, p_context: context });
}

export async function fetchTrainedToday(challengeId: string, today: string): Promise<Set<string>> {
  const rows = check(
    await supabase.from('checkins').select('user_id').eq('challenge_id', challengeId).eq('checkin_date', today)
  ) as { user_id: string }[];
  return new Set(rows.map((r) => r.user_id));
}

/** Quantas vezes o usuário terminou em 1º num desafio encerrado (entre os que eu enxergo) */
export async function fetchChampionCount(userId: string, today: string): Promise<number> {
  const memberships = check(
    await supabase
      .from('challenge_members')
      .select('challenge:challenges!challenge_members_challenge_id_fkey(id, scoring, end_date)')
      .eq('user_id', userId)
  ) as unknown as { challenge: Pick<Challenge, 'id' | 'scoring' | 'end_date'> | null }[];
  const ended = memberships
    .map((m) => m.challenge)
    .filter((c): c is Pick<Challenge, 'id' | 'scoring' | 'end_date'> => !!c && c.end_date < today);
  const boards = await Promise.all(ended.map((c) => fetchLeaderboard(c.id, c.scoring)));
  return boards.filter((board) => board.some((r) => r.user_id === userId && r.rank === 1 && r.points > 0)).length;
}

export async function joinChallenge(code: string): Promise<string> {
  return check(await supabase.rpc('join_challenge', { code })) as string;
}

export type ChallengePreview = {
  id: string;
  name: string;
  member_count: number;
  start_date: string;
  end_date: string;
  already_member: boolean;
};

/** Desafio de um código de convite, antes de entrar (null se o código não existe) */
export async function fetchChallengePreview(code: string): Promise<ChallengePreview | null> {
  const rows = check(await supabase.rpc('challenge_preview', { code })) as ChallengePreview[];
  return rows[0] ?? null;
}

/** Revanche: desafio novo com as mesmas regras e a mesma galera. Devolve o id. */
export async function createRematch(challengeId: string): Promise<string> {
  return check(await supabase.rpc('create_rematch', { p_challenge: challengeId })) as string;
}

/** A revanche de um desafio, se já foi criada (e eu enxergo) */
export async function fetchRematchId(challengeId: string): Promise<string | null> {
  const row = check(
    await supabase.from('challenges').select('id').eq('rematch_of', challengeId).maybeSingle()
  ) as { id: string } | null;
  return row?.id ?? null;
}

export async function leaveChallenge(challengeId: string, userId: string) {
  check(
    await supabase.from('challenge_members').delete().eq('challenge_id', challengeId).eq('user_id', userId)
  );
}

export async function deleteChallenge(challengeId: string) {
  check(await supabase.from('challenges').delete().eq('id', challengeId));
}

// ---------------------------------------------------------------------
// Check-ins e feed
// ---------------------------------------------------------------------

const FEED_SELECT = `
  id, challenge_id, user_id, batch_id, activity, title, description, duration_minutes,
  photo_path, checkin_date, created_at,
  author:profiles!checkins_user_id_fkey(display_name, avatar_path),
  challenge:challenges!checkins_challenge_id_fkey(name),
  comments!comments_checkin_id_fkey(count),
  reactions!reactions_checkin_id_fkey(emoji, user_id)
`;

type FeedRow = Checkin & {
  author: Author | null;
  challenge: { name: string } | null;
  comments: { count: number }[];
  reactions: Reaction[];
};

function toFeedItem(row: FeedRow): FeedItem {
  const { challenge, comments, ...rest } = row;
  return {
    ...rest,
    challenge_names: challenge ? [challenge.name] : [],
    comment_count: comments[0]?.count ?? 0,
  };
}

export const FEED_PAGE_SIZE = 30;

/**
 * Feed de check-ins. Com challengeId, só daquele desafio; sem, de todos os meus desafios
 * (o RLS já limita), juntando o mesmo treino postado em vários desafios num card só.
 */
export async function fetchFeed(opts: { challengeId?: string; userId?: string; before?: string } = {}): Promise<{
  items: FeedItem[];
  cursor: string | null;
}> {
  let query = supabase
    .from('checkins')
    .select(FEED_SELECT)
    .order('created_at', { ascending: false })
    .limit(FEED_PAGE_SIZE);
  if (opts.challengeId) query = query.eq('challenge_id', opts.challengeId);
  if (opts.userId) query = query.eq('user_id', opts.userId);
  if (opts.before) query = query.lt('created_at', opts.before);

  const rows = check(await query) as unknown as FeedRow[];
  const cursor = rows.length === FEED_PAGE_SIZE ? rows[rows.length - 1].created_at : null;

  if (opts.challengeId) return { items: rows.map(toFeedItem), cursor };

  const grouped = new Map<string, FeedItem>();
  for (const row of rows) {
    const key = row.batch_id ?? row.id;
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, toFeedItem(row));
    } else if (row.challenge) {
      existing.challenge_names.push(row.challenge.name);
    }
  }
  return { items: [...grouped.values()], cursor };
}

export async function fetchCheckin(id: string): Promise<FeedItem | null> {
  const row = check(await supabase.from('checkins').select(FEED_SELECT).eq('id', id).maybeSingle()) as
    | FeedRow
    | null;
  return row ? toFeedItem(row) : null;
}

export type NewCheckin = Pick<
  Checkin,
  'activity' | 'title' | 'description' | 'duration_minutes' | 'photo_path' | 'checkin_date'
>;

export async function createCheckins(input: NewCheckin, challengeIds: string[]) {
  const batch_id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  check(
    await supabase
      .from('checkins')
      .insert(challengeIds.map((challenge_id) => ({ ...input, challenge_id, batch_id })))
  );
}

export type CheckinChanges = Partial<Pick<Checkin, 'activity' | 'title' | 'description' | 'duration_minutes'>>;

/** Edita o check-in e as cópias dele nos outros desafios (data e foto não mudam) */
export async function updateCheckin(item: Pick<Checkin, 'id' | 'batch_id'>, changes: CheckinChanges) {
  const query = supabase.from('checkins').update(changes);
  check(await (item.batch_id ? query.eq('batch_id', item.batch_id) : query.eq('id', item.id)));
}

/** Apaga o check-in (e as cópias dele nos outros desafios), junto com a foto */
export async function deleteCheckin(item: Pick<Checkin, 'id' | 'batch_id' | 'photo_path'>) {
  const query = supabase.from('checkins').delete();
  check(await (item.batch_id ? query.eq('batch_id', item.batch_id) : query.eq('id', item.id)));
  if (item.photo_path) await deletePhoto(item.photo_path);
}

/** Tira a foto do Storage. Se falhar, só sobra um arquivo órfão, então não interrompe nada. */
export async function deletePhoto(path: string) {
  try {
    await supabase.storage.from(PHOTOS_BUCKET).remove([path]);
  } catch {
    // sem internet etc.: ignora
  }
}

export async function toggleReaction(checkinId: string, userId: string, emoji: string, active: boolean) {
  if (active) {
    check(
      await supabase
        .from('reactions')
        .delete()
        .eq('checkin_id', checkinId)
        .eq('user_id', userId)
        .eq('emoji', emoji)
    );
  } else {
    // challenge_id é preenchido pelo trigger no banco
    check(await supabase.from('reactions').insert({ checkin_id: checkinId, emoji }));
  }
}

// ---------------------------------------------------------------------
// Comentários e chat
// ---------------------------------------------------------------------

export async function fetchComments(checkinId: string): Promise<Comment[]> {
  return check(
    await supabase
      .from('comments')
      .select('id, checkin_id, user_id, content, created_at, author:profiles!comments_user_id_fkey(display_name, avatar_path)')
      .eq('checkin_id', checkinId)
      .order('created_at', { ascending: true })
  ) as unknown as Comment[];
}

export async function addComment(checkinId: string, content: string) {
  // challenge_id é preenchido pelo trigger no banco
  check(await supabase.from('comments').insert({ checkin_id: checkinId, content }));
}

export async function deleteComment(id: string) {
  check(await supabase.from('comments').delete().eq('id', id));
}

/** Últimas mensagens, da mais nova pra mais antiga (pra FlatList invertida) */
export async function fetchMessages(challengeId: string): Promise<Message[]> {
  return check(
    await supabase
      .from('messages')
      .select(
        'id, challenge_id, user_id, kind, target_id, content, created_at, author:profiles!messages_user_id_fkey(display_name, avatar_path), target:profiles!messages_target_id_fkey(display_name, avatar_path)'
      )
      .eq('challenge_id', challengeId)
      .order('created_at', { ascending: false })
      .limit(100)
  ) as unknown as Message[];
}

export async function sendMessage(challengeId: string, content: string) {
  check(await supabase.from('messages').insert({ challenge_id: challengeId, content }));
}

/** Cutucar quem ainda não treinou hoje (vira aviso no chat + notificação pra pessoa) */
export async function nudge(challengeId: string, targetId: string) {
  // o conteúdo é definido pelo banco
  check(await supabase.from('messages').insert({ challenge_id: challengeId, kind: 'nudge', target_id: targetId, content: '👉' }));
}

// ---------------------------------------------------------------------
// Notificações e conta
// ---------------------------------------------------------------------

export async function registerPushToken(token: string) {
  check(await supabase.rpc('register_push_token', { p_token: token }));
}

export async function unregisterPushToken(token: string) {
  check(await supabase.rpc('unregister_push_token', { p_token: token }));
}

/** Web app: guarda a assinatura Web Push deste navegador */
export async function registerWebPush(endpoint: string, p256dh: string, auth: string) {
  check(await supabase.rpc('register_web_push', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth }));
}

export async function unregisterWebPush(endpoint: string) {
  check(await supabase.rpc('unregister_web_push', { p_endpoint: endpoint }));
}

/** Apaga as fotos da pessoa, depois a conta (os desafios que ela criou passam pra outro participante) */
export async function deleteMyAccount(userId: string) {
  const bucket = supabase.storage.from(PHOTOS_BUCKET);
  for (;;) {
    const { data: files, error } = await bucket.list(userId, { limit: 100 });
    if (error || !files?.length) break;
    const { data: removed } = await bucket.remove(files.map((file) => `${userId}/${file.name}`));
    if (!removed?.length) break;
  }
  check(await supabase.rpc('delete_my_account'));
  await supabase.auth.signOut({ scope: 'local' });
}
