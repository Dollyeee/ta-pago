-- =====================================================================
-- 004 (v1.2): folga que não quebra a sequência, frases de cobrança,
-- resumo semanal, fim de desafio (último dia + resultado), revanche,
-- prévia do convite e registro de erros do app.
-- Rode no SQL Editor de um banco que já tem até a 003.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Folga: 1 por semana (segunda a domingo); mantém a sequência viva
-- ---------------------------------------------------------------------

create table if not exists public.rest_days (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  day        date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.rest_days enable row level security;

-- cada um vê as próprias folgas e as de quem divide algum desafio com ele
drop policy if exists "rest_days_select" on public.rest_days;
create policy "rest_days_select" on public.rest_days
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.challenge_members a
      join public.challenge_members b on b.challenge_id = a.challenge_id
      where a.user_id = (select auth.uid()) and b.user_id = rest_days.user_id
    )
  );
-- marcar e desmarcar folga é só pelas funções abaixo

create or replace function public.take_rest_day(p_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if p_day is null or p_day not in (today, today - 1) then
    raise exception 'rest_invalid_day';
  end if;
  if exists (select 1 from public.checkins where user_id = auth.uid() and checkin_date = p_day) then
    raise exception 'rest_trained';
  end if;
  if exists (
    select 1 from public.rest_days
    where user_id = auth.uid() and day <> p_day
      and date_trunc('week', day) = date_trunc('week', p_day)
  ) then
    raise exception 'rest_week_used';
  end if;
  insert into public.rest_days (user_id, day) values (auth.uid(), p_day) on conflict do nothing;
end;
$$;

create or replace function public.cancel_rest_day(p_day date)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.rest_days where user_id = (select auth.uid()) and day = p_day;
$$;

revoke execute on function public.take_rest_day(date) from public, anon;
grant execute on function public.take_rest_day(date) to authenticated;
revoke execute on function public.cancel_rest_day(date) from public, anon;
grant execute on function public.cancel_rest_day(date) to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.rest_days;
exception when duplicate_object then null;
end $$;
alter table public.rest_days replica identity full;

-- ---------------------------------------------------------------------
-- Cobrança: frase sorteada (fica no chat e vai na notificação);
-- quem tá de folga hoje não pode ser cobrado
-- ---------------------------------------------------------------------

create or replace function public.prepare_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  phrases text[] := array[
    'Cadê o treino de hoje? 👀',
    'O sofá não paga treino, hein 🛋️',
    'Tá devendo! Paga antes que vire juros 💸',
    'A academia mandou lembrança: tá com saudade 🏋️',
    'Hoje é dia de pagar, não de arregar 🐔',
    'Teu shape tá te esperando 💪',
    'Paga logo que o pódio não espera 🏆',
    'Folga ou migué? A galera quer saber 🤨',
    'Bora, que amanhã a desculpa é outra 😅',
    'O ranking tá te olhando torto 👀'
  ];
begin
  if new.kind = 'nudge' then
    if new.target_id is null or new.target_id = new.user_id or not exists (
      select 1 from public.challenge_members m
      where m.challenge_id = new.challenge_id and m.user_id = new.target_id
    ) then
      raise exception 'invalid_nudge';
    end if;
    new.nudge_day := (now() at time zone 'America/Sao_Paulo')::date;
    if exists (select 1 from public.rest_days r where r.user_id = new.target_id and r.day = new.nudge_day) then
      raise exception 'target_resting';
    end if;
    new.content := phrases[1 + floor(random() * array_length(phrases, 1))::int];
  else
    new.target_id := null;
    new.nudge_day := null;
  end if;
  return new;
end;
$$;

create or replace function public.notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  author text;
  challenge_name text;
begin
  select display_name into author from public.profiles where id = new.user_id;
  select name into challenge_name from public.challenges where id = new.challenge_id;

  if new.kind = 'nudge' then
    perform public.push_to_users(jsonb_build_array(jsonb_build_object(
      'user_id', new.target_id,
      'title', author || ' tá te cobrando 👉',
      'body', new.content || ' · ' || challenge_name,
      'data', jsonb_build_object('url', '/challenge/' || new.challenge_id)
    )));
  else
    perform public.push_to_users((
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', m.user_id,
        'title', author || ' · ' || challenge_name,
        'body', left(new.content, 140),
        'data', jsonb_build_object('url', '/challenge/' || new.challenge_id || '?tab=chat')
      )), '[]'::jsonb)
      from public.challenge_members m
      where m.challenge_id = new.challenge_id and m.user_id <> new.user_id
    ));
  end if;
  return null;
end;
$$;

