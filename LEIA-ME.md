# Tá Pago · LEIA-ME

Guia técnico completo: o que o app faz, como montar o backend, gerar o APK e mandar atualizações. Para a apresentação do app, veja o [README](README.md) ou o [site](https://dollyeee.github.io/ta-pago/).

App de desafios de treino entre amigos ("treinou? posta; não treinou? vai ser cobrado"): cada um paga o treino com foto, o ranking atualiza em tempo real, e a galera reage, comenta, cobra quem tá devendo e conversa no chat do desafio.

> O nome do app é **Tá Pago**. Os identificadores internos continuam `bora-treinar` (projetos Expo/Supabase/Firebase) e `com.boratreinar.app` (pacote Android), porque o pacote não pode mudar depois que o app foi instalado.

- **App:** Expo SDK 58 (React Native), roteamento com Expo Router
- **Backend:** Supabase (login, banco Postgres, fotos, tempo real)
- **Distribuição:** APK gerado pelo EAS Build, mandado pelo WhatsApp
- **Atualizações automáticas:** EAS Update (mudanças de tela e lógica chegam sozinhas, sem reinstalar)

## O que o app faz

- Criar conta com email e senha
- Criar desafios com data de início, duração e forma de pontuar (dias treinados, check-ins ou minutos)
- Convidar amigos com um código de 6 letras (botão de compartilhar manda direto no WhatsApp)
- Check-in com foto (câmera ou galeria), atividade, duração e descrição, valendo para vários desafios de uma vez
- Ranking com medalhas, feed de treinos, reações (🔥💪👏😂), comentários e chat por desafio
- Tudo sincronizado em tempo real entre os celulares
- Perfil com foto, sequência de dias, estatísticas, mapa das últimas 10 semanas e conquistas
- Regras do desafio (treino mínimo, 1 check-in por dia) e aposta ("quem perder paga o açaí")
- Barra "quem treinou hoje" com botão de **cutucar** quem faltou
- Perfil dos amigos, editar check-in e desafio, dono remove participante, excluir conta
- Notificações: check-in da galera, comentário no seu treino, chat, cutucada e lembrete às 20h
- Importar treino do relógio / Google Fit (Health Connect)
- Esqueci minha senha (código por email)
- 13 temas (Cyberpunk é o padrão), 7 deles com fonte própria nos títulos, escolhidos em Perfil › Tema

---

## Passo 1: criar o banco no Supabase (uns 5 minutos)

1. Crie uma conta grátis em [supabase.com](https://supabase.com) e clique em **New project**. Escolha a região **South America (São Paulo)**.
2. Com o projeto criado, abra **SQL Editor** › **New query**, cole o conteúdo inteiro de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**. A mensagem deve ser "Success. No rows returned".
3. Desligue a confirmação por email. Vá em **Authentication** › **Sign In / Providers** › **Email** e desmarque **Confirm email**.
   Sem isso, cada amigo precisa clicar num link no email antes de entrar, e o plano grátis só envia 2 emails por hora.
4. Clique no botão **Connect** no topo do painel. Copie a **Project URL** e a **Publishable key** (`sb_publishable_...`) para o arquivo [`.env`](.env):

   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://abcdefgh.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
   ```

   Essas duas chaves são públicas por natureza (vão dentro do APK). Quem protege os dados são as regras do banco. **Nunca** coloque a chave `sb_secret_...` no app.

## Passo 2: testar no seu celular (sem gerar APK)

1. Instale o **Expo Go** pela Play Store.
2. No computador, dentro da pasta do projeto:

   ```bash
   npx expo start
   ```

3. Abra o Expo Go e escaneie o QR code que aparece no terminal. O celular e o computador precisam estar na mesma rede Wi-Fi.

Toda alteração no código aparece no celular na hora. As atualizações automáticas não funcionam no Expo Go; elas só funcionam no APK.

## Passo 3: gerar o APK pros amigos

1. Crie uma conta grátis em [expo.dev](https://expo.dev/signup).
2. No terminal:

   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest update:configure
   npx eas-cli@latest build --platform android --profile production
   ```

   - `update:configure` cria o projeto na sua conta Expo e liga as atualizações automáticas (grava `updates.url` e `projectId` no `app.json`).
   - No primeiro build, quando perguntar se deve gerar uma keystore Android, responda **Yes**. A Expo guarda ela pra você.
   - O build roda na nuvem da Expo e leva uns 10 a 20 minutos. No fim aparece um link pra baixar o `.apk`.
3. Mande o `.apk` (ou o link) no WhatsApp. Ao instalar, o Android pede permissão pra "instalar apps desconhecidos". É normal pra apps fora da Play Store.

## Passo 4: mandar atualizações (sem reinstalar)

Mudou alguma tela, texto, cor ou regra? Publique assim:

```bash
npx eas-cli@latest update --channel production --environment production --message "o que mudou"
```

Na próxima vez que alguém abrir o app (ou voltar pra ele), a versão nova é baixada em segundo plano e aparece o aviso **"Nova versão pronta. Toque para atualizar"**. Também dá pra forçar em **Perfil › Procurar atualização**.

> O `eas update` **não lê o `.env`**: ele usa as variáveis guardadas na Expo (`npx eas-cli@latest env:list production`). A URL e a chave do Supabase já estão cadastradas lá. Se um dia elas mudarem, atualize o `.env` **e** a Expo:
> `npx eas-cli@latest env:set production --name EXPO_PUBLIC_SUPABASE_URL --value "https://..." --visibility plaintext`

### Quando precisa de um APK novo

Atualizações automáticas só levam código JavaScript (telas e lógica). Você precisa gerar e mandar outro APK quando:

- instalar uma biblioteca com código nativo (ex.: notificações push, mapas);
- mudar `plugins`, permissões, ícone, nome ou splash no `app.json`.

Nesses casos, aumente o `"version"` no `app.json` (ex.: `1.0.0` › `1.1.0`) antes do build. Isso impede que uma atualização feita pra versão nova chegue num APK antigo e quebre o app.

---

## Notificações (Firebase)

O Android entrega as notificações pelo Firebase Cloud Messaging. **Já está configurado** (projeto Firebase `bora-treinar-kfrwe`); os passos abaixo ficam de referência caso precise refazer:

1. Em [console.firebase.google.com](https://console.firebase.google.com) crie o projeto `bora-treinar` (sem Analytics).
2. Adicione um app **Android** com o pacote `com.boratreinar.app` e salve o `google-services.json` na raiz deste projeto (ele pode ir pro git).
3. Em **Configurações do projeto › Contas de serviço**, gere uma **nova chave privada** (arquivo `.json` secreto, **não** coloque no projeto).
4. Em [expo.dev](https://expo.dev) › projeto **bora-treinar** › **Credentials › Android › com.boratreinar.app**, envie esse arquivo em **FCM V1 service account key**.

Quem manda as notificações é o próprio banco (gatilhos no Supabase chamando a API de push da Expo). O lembrete das 20h roda pelo agendador do banco (pg_cron).

## Esqueci minha senha (email)

O email grátis do Supabase **só entrega pra quem é da sua equipe no Supabase**. Pros amigos receberem o código, o projeto usa um SMTP próprio (Gmail com senha de app). **Já está configurado**; pra refazer:

1. Ative a verificação em 2 etapas na conta Google e crie uma **senha de app** em [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
2. No painel do Supabase › **Authentication › Emails › SMTP Settings**, ative o SMTP próprio com: host `smtp.gmail.com`, porta `587`, usuário = seu Gmail, senha = a senha de app, remetente = seu Gmail, nome = `Tá Pago`.
3. Depois disso aplique o modelo do email com o código (`supabase/templates/recovery.html`). O plano grátis só libera editar o modelo com SMTP próprio configurado.

## Mudanças no banco

`supabase/schema.sql` é o banco completo pra um projeto novo. Mudanças depois da primeira versão ficam também em `supabase/updates/` (ex.: `001-v1.1.sql`), pra rodar no SQL Editor de um banco que já existe.

---

## Estrutura do projeto

```
supabase/schema.sql          banco: tabelas, regras de acesso (RLS), tempo real e fotos
src/app/                     telas (cada arquivo é uma rota do Expo Router)
  _layout.tsx                login × app, tema, notificações, aviso de atualização
  sign-in.tsx                entrar / criar conta
  forgot-password.tsx        esqueci minha senha (código por email)
  (app)/(tabs)/              abas: Desafios, Feed, Perfil
  (app)/challenge/           criar, editar, entrar por código, tela do desafio (ranking, treinos, chat)
  (app)/checkin/             pagar o treino, editar, importar do Health Connect, detalhe com comentários
  (app)/user/[id].tsx        perfil de um amigo
  (app)/account/             trocar senha
src/components/              cards, botões, chat, ranking...
src/lib/api.ts               todas as consultas ao Supabase
src/lib/photos.ts            câmera/galeria, redimensiona pra 1080px e envia
src/hooks/use-realtime.ts    escuta mudanças no banco e recarrega a tela
src/constants/theme.ts       os 13 temas (cores e fonte dos títulos)
src/lib/notifications.ts     push: registro do celular e abrir a tela certa ao tocar
src/lib/health.ts            leitura dos treinos do Health Connect
supabase/updates/            mudanças no banco depois da v1.0, pra rodar num banco existente
```

## Comandos úteis

```bash
npx expo start          # roda o app em modo desenvolvimento
npx tsc --noEmit        # checa os tipos
npx expo lint           # lint
npx expo-doctor         # confere dependências e configuração
```

## Limites do plano grátis

Os planos grátis do Supabase e da Expo sobram pra um grupo de amigos, mas confira os valores atuais em [supabase.com/pricing](https://supabase.com/pricing) e [expo.dev/pricing](https://expo.dev/pricing).

- **Fotos:** cada foto é redimensionada pra 1080px antes do envio e fica com uns 150 a 300 KB.
- **Pausa por inatividade:** projetos grátis do Supabase são pausados depois de um tempo sem nenhum acesso. Se acontecer, é só entrar no painel e clicar em "Restore".

## E o iPhone?

O APK só roda no Android. Pra iPhone é preciso uma conta Apple Developer (US$ 99/ano) e distribuir pelo TestFlight. O código já funciona no iOS: o comando seria `npx eas-cli@latest build --platform ios`.
