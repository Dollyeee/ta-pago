// Envia Web Push (web app / iPhone). Quem chama é o banco (public.push_to_users via pg_net),
// com o segredo compartilhado no cabeçalho x-push-secret.
//
// Segredos da função (supabase secrets set):
//   WEB_PUSH_VAPID_KEYS  JSON { publicKey: JWK, privateKey: JWK } das chaves VAPID (P-256)
//   WEB_PUSH_SECRET      o mesmo valor guardado no Vault do banco como 'web_push_secret'
// Deploy: npx supabase@latest functions deploy web-push --project-ref <ref> --no-verify-jwt --use-api
import * as webpush from 'jsr:@negrel/webpush@0.5.0';
import { createClient } from 'jsr:@supabase/supabase-js@2';

type WebPushMessage = {
  endpoint: string;
  p256dh: string;
  auth: string;
  title: string;
  body: string;
  url?: string | null;
};

// Contato que os serviços de push (Apple, Google, Mozilla) recebem no token VAPID
const CONTACT = 'https://dollyeee.github.io/ta-pago/';

const secret = Deno.env.get('WEB_PUSH_SECRET') ?? '';
const appServer = await webpush.ApplicationServer.new({
  contactInformation: CONTACT,
  vapidKeys: await webpush.importVapidKeys(JSON.parse(Deno.env.get('WEB_PUSH_VAPID_KEYS') ?? '{}')),
});

function adminKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    if (typeof keys.default === 'string') return keys.default;
  } catch {
    // formato antigo: só a service_role
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', adminKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !secret || req.headers.get('x-push-secret') !== secret) {
    return new Response('forbidden', { status: 403 });
  }

  const { messages } = (await req.json()) as { messages?: WebPushMessage[] };
  const gone: string[] = [];
  let sent = 0;

  await Promise.all(
    (messages ?? []).map(async (m) => {
      try {
        await appServer
          .subscribe({ endpoint: m.endpoint, keys: { p256dh: m.p256dh, auth: m.auth } })
          .pushTextMessage(JSON.stringify({ title: m.title, body: m.body, url: m.url ?? '/' }), {
            urgency: webpush.Urgency.High,
            ttl: 60 * 60 * 24,
          });
        sent++;
      } catch (e) {
        // 404/410: a pessoa desinstalou, saiu ou bloqueou; a assinatura não vale mais
        if (e instanceof webpush.PushMessageError && [404, 410].includes(e.response.status)) {
          gone.push(m.endpoint);
        } else {
          console.error('web push falhou', new URL(m.endpoint).host, String(e));
        }
      }
    })
  );

  if (gone.length) {
    const { error } = await admin.from('web_push_subscriptions').delete().in('endpoint', gone);
    if (error) console.error('limpeza falhou', error.message);
  }
  return Response.json({ sent, gone: gone.length });
});
