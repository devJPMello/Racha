const { existsSync } = require('node:fs');
const { resolve } = require('node:path');

/**
 * Completa o `app.json` com o arquivo do Firebase, que não vai para o repositório: no seu
 * computador ele fica nesta pasta; no EAS, chega por uma variável de ambiente do tipo arquivo.
 * Sem ele o app funciona, mas não recebe notificações.
 */
module.exports = ({ config }) => {
  const googleServicesFile =
    process.env.GOOGLE_SERVICES_JSON ?? resolve(__dirname, 'google-services.json');

  return {
    ...config,
    android: {
      ...config.android,
      ...(existsSync(googleServicesFile) && { googleServicesFile }),
    },
  };
};
