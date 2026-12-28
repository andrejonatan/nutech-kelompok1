const logger = require('../utils/logger');
const { AppError } = require('../utils/validators');

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function notFoundHandler(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || (err.type === 'entity.parse.failed' ? 400 : 500);
  const message = statusCode >= 500 ? 'Internal server error' : err.message;

  if (statusCode >= 500) {
    logger.error(
      {
        err: err.message,
        method: req.method,
        path: req.originalUrl,
        statusCode,
      },
      'Unhandled application error'
    );
  } else {
    logger.warn(
      {
        err: err.message,
        method: req.method,
        path: req.originalUrl,
        statusCode,
      },
      'Request validation or client error'
    );
  }

  res.status(statusCode).json({
    error: message,
  });
}

module.exports = {
  asyncHandler,
  notFoundHandler,
  errorHandler,
};
