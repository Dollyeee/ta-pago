-- =====================================================================
-- Bora Treinar — schema do banco (Supabase)
--
-- Como usar (projeto novo): no painel do Supabase, abra "SQL Editor" > "New query",
-- cole este arquivo inteiro e clique em "Run". Rode uma única vez,
-- num projeto novo.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------

-- Gera códigos de convite tipo "K7P2QM" (sem 0/O/1/I pra não confundir)
create or replace function public.generate_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 6);
$$;

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar_path  text,
  created_at   timestamptz not null default now()
);

create table public.challenges (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  description text check (char_length(description) <= 500),
  -- days = dias treinados (no máx. 1 ponto por dia), checkins = cada check-in vale 1, minutes = minutos somados
  scoring     text not null default 'days' check (scoring in ('days', 'checkins', 'minutes')),
  start_date  date not null,
  end_date    date not null,
  invite_code text not null unique default public.generate_invite_code(),
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  check (end_date >= start_date)
);

create table public.challenge_members (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  joined_at    timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create index challenge_members_user_idx on public.challenge_members (user_id);

create table public.checkins (
  id               uuid primary key default gen_random_uuid(),
  challenge_id     uuid not null references public.challenges (id) on delete cascade,
  user_id          uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- o mesmo treino postado em vários desafios ao mesmo tempo compartilha o batch_id
  batch_id         text,
  activity         text not null default 'other',
  title            text check (char_length(title) <= 80),
  description      text check (char_length(description) <= 1000),
  duration_minutes int check (duration_minutes between 0 and 1440),
  photo_path       text,
  checkin_date     date not null,
  created_at       timestamptz not null default now()
);
create index checkins_challenge_idx on public.checkins (challenge_id, created_at desc);
create index checkins_user_idx on public.checkins (user_id, checkin_date);
create index checkins_batch_idx on public.checkins (batch_id);

create table public.comments (
  id           uuid primary key default gen_random_uuid(),
  checkin_id   uuid not null references public.checkins (id) on delete cascade,
  -- preenchido automaticamente pelo trigger a partir do check-in
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content      text not null check (char_length(content) between 1 and 500),
  created_at   timestamptz not null default now()
);
create index comments_checkin_idx on public.comments (checkin_id, created_at);

create table public.reactions (
  checkin_id   uuid not null references public.checkins (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- preenchido automaticamente pelo trigger a partir do check-in
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  emoji        text not null check (char_length(emoji) between 1 and 16),
  created_at   timestamptz not null default now(),
  primary key (checkin_id, user_id, emoji)
);
create index reactions_challenge_idx on public.reactions (challenge_id);

create table public.messages (
  id           uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content      text not null check (char_length(content) between 1 and 1000),
  created_at   timestamptz not null default now()
);
create index messages_challenge_idx on public.messages (challenge_id, created_at desc);


-- ---------------------------------------------------------------------
-- Funções e triggers
-- ---------------------------------------------------------------------

-- O usuário logado participa do desafio? (security definer evita recursão nas policies)
create or replace function public.is_member(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.challenge_members m
    where m.challenge_id = cid and m.user_id = (select auth.uid())
  );
$$;

-- Cria o perfil quando alguém se cadastra
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1)), 40)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Quem cria o desafio já entra nele
create or replace function public.handle_new_challenge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.challenge_members (challenge_id, user_id) values (new.id, new.created_by);
  return new;
end;
$$;

create trigger on_challenge_created
  after insert on public.challenges
  for each row execute function public.handle_new_challenge();

-- Comentários e reações herdam o challenge_id do check-in
create or replace function public.set_challenge_from_checkin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select c.challenge_id into new.challenge_id from public.checkins c where c.id = new.checkin_id;
  return new;
end;
$$;

create trigger comments_set_challenge
  before insert on public.comments
  for each row execute function public.set_challenge_from_checkin();

create trigger reactions_set_challenge
  before insert on public.reactions
  for each row execute function public.set_challenge_from_checkin();

