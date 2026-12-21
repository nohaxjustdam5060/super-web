function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || String(secret).trim().length === 0) {
    throw new Error('Configuración crítica faltante: JWT_SECRET no está definido en las variables de entorno.');
  }
  return secret;
}

function getRefreshTokenSecret() {
  const secret = process.env.REFRESH_TOKEN_SECRET;
  if (!secret || String(secret).trim().length === 0) {
    throw new Error('Configuración crítica faltante: REFRESH_TOKEN_SECRET no está definido en las variables de entorno.');
  }
  return secret;
}

function assertJwtSecretsConfigured() {
  getJwtSecret();
  getRefreshTokenSecret();
}

module.exports = {
  getJwtSecret,
  getRefreshTokenSecret,
  assertJwtSecretsConfigured
};
