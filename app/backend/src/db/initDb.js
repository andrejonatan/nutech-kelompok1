const fs = require('fs');
const path = require('path');
const { query } = require('./pool');
const logger = require('../utils/logger');

async function initDatabase(retries = 5, delayMs = 2000) {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await query(sql);
      logger.info({ attempt }, 'Database schema initialized successfully');
      return;
    } catch (err) {
      logger.warn(
        { attempt, retries, err: err.message },
        'Database initialization attempt failed, retrying...'
      );
      if (attempt === retries) {
        logger.error({ err: err.message }, 'Exhausted database initialization retries');
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

module.exports = {
  initDatabase,
};