-- Entrar num desafio pelo código de convite
create or replace function public.join_challenge(code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select id into cid from public.challenges where invite_code = upper(trim(code));
  if cid is null then
    raise exception 'invalid_code';
  end if;

  insert into public.challenge_members (challenge_id, user_id)
  values (cid, auth.uid())
  on conflict do nothing;

  return cid;
end;
$$;

-- Ranking: totais de cada participante dentro do período do desafio
create or replace function public.challenge_leaderboard(cid uuid)
returns table (
  user_id     uuid,
  display_name text,
  avatar_path text,
  checkins    bigint,
  days        bigint,
  minutes     bigint
)
language sql
stable
set search_path = ''
as $$
  select
    m.user_id,
    p.display_name,
    p.avatar_path,
    count(c.id)                          as checkins,
    count(distinct c.checkin_date)       as days,
    coalesce(sum(c.duration_minutes), 0) as minutes
  from public.challenge_members m
  join public.challenges ch on ch.id = m.challenge_id
  join public.profiles p on p.id = m.user_id
  left join public.checkins c
    on c.challenge_id = m.challenge_id
   and c.user_id = m.user_id
   and c.checkin_date between ch.start_date and ch.end_date
  where m.challenge_id = cid
  group by m.user_id, p.display_name, p.avatar_path;
$$;

revoke execute on function public.join_challenge(text) from public, anon;
grant execute on function public.join_challenge(text) to authenticated;
revoke execute on function public.challenge_leaderboard(uuid) from public, anon;
grant execute on function public.challenge_leaderboard(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- Segurança (Row Level Security): cada um só vê os desafios em que está
-- ---------------------------------------------------------------------

alter table public.profiles          enable row level security;
alter table public.challenges        enable row level security;
alter table public.challenge_members enable row level security;
alter table public.checkins          enable row level security;
alter table public.comments          enable row level security;
alter table public.reactions         enable row level security;
alter table public.messages          enable row level security;

grant select, insert, update, delete on
  public.profiles, public.challenges, public.challenge_members,
  public.checkins, public.comments, public.reactions, public.messages
to authenticated;

-- profiles
create policy "profiles_select" on public.profiles
  for select to authenticated using (true);
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- challenges ("or created_by" permite o insert ... returning antes do trigger rodar)
create policy "challenges_select" on public.challenges
  for select to authenticated
  using (public.is_member(id) or created_by = (select auth.uid()));
create policy "challenges_insert" on public.challenges
  for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "challenges_update_owner" on public.challenges
  for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));
create policy "challenges_delete_owner" on public.challenges
  for delete to authenticated
  using (created_by = (select auth.uid()));

-- challenge_members (entrar é só pela função join_challenge)
create policy "members_select" on public.challenge_members
  for select to authenticated using (public.is_member(challenge_id));
create policy "members_leave" on public.challenge_members
  for delete to authenticated using (user_id = (select auth.uid()));

-- checkins
create policy "checkins_select" on public.checkins
  for select to authenticated using (public.is_member(challenge_id));
create policy "checkins_insert" on public.checkins
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_member(challenge_id)
    and exists (
      select 1 from public.challenges ch
      where ch.id = challenge_id and checkin_date between ch.start_date and ch.end_date
    )
  );
create policy "checkins_update_own" on public.checkins
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_member(challenge_id));
create policy "checkins_delete_own" on public.checkins
  for delete to authenticated using (user_id = (select auth.uid()));

-- comments
create policy "comments_select" on public.comments
  for select to authenticated using (public.is_member(challenge_id));
create policy "comments_insert" on public.comments
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(challenge_id));
create policy "comments_delete_own" on public.comments
  for delete to authenticated using (user_id = (select auth.uid()));

-- reactions
create policy "reactions_select" on public.reactions
  for select to authenticated using (public.is_member(challenge_id));
create policy "reactions_insert" on public.reactions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(challenge_id));
create policy "reactions_delete_own" on public.reactions
  for delete to authenticated using (user_id = (select auth.uid()));

-- messages (chat)
create policy "messages_select" on public.messages
  for select to authenticated using (public.is_member(challenge_id));
create policy "messages_insert" on public.messages
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(challenge_id));


-- ---------------------------------------------------------------------
-- Tempo real
-- ---------------------------------------------------------------------

alter publication supabase_realtime add table
  public.challenge_members, public.checkins, public.comments, public.reactions, public.messages;

