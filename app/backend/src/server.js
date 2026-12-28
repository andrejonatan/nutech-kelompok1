const { validateRequiredSecrets } = require('./config/env');
const { createApp } = require('./app');
const { initDatabase } = require('./db/initDb');
const { closePool } = require('./db/pool');
const logger = require('./utils/logger');

async function startServer() {
  const config = validateRequiredSecrets();
  await initDatabase();

  const app = createApp();
  const server = app.listen(config.port, () => {
    logger.info(
      { port: config.port, env: config.nodeEnv },
      'NuTech Digital backend server started'
    );
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, 'Shutdown signal received, closing server...');
    server.close(async () => {
      await closePool();
      logger.info('Database pool and HTTP server closed cleanly');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  logger.error({ err: err.message }, 'Failed to start backend server');
  process.exit(1);
});
