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