-- necessário pra receber eventos de DELETE filtrados por coluna
alter table public.challenge_members replica identity full;
alter table public.checkins          replica identity full;
alter table public.comments          replica identity full;
alter table public.reactions         replica identity full;


-- ---------------------------------------------------------------------
-- Fotos (Storage): leitura pública pela URL, cada um só envia/apaga na própria pasta.
-- O remove() da API precisa enxergar o arquivo (select) pra conseguir apagar.
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "photos_insert_own_folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.jwt() ->> 'sub')
  );

create policy "photos_select_own_folder" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.jwt() ->> 'sub')
  );

create policy "photos_delete_own_folder" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.jwt() ->> 'sub')
  );


-- =====================================================================
-- Bora Treinar v1.1 — regras do desafio, cutucar, edição, notificações,
-- excluir conta. Rode no SQL Editor de um banco que já tem o schema.sql v1.0.
-- (O schema.sql já inclui este arquivo no final, pra instalações novas.)
-- =====================================================================


-- ---------------------------------------------------------------------
-- Regras do desafio
-- ---------------------------------------------------------------------

alter table public.challenges
  -- check-ins mais curtos que isso não contam pontos
  add column if not exists min_minutes int not null default 0 check (min_minutes between 0 and 600),
  -- no modo "check-ins": no máximo 1 ponto por dia
  add column if not exists one_per_day boolean not null default false,
  -- "quem perder paga o açaí"
  add column if not exists stake text check (char_length(stake) <= 140);

create or replace function public.challenge_leaderboard(cid uuid)
returns table (
  user_id     uuid,
  display_name text,
  avatar_path text,
  checkins    bigint,
  days        bigint,
  minutes     bigint
)
language sql
stable
set search_path = ''
as $$
  select
    m.user_id,
    p.display_name,
    p.avatar_path,
    case when ch.one_per_day then count(distinct c.checkin_date) else count(c.id) end as checkins,
    count(distinct c.checkin_date)       as days,
    coalesce(sum(c.duration_minutes), 0) as minutes
  from public.challenge_members m
  join public.challenges ch on ch.id = m.challenge_id
  join public.profiles p on p.id = m.user_id
  left join public.checkins c
    on c.challenge_id = m.challenge_id
   and c.user_id = m.user_id
   and c.checkin_date between ch.start_date and ch.end_date
   and coalesce(c.duration_minutes, 0) >= ch.min_minutes
  where m.challenge_id = cid
  group by m.user_id, p.display_name, p.avatar_path, ch.one_per_day;
$$;


-- ---------------------------------------------------------------------
-- Edição: só os campos seguros podem mudar
-- ---------------------------------------------------------------------

-- dono edita nome, descrição, datas e regras (não o código nem o dono)
revoke update on public.challenges from authenticated;
grant update (name, description, start_date, end_date, min_minutes, one_per_day, stake)
  on public.challenges to authenticated;

-- autor edita o texto e a duração do check-in (não a data nem o desafio)
revoke update on public.checkins from authenticated;
grant update (activity, title, description, duration_minutes) on public.checkins to authenticated;

-- dono do desafio pode remover participantes
drop policy if exists "members_remove_by_owner" on public.challenge_members;
create policy "members_remove_by_owner" on public.challenge_members
  for delete to authenticated
  using (
    exists (
      select 1 from public.challenges ch
      where ch.id = challenge_id and ch.created_by = (select auth.uid())
    )
  );


-- ---------------------------------------------------------------------
-- Cutucar: vira uma mensagem especial no chat (1 por pessoa por dia)
-- ---------------------------------------------------------------------

alter table public.messages
  add column if not exists kind text not null default 'text' check (kind in ('text', 'nudge')),
  add column if not exists target_id uuid references public.profiles (id) on delete cascade,
  add column if not exists nudge_day date;

create unique index if not exists messages_one_nudge_per_day
  on public.messages (challenge_id, user_id, target_id, nudge_day)
  where kind = 'nudge';

create or replace function public.prepare_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'nudge' then
    if new.target_id is null or new.target_id = new.user_id or not exists (
      select 1 from public.challenge_members m
      where m.challenge_id = new.challenge_id and m.user_id = new.target_id
    ) then
      raise exception 'invalid_nudge';
    end if;
    new.nudge_day := (now() at time zone 'America/Sao_Paulo')::date;
    new.content := '👉';
  else
    new.target_id := null;
    new.nudge_day := null;
  end if;
  return new;
