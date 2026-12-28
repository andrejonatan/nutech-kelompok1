const jwt = require('jsonwebtoken');
const { getEnvConfig } = require('../config/env');
const { AppError } = require('../utils/validators');

function authenticateToken(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError(401, 'Authorization header missing or invalid'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError(401, 'Authentication token is required'));
  }

  const { jwt: jwtCfg } = getEnvConfig();
  if (!jwtCfg.secret) {
    return next(new AppError(500, 'JWT_SECRET is not configured on the server'));
  }

  try {
    const decoded = jwt.verify(token, jwtCfg.secret);
    req.user = {
      id: decoded.id,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
    };
    return next();
  } catch (err) {
    return next(new AppError(401, 'Invalid or expired token'));
  }
}

module.exports = {
  authenticateToken,
};
