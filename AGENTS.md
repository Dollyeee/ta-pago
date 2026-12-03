This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Project notes (Tá Pago)

- Friends' workout-challenge app, display name **Tá Pago** (was "Bora Treinar"; internal ids stay `bora-treinar` / `com.boratreinar.app`). UI text is Brazilian Portuguese in a casual gym-slang voice. Use "pagar o treino" for a check-in, "tá devendo" for someone who hasn't trained, "cobrar" for a nudge and "arregar" for leaving. Avoid formal/"boomer" phrasing.
- Themes can carry a heading font (`typography` in `Themes`: one Google Fonts .ttf required by file path, loaded lazily with expo-font via `loadThemeFonts`). Only title/subtitle/heading `ThemedText` and `Button` labels use it; body text stays on the system font.
- Backend is Supabase. The whole DB (tables, RLS, triggers, RPCs, realtime publication, storage bucket) lives in `supabase/schema.sql`; it is pasted into the Supabase SQL editor, there is no migration tool. Schema changes must be added there and given to the user as a separate SQL snippet to run.
- All Supabase queries go through `src/lib/api.ts`. PostgREST embeds use explicit FK hints (e.g. `profiles!checkins_user_id_fkey`) so embeds stay unambiguous (`reactions`/`comments` also link checkins and profiles).
- Realtime: `src/hooks/use-realtime.ts` subscribes to postgres_changes and refetches (debounced). RLS limits which events each user receives.
- Distribution is an Android APK via `eas build --profile production`; JS changes ship with `eas update --channel production --environment production`. `runtimeVersion` uses the `appVersion` policy, so bump `version` in app.json whenever native deps/config change.
- iPhone = web app (no Apple Developer account). It lives at `https://dollyeee.github.io/ta-pago/app/` and is built with `npm run web:build` (`scripts/build-web.mjs`) into `docs/app`, which is committed and served by GitHub Pages. Publishing to it means pushing main, and `eas update` does not touch it.
  - **Subpath:** `app.config.js` sets `experiments.baseUrl` only when `EXPO_WEB_BASE_URL` is set, so native and EAS stay unaffected. `public/index.html` uses `__BASE__`, which the build script replaces. `docs/.nojekyll` is required (Jekyll hides `_expo/`).
  - **Deep links:** they hit `docs/404.html`, which redirects to `/ta-pago/app/?__p=/route`. The index script restores the route and stores it in sessionStorage, and `usePushController` (web) navigates there once the session loads.
  - **Web-only files:** `src/app/(app)/(tabs)/_layout.web.tsx` (bottom tabs, since NativeTabs on web render at the top), `src/lib/notifications.web.ts`, `src/components/web-dialogs.web.tsx`.
  - **Alerts and sharing:** react-native-web's `Alert.alert` is a no-op. `WebDialogs` replaces it with a themed modal and makes `Share.share` fall back to the clipboard, so keep using `Alert.alert`.
  - **Missing on web:** `Appearance.setColorScheme` doesn't exist there (guarded). On web, `uploadPhoto` (`src/lib/photos.ts`) skips expo-image-manipulator and draws the photo straight into a ≤1080px canvas (`shrinkOnWeb`): the manipulator copies the full-size photo into a canvas first, and 24/48 MP iPhone photos exceed iOS Safari's canvas limit ("The index is not in the allowed range"). Health Connect is Android-only.
- Web push (Supabase update `003-web-push.sql`):
  - Subscriptions live in `web_push_subscriptions` (only via the `register_web_push`/`unregister_web_push` RPCs).
  - `push_to_users` also POSTs to the Edge Function `web-push` (`supabase/functions/web-push`, Deno, `jsr:@negrel/webpush`, deployed with `--no-verify-jwt --use-api`). It finds the function URL and shared secret in Vault (`web_push_url`, `web_push_secret`).
  - Function secrets: `WEB_PUSH_VAPID_KEYS` (JWK pair) and `WEB_PUSH_SECRET`. The VAPID public key is `EXPO_PUBLIC_WEB_PUSH_PUBLIC_KEY` in `.env`; the private key is never in the repo.
  - On iOS, push needs iOS 16.4+ and the app opened from the Home Screen. `Notification.requestPermission()` must run directly in a tap, hence the Profile "Ativar notificações" button.
  - The service worker `public/sw.js` handles push/click only, with no caching.
