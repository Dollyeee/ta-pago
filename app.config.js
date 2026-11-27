// A configuração fica no app.json. Este arquivo só existe pra versão web:
// no GitHub Pages ela roda numa subpasta (https://dollyeee.github.io/ta-pago/app/),
// então o build web (npm run web:build) define EXPO_WEB_BASE_URL. O APK e o eas update
// não definem essa variável e ficam exatamente como no app.json.
module.exports = ({ config }) => {
  const baseUrl = process.env.EXPO_WEB_BASE_URL;
  if (!baseUrl) return config;
  return { ...config, experiments: { ...config.experiments, baseUrl } };
};
