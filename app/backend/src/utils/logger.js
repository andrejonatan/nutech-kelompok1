const pino = require('pino');

const level = (process.env.LOG_LEVEL || 'info').toLowerCase();

const logger = pino(
  {
    level,
    base: {
      service: 'nutech-digital-backend',
      environment: process.env.NODE_ENV || 'development',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
      level(label) {
        return { level: label.toUpperCase() };
      },
    },
    redact: {
      paths: ['password', 'password_hash', 'req.headers.authorization', 'token'],
      censor: '[REDACTED]',
    },
  },
  pino.destination({ dest: 1, sync: false })
);

module.exports = logger;
