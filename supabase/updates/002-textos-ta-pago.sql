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
