const express = require('express');
const { pool } = require('../config/database');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM services WHERE is_active = true ORDER BY id ASC'
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
