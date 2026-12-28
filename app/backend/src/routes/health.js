const express = require('express');
const { query } = require('../db/pool');
const { register } = require('../utils/metrics');
const logger = require('../utils/logger');

const router = express.Router();

router.get('/health', async (_req, res) => {
  const timestamp = new Date().toISOString();
  try {
    await query('SELECT 1 AS ok');
    return res.status(200).json({
      status: 'ok',
      service: 'nutech-digital-backend',
      database: 'connected',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp,
    });
  } catch (err) {
    logger.error({ err: err.message }, 'Healthcheck failed: database unreachable');
    return res.status(503).json({
      status: 'degraded',
      service: 'nutech-digital-backend',
      database: 'disconnected',
      timestamp,
    });
  }
});

router.get('/metrics', async (_req, res, next) => {
  try {
    res.set('Content-Type', register.contentType);
    const output = await register.metrics();
    return res.status(200).send(output);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
