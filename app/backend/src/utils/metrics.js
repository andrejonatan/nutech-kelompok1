const client = require('prom-client');
const logger = require('./logger');

const register = new client.Registry();

register.setDefaultLabels({
  app: 'nutech-digital-backend',
});

client.collectDefaultMetrics({
  register,
  prefix: 'nutech_',
});

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests processed',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpErrorsTotal = new client.Counter({
  name: 'http_errors_total',
  help: 'Total number of HTTP error responses (4xx and 5xx)',
  labelNames: ['method', 'route', 'status_code', 'error_class'],
  registers: [register],
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request latency histogram in seconds for p50/p95/p99 tracking',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

const httpActiveConnections = new client.Gauge({
  name: 'http_active_connections',
  help: 'Number of active HTTP connections currently in flight',
  registers: [register],
});

function resolveRouteLabel(req) {
  if (req.route && req.route.path) {
    return `${req.baseUrl || ''}${req.route.path}`;
  }
  return req.path || 'unknown';
}

function metricsMiddleware(req, res, next) {
  // Skip self-scrape recursion noise on /metrics if desired, or track everything except gauge leak
  const endTimer = httpRequestDurationSeconds.startTimer();
  httpActiveConnections.inc();
  let finalized = false;

  const finalize = () => {
    if (finalized) {
      return;
    }
    finalized = true;
    httpActiveConnections.dec();

    const route = resolveRouteLabel(req);
    const statusCode = String(res.statusCode);
    const method = req.method;

    httpRequestsTotal.inc({ method, route, status_code: statusCode });
    endTimer({ method, route, status_code: statusCode });

    if (res.statusCode >= 400) {
      const errorClass = res.statusCode >= 500 ? '5xx' : '4xx';
      httpErrorsTotal.inc({
        method,
        route,
        status_code: statusCode,
        error_class: errorClass,
      });
    }

    if (route !== '/metrics') {
      const logPayload = {
        method,
        route,
        statusCode: res.statusCode,
        ip: req.ip,
      };
      if (res.statusCode >= 500) {
        logger.error(logPayload, 'HTTP request failed with server error');
      } else if (res.statusCode >= 400) {
        logger.warn(logPayload, 'HTTP request returned client error');
      } else {
        logger.info(logPayload, 'HTTP request completed');
      }
    }
  };

  res.on('finish', finalize);
  res.on('close', finalize);
  next();
}

module.exports = {
  register,
  httpRequestsTotal,
  httpErrorsTotal,
  httpRequestDurationSeconds,
  httpActiveConnections,
  metricsMiddleware,
};