end;
$$;

drop trigger if exists messages_prepare on public.messages;
create trigger messages_prepare
  before insert on public.messages
  for each row execute function public.prepare_message();


-- ---------------------------------------------------------------------
-- Notificações push (Expo Push Service)
-- ---------------------------------------------------------------------

alter table public.profiles
  add column if not exists notify_activity boolean not null default true, -- check-ins, comentários, chat, cutucadas
  add column if not exists daily_reminder  boolean not null default true; -- lembrete às 20h

-- Um celular = um token. Só as funções abaixo mexem nessa tabela.
create table if not exists public.push_tokens (
  token      text primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;

create or replace function public.register_push_token(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if p_token !~ '^Expo(nent)?PushToken\[.+\]$' then
    raise exception 'invalid_token';
  end if;
  insert into public.push_tokens (token, user_id) values (p_token, auth.uid())
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
end;
$$;

create or replace function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens where token = p_token and user_id = (select auth.uid());
$$;

create extension if not exists pg_net with schema extensions;

-- p_messages: [{ "user_id": "...", "title": "...", "body": "...", "data": { "url": "/..." } }]
-- p_kind: 'activity' respeita notify_activity; 'reminder' respeita daily_reminder
create or replace function public.push_to_users(p_messages jsonb, p_kind text default 'activity')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  chunk jsonb;
begin
  if p_messages is null or jsonb_array_length(p_messages) = 0 then
    return;
  end if;

  for chunk in
    select jsonb_agg(s.msg)
    from (
      select
        jsonb_build_object(
          'to', t.token,
          'title', m ->> 'title',
          'body', m ->> 'body',
          'data', coalesce(m -> 'data', '{}'::jsonb),
          'sound', 'default',
          'channelId', 'default',
          'priority', 'high'
        ) as msg,
        (row_number() over () - 1) / 100 as grp -- Expo aceita até 100 por chamada
      from jsonb_array_elements(p_messages) as m
      join public.push_tokens t on t.user_id = (m ->> 'user_id')::uuid
      join public.profiles p on p.id = t.user_id
      where case when p_kind = 'reminder' then p.daily_reminder else p.notify_activity end
    ) s
    group by s.grp
  loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := chunk,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
  end loop;
end;
$$;

-- Check-in novo: avisa os outros participantes (1 aviso por pessoa, mesmo postando em vários desafios)
create or replace function public.notify_new_checkins()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.push_to_users((
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', x.recipient,
      'title', x.author_name || ' fez check-in 🔥',
      'body', coalesce(nullif(trim(x.title), ''), 'Treino registrado')
              || coalesce(' · ' || nullif(x.duration_minutes, 0) || ' min', ''),
      'data', jsonb_build_object('url', '/checkin/' || x.checkin_id)
    )), '[]'::jsonb)
    from (
      select distinct on (m.user_id)
        m.user_id as recipient, n.id as checkin_id, n.title, n.duration_minutes, p.display_name as author_name
      from new_rows n
      join public.challenge_members m on m.challenge_id = n.challenge_id and m.user_id <> n.user_id
      join public.profiles p on p.id = n.user_id
      order by m.user_id, n.created_at
    ) x
  ));
  return null;
end;
$$;

drop trigger if exists checkins_notify on public.checkins;
create trigger checkins_notify
  after insert on public.checkins
  referencing new table as new_rows
  for each statement execute function public.notify_new_checkins();

-- Comentário: avisa o dono do check-in
create or replace function public.notify_new_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.push_to_users((
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', c.user_id,
      'title', p.display_name || ' comentou no seu treino 💬',
      'body', left(new.content, 140),
      'data', jsonb_build_object('url', '/checkin/' || new.checkin_id)
    )), '[]'::jsonb)
    from public.checkins c
    join public.profiles p on p.id = new.user_id
    where c.id = new.checkin_id and c.user_id <> new.user_id
  ));
  return null;
end;
$$;

drop trigger if exists comments_notify on public.comments;
create trigger comments_notify
  after insert on public.comments
  for each row execute function public.notify_new_comment();