-- Lembrete das 20h: quem tirou folga hoje não recebe
create or replace function public.send_daily_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform public.push_to_users((
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', u.user_id,
      'title', 'O treino de hoje tá devendo 👀',
      'body', 'Ainda dá tempo de pagar. Não deixa a sequência morrer!',
      'data', jsonb_build_object('url', '/checkin/new')
    )), '[]'::jsonb)
    from (
      select distinct m.user_id
      from public.challenge_members m
      join public.challenges ch on ch.id = m.challenge_id
      where today between ch.start_date and ch.end_date
        and not exists (
          select 1 from public.checkins c where c.user_id = m.user_id and c.checkin_date = today
        )
        and not exists (
          select 1 from public.rest_days r where r.user_id = m.user_id and r.day = today
        )
    ) u
  ), 'reminder');
end;
$$;

-- ---------------------------------------------------------------------
-- Resumo da semana: dias pagos e cobranças recebidas de cada um da galera
-- (só conta o que aconteceu nos desafios em comum com p_user)
-- ---------------------------------------------------------------------

create or replace function public.week_summary_for(p_user uuid, p_week_start date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with my_challenges as (
    select m.challenge_id
    from public.challenge_members m
    join public.challenges ch on ch.id = m.challenge_id
    where m.user_id = p_user
      and ch.start_date <= p_week_start + 6 and ch.end_date >= p_week_start
  ),
  crew as (
    select distinct m.user_id
    from public.challenge_members m
    where m.challenge_id in (select challenge_id from my_challenges)
  ),
  stats as (
    select
      c.user_id,
      p.display_name,
      p.avatar_path,
      (select count(distinct k.checkin_date)
         from public.checkins k
        where k.user_id = c.user_id
          and k.challenge_id in (select challenge_id from my_challenges)
          and k.checkin_date between p_week_start and p_week_start + 6) as days,
      (select count(*)
         from public.messages n
        where n.kind = 'nudge' and n.target_id = c.user_id
          and n.challenge_id in (select challenge_id from my_challenges)
          and n.nudge_day between p_week_start and p_week_start + 6) as nudges
    from crew c
    join public.profiles p on p.id = c.user_id
  )
  select jsonb_build_object(
    'week_start', p_week_start,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', s.user_id, 'display_name', s.display_name, 'avatar_path', s.avatar_path,
        'days', s.days, 'nudges', s.nudges
      ) order by s.days desc, s.nudges asc, s.display_name)
      from stats s
    ), '[]'::jsonb)
  );
$$;
revoke execute on function public.week_summary_for(uuid, date) from public, anon, authenticated;

