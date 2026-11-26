export type Scoring = 'days' | 'checkins' | 'minutes';

export type Profile = {
  id: string;
  display_name: string;
  avatar_path: string | null;
  created_at: string;
  /** push de check-ins, comentários, chat e cutucadas */
  notify_activity: boolean;
  /** push às 20h se ainda não treinou */
  daily_reminder: boolean;
};

export type Author = Pick<Profile, 'display_name' | 'avatar_path'>;

export type Challenge = {
  id: string;
  name: string;
  description: string | null;
  scoring: Scoring;
  start_date: string;
  end_date: string;
  invite_code: string;
  created_by: string;
  created_at: string;
  /** check-ins mais curtos que isso não pontuam */
  min_minutes: number;
  /** no modo check-ins, no máximo 1 ponto por dia */
  one_per_day: boolean;
  /** aposta, tipo "quem perder paga o açaí" */
  stake: string | null;
};

export type ChallengeSummary = Challenge & {
  member_count: number;
  my_rank: number | null;
  my_points: number;
};

export type LeaderboardRow = {
  user_id: string;
  display_name: string;
  avatar_path: string | null;
  checkins: number;
  days: number;
  minutes: number;
  points: number;
  rank: number;
};

export type Checkin = {
  id: string;
  challenge_id: string;
  user_id: string;
  batch_id: string | null;
  activity: string;
  title: string | null;
  description: string | null;
  duration_minutes: number | null;
  photo_path: string | null;
  checkin_date: string;
  created_at: string;
};

export type Reaction = { emoji: string; user_id: string };

export type FeedItem = Checkin & {
  author: Author | null;
  /** nomes dos desafios em que esse treino foi postado */
  challenge_names: string[];
  comment_count: number;
  reactions: Reaction[];
};

export type Comment = {
  id: string;
  checkin_id: string;
  user_id: string;
  content: string;
  created_at: string;
  author: Author | null;
};

export type Message = {
  id: string;
  challenge_id: string;
  user_id: string;
  /** text = mensagem normal; nudge = cutucada em target */
  kind: 'text' | 'nudge';
  target_id: string | null;
  content: string;
  created_at: string;
  author: Author | null;
  target: Author | null;
};