-- Chat: avisa o grupo; cutucada: avisa só quem foi cutucado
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
      'title', author || ' te cutucou 👉',
      'body', 'Bora treinar hoje? A galera do ' || challenge_name || ' tá de olho 👀',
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

drop trigger if exists messages_notify on public.messages;
create trigger messages_notify
  after insert on public.messages
  for each row execute function public.notify_new_message();

-- Lembrete das 20h (horário de Brasília) pra quem está num desafio ativo e não treinou hoje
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
      'title', 'Bora treinar? 💪',
      'body', 'Você ainda não fez check-in hoje. Não deixa a sequência cair!',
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
    ) u
  ), 'reminder');
end;
$$;

create extension if not exists pg_cron;
-- pg_cron roda em UTC: 23:00 UTC = 20:00 em Brasília
select cron.schedule('bora-lembrete-diario', '0 23 * * *', 'select public.send_daily_reminders()');
-- o histórico do pg_cron não é limpo sozinho: apaga execuções com mais de 7 dias, todo domingo
select cron.schedule('bora-limpa-historico-cron', '0 7 * * 0', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);


-- ---------------------------------------------------------------------
-- Excluir a própria conta
-- ---------------------------------------------------------------------

-- Os desafios que a pessoa criou passam pro participante mais antigo
-- (pra não apagar os treinos dos amigos). Fotos são apagadas antes, pelo app.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not authenticated';
  end if;

  update public.challenges ch
  set created_by = heir.user_id
  from (
    select distinct on (m.challenge_id) m.challenge_id, m.user_id
    from public.challenge_members m
    join public.challenges c on c.id = m.challenge_id and c.created_by = me
    where m.user_id <> me
    order by m.challenge_id, m.joined_at
  ) heir
  where ch.id = heir.challenge_id;

  delete from auth.users where id = me;
end;
$$;


-- ---------------------------------------------------------------------
-- Permissões das funções novas
-- ---------------------------------------------------------------------

revoke execute on function public.register_push_token(text) from public, anon;
grant execute on function public.register_push_token(text) to authenticated;
revoke execute on function public.unregister_push_token(text) from public, anon;
grant execute on function public.unregister_push_token(text) to authenticated;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- internas: só os triggers e o cron chamam
revoke execute on function public.push_to_users(jsonb, text) from public, anon, authenticated;
revoke execute on function public.send_daily_reminders() from public, anon, authenticated;
revoke execute on function public.prepare_message() from public, anon, authenticated;
revoke execute on function public.notify_new_checkins() from public, anon, authenticated;
revoke execute on function public.notify_new_comment() from public, anon, authenticated;
revoke execute on function public.notify_new_message() from public, anon, authenticated;


-- =====================================================================
-- Tá Pago (v1.1 → nome novo): textos das notificações no tom do app.
-- Só troca textos; a lógica das funções é a mesma da 001.
-- =====================================================================

create or replace function public.notify_new_checkins()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.push_to_users((
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', x.recipient,
      'title', x.author_name || ' pagou o treino 🔥',
      'body', coalesce(nullif(trim(x.title), ''), 'Treino do dia')
              || coalesce(' · ' || nullif(x.duration_minutes, 0) || ' min', ''),
      'data', jsonb_build_object('url', '/checkin/' || x.checkin_id)
    )), '[]'::jsonb)
    from (
      select distinct on (m.user_id)
        m.user_id as recipient, n.id as checkin_id, n.title, n.duration_minutes, p.display_name as author_name
      from new_rows n
      join public.challenge_members m on m.challenge_id = n.challenge_id and m.user_id <> n.user_id
      join public.profiles p on p.id = n.user_id
      order by m.user_id, n.created_at
    ) x
  ));
  return null;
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
      'body', 'Cadê o treino de hoje? A galera do ' || challenge_name || ' tá de olho 👀',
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
    ) u
  ), 'reminder');
end;
$$;


