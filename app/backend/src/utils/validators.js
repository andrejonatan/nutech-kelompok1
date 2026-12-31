class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'AppError';
  }
}

function parsePositiveInt(raw, fieldName = 'id') {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new AppError(400, `${fieldName} must be a positive integer`);
  }
  return value;
}

function parseNonNegativeNumber(raw, fieldName) {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new AppError(400, `${fieldName} must be a non-negative number`);
  }
  return value;
}

function parseNonNegativeInt(raw, fieldName) {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new AppError(400, `${fieldName} must be a non-negative integer`);
  }
  return value;
}

function requireNonEmptyString(raw, fieldName, maxLen = 255) {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new AppError(400, `${fieldName} is required`);
  }
  const trimmed = raw.trim();
  if (trimmed.length > maxLen) {
    throw new AppError(400, `${fieldName} must not exceed ${maxLen} characters`);
  }
  return trimmed;
}

function validateEmail(raw) {
  const email = requireNonEmptyString(raw, 'email', 150).toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
  if (!emailRegex.test(email)) {
    throw new AppError(400, 'Invalid email format');
  }
  return email;
}

module.exports = {
  AppError,
  parsePositiveInt,
  parseNonNegativeNumber,
  parseNonNegativeInt,
  requireNonEmptyString,
  validateEmail,
};
