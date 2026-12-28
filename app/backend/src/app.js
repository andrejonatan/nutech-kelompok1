const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { getEnvConfig } = require('./config/env');
const { metricsMiddleware } = require('./utils/metrics');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');

function createApp() {
  const app = express();
  const { corsOrigin } = getEnvConfig();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigin.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(metricsMiddleware);

  // Observability endpoints
  app.use('/', healthRoutes);

  // REST API endpoints
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/orders', orderRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp,
};
