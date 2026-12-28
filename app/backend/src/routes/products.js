const express = require('express');
const { query } = require('../db/pool');
const { authenticateToken } = require('../middleware/authMiddleware');
const { asyncHandler } = require('../middleware/errorHandler');
const {
  AppError,
  parseNonNegativeInt,
  parseNonNegativeNumber,
  parsePositiveInt,
  requireNonEmptyString,
} = require('../utils/validators');
const logger = require('../utils/logger');

const router = express.Router();

function parseProductPayload(body) {
  const name = requireNonEmptyString(body.name, 'name', 150);
  const category = requireNonEmptyString(body.category, 'category', 80);
  const price = parseNonNegativeNumber(body.price, 'price');
  const stock = parseNonNegativeInt(body.stock ?? 0, 'stock');
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const imageUrl = typeof body.image_url === 'string' ? body.image_url.trim() : '';

  return { name, description, category, price, stock, imageUrl };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const conditions = [];
    const params = [];

    if (typeof req.query.search === 'string' && req.query.search.trim().length > 0) {
      params.push(`%${req.query.search.trim()}%`);
      conditions.push(`(name ILIKE $${params.length} OR description ILIKE $${params.length})`);
    }

    if (typeof req.query.category === 'string' && req.query.category.trim().length > 0) {
      params.push(req.query.category.trim());
      conditions.push(`LOWER(category) = LOWER($${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT id, name, description, category, price::float8 AS price, stock, image_url, created_by, created_at, updated_at
      FROM products
      ${whereClause}
      ORDER BY id ASC
    `;

    const result = await query(sql, params);
    return res.status(200).json({ products: result.rows });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const productId = parsePositiveInt(req.params.id, 'product id');
    const result = await query(
      `SELECT id, name, description, category, price::float8 AS price, stock, image_url, created_by, created_at, updated_at
       FROM products WHERE id = $1`,
      [productId]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Product not found');
    }

    return res.status(200).json({ product: result.rows[0] });
  })
);

router.post(
  '/',
  authenticateToken,
  asyncHandler(async (req, res) => {
    const { name, description, category, price, stock, imageUrl } = parseProductPayload(req.body);

    const result = await query(
      `INSERT INTO products (name, description, category, price, stock, image_url, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, description, category, price::float8 AS price, stock, image_url, created_by, created_at, updated_at`,
      [name, description, category, price, stock, imageUrl, req.user.id]
    );

    const product = result.rows[0];
    logger.info({ productId: product.id, userId: req.user.id }, 'Product created');
    return res.status(201).json({ product });
  })
);

router.put(
  '/:id',
  authenticateToken,
  asyncHandler(async (req, res) => {
    const productId = parsePositiveInt(req.params.id, 'product id');
    const { name, description, category, price, stock, imageUrl } = parseProductPayload(req.body);

    const result = await query(
      `UPDATE products
       SET name = $1, description = $2, category = $3, price = $4, stock = $5, image_url = $6, updated_at = NOW()
       WHERE id = $7
       RETURNING id, name, description, category, price::float8 AS price, stock, image_url, created_by, created_at, updated_at`,
      [name, description, category, price, stock, imageUrl, productId]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Product not found');
    }

    logger.info({ productId, userId: req.user.id }, 'Product updated');
    return res.status(200).json({ product: result.rows[0] });
  })
);

router.delete(
  '/:id',
  authenticateToken,
  asyncHandler(async (req, res) => {
    const productId = parsePositiveInt(req.params.id, 'product id');
    try {
      const result = await query('DELETE FROM products WHERE id = $1 RETURNING id', [productId]);
      if (result.rows.length === 0) {
        throw new AppError(404, 'Product not found');
      }
      logger.info({ productId, userId: req.user.id }, 'Product deleted');
      return res.status(200).json({ message: 'Product deleted successfully', id: productId });
    } catch (err) {
      if (err.code === '23503') {
        throw new AppError(409, 'Cannot delete product because it is referenced by existing orders');
      }
      throw err;
    }
  })
);

module.exports = router;
