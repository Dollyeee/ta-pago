// Backup do Tá Pago (tabelas em JSON + fotos) numa pasta deste computador.
// Uso: node scripts/backup.mjs [pasta]   (padrão: Documentos/Tá Pago - backups)
// Usa o login do Supabase CLI desta máquina (npx supabase login); não precisa de Docker nem da senha do banco.
// A estrutura do banco está em supabase/schema.sql; aqui vão só os dados. Guarda os últimos 8 backups.
// Os arquivos têm dados pessoais da galera (nomes, emails): não coloque essa pasta no git.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REF = 'kdkflrakhtxansfqgrpg';
const KEEP = 8;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dest = process.argv[2] ?? path.join(os.homedir(), 'Documents', 'Tá Pago - backups');
const stamp = new Date().toISOString().slice(0, 10);
const dir = path.join(dest, stamp);

// tabelas do app (as de notificação e de erros ficam de fora: dá pra refazer)
const TABLES = ['profiles', 'challenges', 'challenge_members', 'checkins', 'comments', 'reactions', 'messages', 'rest_days'];

function run(command) {
  return execSync(command, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
}

function query(sql) {
  const file = path.join(os.tmpdir(), `ta-pago-backup-${process.pid}.sql`);
  fs.writeFileSync(file, sql);
  try {
    const out = run(`npx supabase@latest db query --remote=${REF} --read-only --agent yes --file "${file}"`);
    return JSON.parse(out.slice(out.indexOf('{'))).rows;
  } finally {
    fs.rmSync(file, { force: true });
  }
}

fs.mkdirSync(dir, { recursive: true });
const summary = {};
for (const table of TABLES) {
  const rows = query(`select coalesce(json_agg(t), '[]'::json) as rows from public.${table} t`)[0].rows;
  fs.writeFileSync(path.join(dir, `${table}.json`), JSON.stringify(rows, null, 1));
  summary[table] = rows.length;
}
// contas: só o necessário pra reconstruir (sem senha; num restore cada um troca a senha pelo app)
const users = query(`select coalesce(json_agg(json_build_object('id', id, 'email', email, 'created_at', created_at)), '[]'::json) as rows from auth.users`)[0].rows;
fs.writeFileSync(path.join(dir, 'auth_users.json'), JSON.stringify(users, null, 1));
summary.auth_users = users.length;

// fotos: o bucket é público, então baixa cada uma pelo endereço dela
const photos = query(`select coalesce(json_agg(name), '[]'::json) as rows from storage.objects where bucket_id = 'photos'`)[0].rows;
for (const name of photos) {
  const res = await fetch(`https://${REF}.supabase.co/storage/v1/object/public/photos/${name.split('/').map(encodeURIComponent).join('/')}`);
  if (!res.ok) throw new Error(`foto ${name}: ${res.status}`);
  const file = path.join(dir, 'photos', ...name.split('/'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}
summary.photos = photos.length;

fs.writeFileSync(path.join(dir, 'resumo.json'), JSON.stringify({ quando: new Date().toISOString(), ...summary }, null, 1));

// mantém só os últimos backups (pastas AAAA-MM-DD desta pasta)
const old = fs
  .readdirSync(dest)
  .filter((name) => /^\d{4}-\d{2}-\d{2}$/.test(name))
  .sort()
  .slice(0, -KEEP);
for (const name of old) fs.rmSync(path.join(dest, name), { recursive: true, force: true });

console.log(`Backup em ${dir}`, summary);
