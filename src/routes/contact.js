const express = require('express');
const { pool } = require('../config/database');

const router = express.Router();

router.post('/', async (req, res, next) => {
  try {
    const { name, phone, message } = req.body;
    if (!name || !phone || !message) {
      return res.status(400).json({ error: 'Name, phone, and message are required' });
    }
    await pool.query(
      'INSERT INTO contact_messages (name, phone, message) VALUES ($1, $2, $3)',
      [name, phone, message]
    );
    res.status(201).json({ message: 'Message sent successfully. We will contact you soon.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
