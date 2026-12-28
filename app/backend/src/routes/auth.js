const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../db/pool');
const { getEnvConfig } = require('../config/env');
const { authenticateToken } = require('../middleware/authMiddleware');
const { asyncHandler } = require('../middleware/errorHandler');
const {
  AppError,
  requireNonEmptyString,
  validateEmail,
} = require('../utils/validators');
const logger = require('../utils/logger');

const router = express.Router();
const SALT_ROUNDS = 10;

function signAuthToken(user) {
  const { jwt: jwtCfg } = getEnvConfig();
  if (!jwtCfg.secret) {
    throw new AppError(500, 'JWT_SECRET is not configured');
  }
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    jwtCfg.secret,
    { expiresIn: jwtCfg.expiresIn }
  );
}

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const name = requireNonEmptyString(req.body.name, 'name', 100);
    const email = validateEmail(req.body.email);
    const password = requireNonEmptyString(req.body.password, 'password', 128);

    if (password.length < 6) {
      throw new AppError(400, 'password must be at least 6 characters long');
    }

    const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      throw new AppError(409, 'Email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const result = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'customer')
       RETURNING id, name, email, role, created_at`,
      [name, email, passwordHash]
    );

    const user = result.rows[0];
    const token = signAuthToken(user);

    logger.info({ userId: user.id, email: user.email }, 'New user registered');
    return res.status(201).json({
      message: 'User registered successfully',
      user,
      token,
    });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = validateEmail(req.body.email);
    const password = requireNonEmptyString(req.body.password, 'password', 128);

    const result = await query(
      'SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      throw new AppError(401, 'Invalid email or password');
    }

    const record = result.rows[0];
    const isMatch = await bcrypt.compare(password, record.password_hash);
    if (!isMatch) {
      throw new AppError(401, 'Invalid email or password');
    }

    const user = {
      id: record.id,
      name: record.name,
      email: record.email,
      role: record.role,
      created_at: record.created_at,
    };
    const token = signAuthToken(user);

    logger.info({ userId: user.id }, 'User authenticated successfully');
    return res.status(200).json({
      message: 'Login successful',
      user,
      token,
    });
  })
);

router.get(
  '/me',
  authenticateToken,
  asyncHandler(async (req, res) => {
    const result = await query(
      'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    if (result.rows.length === 0) {
      throw new AppError(404, 'User not found');
    }
    return res.status(200).json({ user: result.rows[0] });
  })
);

module.exports = router;