-- =====================================================================
-- 003: web app (iPhone e navegador) com notificação via Web Push
-- =====================================================================
-- O app nativo usa o Expo Push (tabela push_tokens). O web app assina o Web Push
-- do navegador (VAPID) e o envio passa pela Edge Function "web-push", que
-- criptografa cada mensagem. O banco acha a função e o segredo dela no Vault:
--
--   select vault.create_secret('https://<ref>.supabase.co/functions/v1/web-push', 'web_push_url');
--   select vault.create_secret('<mesmo valor de WEB_PUSH_SECRET da função>', 'web_push_secret');
--
-- Sem esses dois segredos o web push fica desligado e o resto continua igual.

-- Um navegador = uma assinatura. Só as funções abaixo mexem nessa tabela.
create table if not exists public.web_push_subscriptions (
  endpoint   text primary key,
  p256dh     text not null,
  auth       text not null,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index if not exists web_push_subscriptions_user_idx on public.web_push_subscriptions (user_id);
alter table public.web_push_subscriptions enable row level security;

create or replace function public.register_web_push(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if p_endpoint !~ '^https://[^\s]+$' or length(p_endpoint) > 1024
     or p_p256dh !~ '^[A-Za-z0-9_-]{80,100}=*$'
     or p_auth !~ '^[A-Za-z0-9_-]{16,32}=*$' then
    raise exception 'invalid_token';
  end if;
  insert into public.web_push_subscriptions (endpoint, p256dh, auth, user_id)
  values (p_endpoint, p_p256dh, p_auth, auth.uid())
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth, user_id = excluded.user_id, updated_at = now();
end;
$$;

create or replace function public.unregister_web_push(p_endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.web_push_subscriptions where endpoint = p_endpoint and user_id = (select auth.uid());
$$;

revoke execute on function public.register_web_push(text, text, text) from public, anon;
grant execute on function public.register_web_push(text, text, text) to authenticated;
revoke execute on function public.unregister_web_push(text) from public, anon;
grant execute on function public.unregister_web_push(text) to authenticated;

-- p_messages: [{ "user_id": "...", "title": "...", "body": "...", "data": { "url": "/..." } }]
-- p_kind: 'activity' respeita notify_activity; 'reminder' respeita daily_reminder
create or replace function public.push_to_users(p_messages jsonb, p_kind text default 'activity')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  chunk jsonb;
  v_url text;
  v_secret text;
begin
  if p_messages is null or jsonb_array_length(p_messages) = 0 then
    return;
  end if;

  -- App nativo: Expo Push
  for chunk in
    select jsonb_agg(s.msg)
    from (
      select
        jsonb_build_object(
          'to', t.token,
          'title', m ->> 'title',
          'body', m ->> 'body',
          'data', coalesce(m -> 'data', '{}'::jsonb),
          'sound', 'default',
          'channelId', 'default',
          'priority', 'high'
        ) as msg,
        (row_number() over () - 1) / 100 as grp -- Expo aceita até 100 por chamada
      from jsonb_array_elements(p_messages) as m
      join public.push_tokens t on t.user_id = (m ->> 'user_id')::uuid
      join public.profiles p on p.id = t.user_id
      where case when p_kind = 'reminder' then p.daily_reminder else p.notify_activity end
    ) s
    group by s.grp
  loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := chunk,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
  end loop;

  -- Web app: Edge Function web-push (só se estiver configurada no Vault)
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'web_push_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'web_push_secret';
  if v_url is null or v_secret is null then
    return;
  end if;

  for chunk in
    select jsonb_agg(s.msg)
    from (
      select
        jsonb_build_object(
          'endpoint', w.endpoint,
          'p256dh', w.p256dh,
          'auth', w.auth,
          'title', m ->> 'title',
          'body', m ->> 'body',
          'url', m -> 'data' ->> 'url'
        ) as msg,
        (row_number() over () - 1) / 50 as grp
      from jsonb_array_elements(p_messages) as m
      join public.web_push_subscriptions w on w.user_id = (m ->> 'user_id')::uuid
      join public.profiles p on p.id = w.user_id
      where case when p_kind = 'reminder' then p.daily_reminder else p.notify_activity end
    ) s
    group by s.grp
  loop
    perform net.http_post(
      url := v_url,
      body := jsonb_build_object('messages', chunk),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
      timeout_milliseconds := 15000
    );
  end loop;
end;
$$;

revoke execute on function public.push_to_users(jsonb, text) from public, anon, authenticated;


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
