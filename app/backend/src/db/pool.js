const { Pool } = require('pg');
const { getEnvConfig } = require('../config/env');
const logger = require('../utils/logger');

let poolInstance = null;

function getPool() {
  if (!poolInstance) {
    const { db } = getEnvConfig();
    poolInstance = new Pool({
      host: db.host,
      port: db.port,
      database: db.database,
      user: db.user,
      password: db.password,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    poolInstance.on('error', (err) => {
      logger.error({ err: err.message }, 'Unexpected PostgreSQL pool error');
    });
  }
  return poolInstance;
}

async function query(text, params = []) {
  return getPool().query(text, params);
}

async function closePool() {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}

module.exports = {
  getPool,
  query,
  closePool,
};