-- Pro app: a semana atual (ou a que começa em p_week_start) de quem chamou
create or replace function public.week_summary(p_week_start date default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.week_summary_for(
    (select auth.uid()),
    coalesce(p_week_start, date_trunc('week', (now() at time zone 'America/Sao_Paulo')::date)::date)
  );
$$;
revoke execute on function public.week_summary(date) from public, anon;
grant execute on function public.week_summary(date) to authenticated;

-- Mensagens do resumo (separado do envio pra dar pra testar sem notificar ninguém)
create or replace function public.weekly_summary_messages(p_week_start date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  u record;
  summary jsonb;
  me jsonb;
  leader jsonb;
  shamed jsonb;
  leaders int;
  body text;
  result jsonb := '[]'::jsonb;
begin
  for u in
    select distinct m.user_id
    from public.challenge_members m
    join public.challenges ch on ch.id = m.challenge_id
    where ch.start_date <= p_week_start + 6 and ch.end_date >= p_week_start
  loop
    summary := public.week_summary_for(u.user_id, p_week_start);
    select x.value into me from jsonb_array_elements(summary -> 'members') as x(value)
      where (x.value ->> 'user_id')::uuid = u.user_id;
    leader := summary -> 'members' -> 0;
    shamed := null;
    select x.value into shamed from jsonb_array_elements(summary -> 'members') as x(value)
      where (x.value ->> 'nudges')::int > 0 order by (x.value ->> 'nudges')::int desc limit 1;

    body := 'Você pagou ' || coalesce(me ->> 'days', '0') || ' de 7 dias.';
    if jsonb_array_length(summary -> 'members') > 1 and (leader ->> 'days')::int > 0 then
      if (leader ->> 'days')::int = (me ->> 'days')::int then
        body := body || ' Você tá no topo da galera 🏆';
      else
        leaders := (select count(*) from jsonb_array_elements(summary -> 'members') x
                    where (x ->> 'days')::int = (leader ->> 'days')::int);
        body := body || ' ' || split_part(leader ->> 'display_name', ' ', 1)
                || case when leaders > 1 then ' e mais ' || (leaders - 1) || ' lideraram' else ' liderou' end
                || ' com ' || (leader ->> 'days') || '.';
      end if;
    end if;
    if shamed is not null then
      if (shamed ->> 'user_id')::uuid = u.user_id then
        body := body || ' E você foi o caloteiro da semana (' || (shamed ->> 'nudges') || ' cobranças) 😅';
      else
        body := body || ' Caloteiro da semana: ' || split_part(shamed ->> 'display_name', ' ', 1)
                || ' (' || (shamed ->> 'nudges') || ' cobranças) 😅';
      end if;
    end if;

    result := result || jsonb_build_object(
      'user_id', u.user_id,
      'title', 'Resumo da semana 📊',
      'body', body,
      'data', jsonb_build_object('url', '/')
    );
  end loop;
  return result;
end;
$$;
revoke execute on function public.weekly_summary_messages(date) from public, anon, authenticated;

create or replace function public.send_weekly_summaries()
returns void
language sql
security definer
set search_path = ''
as $$
  select public.push_to_users(
    public.weekly_summary_messages(date_trunc('week', (now() at time zone 'America/Sao_Paulo')::date)::date),
    'activity'
  );
$$;
revoke execute on function public.send_weekly_summaries() from public, anon, authenticated;

-- domingo 21h em Brasília = segunda 00h UTC
select cron.unschedule('ta-pago-resumo-semanal') where exists (select 1 from cron.job where jobname = 'ta-pago-resumo-semanal');
select cron.schedule('ta-pago-resumo-semanal', '0 0 * * 1', 'select public.send_weekly_summaries()');

-- ---------------------------------------------------------------------
-- Fim de desafio: aviso no último dia e o resultado no dia seguinte
-- ---------------------------------------------------------------------

alter table public.challenges
  add column if not exists rematch_of uuid references public.challenges (id) on delete set null;

-- pontos de cada um conforme a pontuação do desafio
create or replace function public.challenge_points(cid uuid)
returns table (user_id uuid, display_name text, points bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select l.user_id, l.display_name,
    case ch.scoring when 'checkins' then l.checkins when 'minutes' then l.minutes else l.days end as points
  from public.challenge_leaderboard(cid) l
  join public.challenges ch on ch.id = cid;
$$;
revoke execute on function public.challenge_points(uuid) from public, anon, authenticated;

create or replace function public.challenge_milestone_messages(p_today date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ch record;
  top_points bigint;
  low_points bigint;
  champions text;
  losers text;
  unit text;
  body text;
  result jsonb := '[]'::jsonb;
begin
  -- último dia
  for ch in select * from public.challenges where end_date = p_today and start_date < p_today loop
    result := result || coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id,
        'title', '🏁 Último dia do ' || ch.name || '!',
        'body', 'Quem tá devendo ainda dá tempo de pagar. Amanhã sai o resultado 👀',
        'data', jsonb_build_object('url', '/challenge/' || ch.id)
      ))
      from public.challenge_members m where m.challenge_id = ch.id
    ), '[]'::jsonb);
  end loop;

  -- resultado (o desafio acabou ontem)
  for ch in select * from public.challenges where end_date = p_today - 1 loop
    select max(points), min(points) into top_points, low_points from public.challenge_points(ch.id);
    if top_points is null or top_points = 0 then
      continue; -- ninguém pontuou: sem festa
    end if;
    select string_agg(split_part(display_name, ' ', 1), ' e ' order by display_name) into champions
      from public.challenge_points(ch.id) where points = top_points;
    select string_agg(split_part(display_name, ' ', 1), ' e ' order by display_name) into losers
      from public.challenge_points(ch.id) where points = low_points;
    unit := case ch.scoring when 'checkins' then 'treinos' when 'minutes' then 'min' else 'dias' end;

    body := champions || case when position(' e ' in champions) > 0 then ' empataram' else ' levou' end
            || ' com ' || top_points || ' ' || unit || '.';
    if ch.stake is not null and low_points < top_points then
      body := body || ' Quem paga: ' || losers || ' 😅';
    end if;

    result := result || coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id,
        'title', '🏆 ' || ch.name || ' acabou!',
        'body', body,
        'data', jsonb_build_object('url', '/challenge/' || ch.id)
      ))
      from public.challenge_members m where m.challenge_id = ch.id
    ), '[]'::jsonb);
  end loop;
  return result;
end;
$$;
revoke execute on function public.challenge_milestone_messages(date) from public, anon, authenticated;

create or replace function public.send_challenge_milestones()
returns void
language sql
security definer
set search_path = ''
as $$
  select public.push_to_users(
    public.challenge_milestone_messages((now() at time zone 'America/Sao_Paulo')::date),
    'activity'
  );
$$;
revoke execute on function public.send_challenge_milestones() from public, anon, authenticated;

