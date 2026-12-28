const express = require('express');
const { getPool, query } = require('../db/pool');
const { authenticateToken } = require('../middleware/authMiddleware');
const { asyncHandler } = require('../middleware/errorHandler');
const {
  AppError,
  parsePositiveInt,
  requireNonEmptyString,
} = require('../utils/validators');
const logger = require('../utils/logger');

const router = express.Router();
const VALID_STATUSES = new Set(['pending', 'processing', 'shipped', 'completed', 'cancelled']);

router.use(authenticateToken);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT o.id, o.user_id, o.product_id, p.name AS product_name, p.category AS product_category,
              o.quantity, o.total_price::float8 AS total_price, o.status, o.created_at, o.updated_at
       FROM orders o
       INNER JOIN products p ON p.id = o.product_id
       WHERE o.user_id = $1
       ORDER BY o.created_at DESC, o.id DESC`,
      [req.user.id]
    );
    return res.status(200).json({ orders: result.rows });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const orderId = parsePositiveInt(req.params.id, 'order id');
    const result = await query(
      `SELECT o.id, o.user_id, o.product_id, p.name AS product_name, p.category AS product_category,
              o.quantity, o.total_price::float8 AS total_price, o.status, o.created_at, o.updated_at
       FROM orders o
       INNER JOIN products p ON p.id = o.product_id
       WHERE o.id = $1 AND o.user_id = $2`,
      [orderId, req.user.id]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Order not found');
    }

    return res.status(200).json({ order: result.rows[0] });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const productId = parsePositiveInt(req.body.product_id, 'product_id');
    const quantity = parsePositiveInt(req.body.quantity, 'quantity');

    const client = await getPool().connect();
    try {
      await client.query('BEGIN');

      const productRes = await client.query(
        'SELECT id, name, price::float8 AS price, stock FROM products WHERE id = $1 FOR UPDATE',
        [productId]
      );
      if (productRes.rows.length === 0) {
        throw new AppError(404, 'Product not found');
      }

      const product = productRes.rows[0];
      if (product.stock < quantity) {
        throw new AppError(409, `Insufficient stock for ${product.name} (available: ${product.stock})`);
      }

      await client.query(
        'UPDATE products SET stock = stock - $1, updated_at = NOW() WHERE id = $2',
        [quantity, productId]
      );

      const totalPrice = Number((product.price * quantity).toFixed(2));
      const orderRes = await client.query(
        `INSERT INTO orders (user_id, product_id, quantity, total_price, status)
         VALUES ($1, $2, $3, $4, 'pending')
         RETURNING id, user_id, product_id, quantity, total_price::float8 AS total_price, status, created_at, updated_at`,
        [req.user.id, productId, quantity, totalPrice]
      );

      await client.query('COMMIT');

      const order = {
        ...orderRes.rows[0],
        product_name: product.name,
      };
      logger.info({ orderId: order.id, userId: req.user.id, productId, quantity }, 'Order created');
      return res.status(201).json({ order });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const orderId = parsePositiveInt(req.params.id, 'order id');
    const status = requireNonEmptyString(req.body.status, 'status', 30).toLowerCase();

    if (!VALID_STATUSES.has(status)) {
      throw new AppError(400, `status must be one of: ${Array.from(VALID_STATUSES).join(', ')}`);
    }

    const result = await query(
      `UPDATE orders
       SET status = $1, updated_at = NOW()
       WHERE id = $2 AND user_id = $3
       RETURNING id, user_id, product_id, quantity, total_price::float8 AS total_price, status, created_at, updated_at`,
      [status, orderId, req.user.id]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Order not found');
    }

    logger.info({ orderId, userId: req.user.id, status }, 'Order status updated');
    return res.status(200).json({ order: result.rows[0] });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const orderId = parsePositiveInt(req.params.id, 'order id');
    const result = await query(
      'DELETE FROM orders WHERE id = $1 AND user_id = $2 RETURNING id',
      [orderId, req.user.id]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Order not found');
    }

    logger.info({ orderId, userId: req.user.id }, 'Order deleted');
    return res.status(200).json({ message: 'Order deleted successfully', id: orderId });
  })
);

module.exports = router;
