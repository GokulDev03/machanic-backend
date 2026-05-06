const express = require('express');
const { pool } = require('../../config/database');
const { authenticate, requireAdmin } = require('../../middleware/auth');

const router = express.Router();
router.use(authenticate, requireAdmin);

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM services ORDER BY id ASC');
    res.json(rows);
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const { name_en, name_ta, description_en, description_ta, price_from, price_to, icon } = req.body;
    if (!name_en || !name_ta) return res.status(400).json({ error: 'English and Tamil names required' });

    const { rows } = await pool.query(
      `INSERT INTO services (name_en, name_ta, description_en, description_ta, price_from, price_to, icon)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [name_en, name_ta, description_en, description_ta, price_from, price_to, icon]
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { name_en, name_ta, description_en, description_ta, price_from, price_to, icon, is_active } = req.body;
    const { rows } = await pool.query(
      `UPDATE services SET name_en=$1, name_ta=$2, description_en=$3, description_ta=$4,
       price_from=$5, price_to=$6, icon=$7, is_active=$8
       WHERE id=$9 RETURNING *`,
      [name_en, name_ta, description_en, description_ta, price_from, price_to, icon, is_active, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Service not found' });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await pool.query('UPDATE services SET is_active = false WHERE id = $1', [req.params.id]);
    res.json({ message: 'Service deactivated' });
  } catch (err) { next(err); }
});

module.exports = router;