-- todo dia ao meio-dia em Brasília (15h UTC)
select cron.unschedule('ta-pago-marcos-desafio') where exists (select 1 from cron.job where jobname = 'ta-pago-marcos-desafio');
select cron.schedule('ta-pago-marcos-desafio', '0 15 * * *', 'select public.send_challenge_milestones()');

-- Revanche: novo desafio com as mesmas regras e a mesma galera (todo mundo já entra;
-- quem não quiser é só arregar). Se já existe revanche, devolve ela.
create or replace function public.create_rematch(p_challenge uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  old public.challenges;
  new_id uuid;
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  caller text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select * into old from public.challenges where id = p_challenge;
  if old.id is null or not exists (
    select 1 from public.challenge_members where challenge_id = p_challenge and user_id = auth.uid()
  ) then
    raise exception 'not_member';
  end if;
  if old.end_date >= today then
    raise exception 'rematch_not_ended';
  end if;

  select id into new_id from public.challenges where rematch_of = p_challenge;
  if new_id is not null then
    insert into public.challenge_members (challenge_id, user_id) values (new_id, auth.uid()) on conflict do nothing;
    return new_id;
  end if;

  insert into public.challenges (name, description, scoring, start_date, end_date, created_by,
                                 min_minutes, one_per_day, stake, rematch_of)
  values (left('Revanche: ' || old.name, 60), old.description, old.scoring, today,
          today + (old.end_date - old.start_date), auth.uid(),
          old.min_minutes, old.one_per_day, old.stake, old.id)
  returning id into new_id;

  insert into public.challenge_members (challenge_id, user_id)
  select new_id, m.user_id from public.challenge_members m where m.challenge_id = p_challenge
  on conflict do nothing;

  select display_name into caller from public.profiles where id = auth.uid();
  perform public.push_to_users((
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', m.user_id,
      'title', 'Revanche! 🔁',
      'body', split_part(caller, ' ', 1) || ' chamou a galera do ' || old.name || ' pra revanche. Você já tá dentro.',
      'data', jsonb_build_object('url', '/challenge/' || new_id)
    )), '[]'::jsonb)
    from public.challenge_members m
    where m.challenge_id = new_id and m.user_id <> auth.uid()
  ));
  return new_id;
end;
$$;
revoke execute on function public.create_rematch(uuid) from public, anon;
grant execute on function public.create_rematch(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Convite: prévia do desafio pelo código (antes de entrar)
-- ---------------------------------------------------------------------

create or replace function public.challenge_preview(code text)
returns table (id uuid, name text, member_count bigint, start_date date, end_date date, already_member boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select ch.id, ch.name,
    (select count(*) from public.challenge_members m where m.challenge_id = ch.id),
    ch.start_date, ch.end_date,
    exists (select 1 from public.challenge_members m where m.challenge_id = ch.id and m.user_id = (select auth.uid()))
  from public.challenges ch
  where ch.invite_code = upper(trim(code));
$$;
revoke execute on function public.challenge_preview(text) from public, anon;
grant execute on function public.challenge_preview(text) to authenticated;

-- ---------------------------------------------------------------------
-- Erros do app: o app manda, ninguém lê pelo app (só pelo painel / SQL)
-- ---------------------------------------------------------------------

create table if not exists public.app_errors (
  id         bigint generated always as identity primary key,
  user_id    uuid references public.profiles (id) on delete set null,
  message    text not null,
  stack      text,
  context    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists app_errors_created_idx on public.app_errors (created_at desc);
alter table public.app_errors enable row level security;

create or replace function public.report_app_error(p_message text, p_stack text default null, p_context jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  -- limite pra ninguém lotar a tabela: 30 por pessoa por hora, 100 por hora sem login
  max_per_hour int := case when auth.uid() is null then 100 else 30 end;
begin
  if (select count(*) from public.app_errors
      where user_id is not distinct from uid and created_at > now() - interval '1 hour') >= max_per_hour then
    return;
  end if;
  insert into public.app_errors (user_id, message, stack, context)
  values (
    uid,
    left(coalesce(nullif(trim(p_message), ''), '(sem mensagem)'), 1000),
    left(p_stack, 8000),
    case when pg_column_size(p_context) <= 4000 then coalesce(p_context, '{}'::jsonb) else '{}'::jsonb end
  );
end;
$$;
revoke execute on function public.report_app_error(text, text, jsonb) from public;
grant execute on function public.report_app_error(text, text, jsonb) to anon, authenticated;

-- erros com mais de 60 dias saem toda semana
select cron.unschedule('ta-pago-limpa-erros') where exists (select 1 from cron.job where jobname = 'ta-pago-limpa-erros');
select cron.schedule('ta-pago-limpa-erros', '30 7 * * 0', $$delete from public.app_errors where created_at < now() - interval '60 days'$$);
