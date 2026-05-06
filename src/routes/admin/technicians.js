const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../../config/database');
const { authenticate, requireAdmin } = require('../../middleware/auth');

const router = express.Router();
router.use(authenticate, requireAdmin);

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, phone, email, is_active, created_at FROM users
       WHERE role = 'technician' ORDER BY created_at DESC`
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, phone, email, password } = req.body;
    if (!name || !phone || !password) {
      return res.status(400).json({ error: 'Name, phone, and password required' });
    }
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (name, phone, email, password_hash, role)
       VALUES ($1,$2,$3,$4,'technician')
       RETURNING id, name, phone, email, role, created_at`,
      [name, phone, email || null, hash]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'Phone number already registered' });
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { name, phone, email, is_active } = req.body;
    const { rows } = await pool.query(
      `UPDATE users SET name=$1, phone=$2, email=$3, is_active=$4
       WHERE id=$5 AND role='technician'
       RETURNING id, name, phone, email, is_active`,
      [name, phone, email || null, is_active, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Technician not found' });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
