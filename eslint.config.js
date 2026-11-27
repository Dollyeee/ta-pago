// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // docs/app é o web app já compilado; a Edge Function roda no Deno
    ignores: ['dist/*', 'dist-web/*', 'docs/**', 'supabase/functions/**'],
  },
]);