- `.env` holds only public values (Supabase URL + publishable key + VAPID public key) and is intentionally committed so EAS Build gets it.
- The same two values are also stored as plaintext variables in the EAS `production` environment (`eas env:list production`). `eas update --environment production` ignores `.env` and only uses those, so if the Supabase URL/key ever change, update both places (`eas env:set production --name ... --value ... --visibility plaintext`).
- GitHub: public repo `Dollyeee/ta-pago`. Each APK version is attached to a GitHub Release `vX.Y.Z` as `TaPago-X.Y.Z.apk`, with pt-BR notes in the same style as the owner's other repos (a title, bold bullets, then "Para instalar"). The site is `docs/` on GitHub Pages (https://dollyeee.github.io/ta-pago/); it reads the latest release for the version, size and APK link. README.md is English, README.pt-BR.md Portuguese, and LEIA-ME.md is the full technical guide in Portuguese. Screenshots in `docs/img` and `docs/assets/temas` come from the release APK on the emulator, using demo-mode status bar and sample accounts that are deleted afterwards. Real users exist now, so never wipe the database.
- Supabase project ref: `kdkflrakhtxansfqgrpg` (sa-east-1). EAS project: `@dollye/bora-treinar`. Firebase project: `bora-treinar-kfrwe` (Android app `com.boratreinar.app`, `google-services.json` committed at the repo root; the FCM V1 service-account key is uploaded to EAS credentials and is NOT in the repo). Supabase Auth sends email through custom SMTP (the owner's Gmail with an app password, set in the dashboard).
- DB changes after v1.0 also live as standalone scripts in `supabase/updates/` (`001-v1.1.sql` …) and are appended to `schema.sql`. Apply remotely with `npx supabase@latest db query --remote=<ref> --file <file> --yes`.
- Push notifications are sent by the database: triggers on checkins (statement-level, one push per recipient per batch), comments, messages (chat + nudges) call `public.push_to_users` → `pg_net` POST to the Expo Push API. Tokens live in `push_tokens` (only via `register_push_token`/`unregister_push_token` RPCs). Daily 20:00 BRT reminder is a pg_cron job (`0 23 * * *` UTC). Client side is `src/lib/notifications.ts` (`usePushController` in the root layout; Expo Go is detected with `isRunningInExpoGo()`).
- Nudges ("cutucar") are `messages` rows with `kind = 'nudge'` and `target_id`; one per sender/target/day (unique index). Since 004, `prepare_message` puts a random phrase in `content` (old nudges have `'👉'`) and rejects targets resting today (`target_resting`).
- v1.2 features (`supabase/updates/004-v1.2.sql`):
  - **Rest days:** the `rest_days` table, via the `take_rest_day`/`cancel_rest_day` RPCs, 1 per Mon–Sun week, today or yesterday. `currentStreak(dates, today, restDays)` skips them without counting. The 20h reminder skips resting users.
  - **Weekly summary:** `week_summary()` RPC plus the `ta-pago-resumo-semanal` cron, Sunday 21:00 BRT.
  - **Challenge milestones:** the `ta-pago-marcos-desafio` cron at noon BRT sends a last-day push and the result the day after.
  - **Rematch:** `create_rematch` copies rules, auto-adds members and sets `challenges.rematch_of`.
  - **Invite preview:** `challenge_preview(code)`.
  - **Testable senders:** each sender has a pure `*_messages()` function that returns the push payloads. Test those, never the `send_*` ones, because real users get the pushes.
- Invite links: `https://dollyeee.github.io/ta-pago/convite/?c=CODE` (`docs/convite/index.html`).
  - On Android it opens `intent://convite/CODE` (scheme `boratreinar`, falling back to the download page). On iPhone and desktop it opens `/ta-pago/app/convite/CODE`.
  - `src/app/convite/[code].tsx` sits outside the protected routes. Logged out, it stores the code (`src/lib/pending-invite.ts`), and `usePendingInvite` opens `/challenge/join?code=` after login.
- Error reporting: `src/lib/error-reporting.ts` (production only) sends global errors, unhandled rejections and the root `ErrorBoundary` to `app_errors` via the `report_app_error` RPC (rate-limited). Read it with SQL; the app never reads it.
- Backup: `scripts/backup.mjs` writes JSON tables and photos to `Documents/Tá Pago - backups`, keeping 8. It needs `--agent yes` on `db query` so the output stays JSON outside agent shells. It is scheduled as the Windows task "Ta Pago - backup semanal" on the owner's PC.
- Health Connect (`react-native-health-connect` v4, plugin included) is imported lazily in `src/lib/health.ts` because its TurboModule throws at import time where it isn't linked (Expo Go).
- Password reset uses `resetPasswordForEmail` + `verifyOtp({ type: 'recovery' })` with a 6-digit code. Supabase's built-in SMTP only delivers to org members and the free tier blocks template edits until custom SMTP is set; the recovery template is `supabase/templates/recovery.html`.
- APK is arm64-v8a only (`expo-build-properties` `buildArchs`), minSdk 26, with `useLegacyPackaging: true`. Keep the latter: with uncompressed/non-extracted libs, SoLoader on the x86_64 emulator (ARM translation) looks for `lib/x86_64` inside the APK and crashes with "couldn't find DSO libreactnative.so". Extracted libs also make the APK smaller to send.
- Themes: `src/constants/theme.ts` holds `Themes` (each one a `Palette` per light/dark, an optional `forceScheme`, a label and a swatch), `THEME_ORDER` and `DEFAULT_THEME` (currently `cyberpunk`, a purple neon look that forces dark). Each device stores its choice in localStorage (`src/providers/theme-preference.tsx`). Always read colors through `useTheme()` and never hardcode them. Each palette also has `accent`, the second gradient color. Its `onTint` must read well on both `tint` and `accent`. Use `useGradients()` (`brand`, `soft`, `glow`) as `backgroundImage`, always with a `backgroundColor` fallback. RN 0.88 draws CSS gradients natively (and react-native-web passes them through), so gradients need no expo-linear-gradient and ship by OTA. Themes without their own font use `outfit` (Outfit 700, the site's font); Hacker uses JetBrains Mono. To add a theme: extend `ThemeName`, `Themes` and `THEME_ORDER`, and the Profile picker lists it automatically. Since v1.1.0 the icon and splash are purple neon (generated with sharp; splash background `#0D0A14`).
