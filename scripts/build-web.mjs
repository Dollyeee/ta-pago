// Gera o web app (iPhone e navegador) em docs/app, servido pelo GitHub Pages em
// https://dollyeee.github.io/ta-pago/app/. Uso: npm run web:build (depois é só commitar e dar push).
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = '/ta-pago/app';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(root, 'dist-web');
const out = path.join(root, 'docs', 'app');

fs.rmSync(tmp, { recursive: true, force: true });
execSync('npx expo export --platform web --output-dir dist-web --clear', {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, EXPO_WEB_BASE_URL: BASE },
});

// public/index.html usa __BASE__ nos links do manifesto e dos ícones
const indexFile = path.join(tmp, 'index.html');
const html = fs.readFileSync(indexFile, 'utf8');
if (!html.includes('__BASE__')) throw new Error('index.html sem __BASE__: o modelo public/index.html mudou?');
if (!html.includes(`src="${BASE}/_expo/`)) throw new Error(`o bundle não está em ${BASE}/_expo: o baseUrl não foi aplicado`);
fs.writeFileSync(indexFile, html.replaceAll('__BASE__', BASE));

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(tmp, out, { recursive: true });
fs.rmSync(tmp, { recursive: true, force: true });
// sem isso o GitHub Pages (Jekyll) esconde a pasta _expo, onde fica o JavaScript do app
fs.writeFileSync(path.join(root, 'docs', '.nojekyll'), '');
console.log(`\nWeb app pronto em docs/app (${BASE}/)`);
