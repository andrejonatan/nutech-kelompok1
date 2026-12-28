const path = require('path');
const dotenv = require('dotenv');

// Load .env from project root or backend folder if present
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

function getEnvConfig() {
  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: Number.parseInt(process.env.PORT || '5000', 10),
    logLevel: (process.env.LOG_LEVEL || 'info').toLowerCase(),
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost',
    db: {
      host: process.env.DB_HOST || 'localhost',
      port: Number.parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME || 'nutech_digital',
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    },
    jwt: {
      secret: process.env.JWT_SECRET,
      expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    },
  };
}

function validateRequiredSecrets() {
  const cfg = getEnvConfig();
  const missing = [];
  if (!cfg.jwt.secret) {
    missing.push('JWT_SECRET');
  }
  if (!cfg.db.user) {
    missing.push('DB_USER');
  }
  if (!cfg.db.password) {
    missing.push('DB_PASSWORD');
  }
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  return cfg;
}

module.exports = {
  getEnvConfig,
  validateRequiredSecrets,
};
