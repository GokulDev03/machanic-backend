const express = require('express');
const { pool } = require('../../config/database');
const { authenticate, requireTechnician } = require('../../middleware/auth');

const router = express.Router();
router.use(authenticate, requireTechnician);

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT b.*, s.name_en as service_name, s.name_ta as service_name_ta
       FROM bookings b
       LEFT JOIN services s ON b.service_id = s.id
       WHERE b.assigned_technician_id = $1
         AND b.status NOT IN ('completed', 'cancelled')
       ORDER BY b.preferred_date ASC, b.preferred_time_slot ASC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/history', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT b.*, s.name_en as service_name
       FROM bookings b
       LEFT JOIN services s ON b.service_id = s.id
       WHERE b.assigned_technician_id = $1
       ORDER BY b.updated_at DESC LIMIT 50`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.put('/:id/complete', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { note } = req.body;

    await client.query('BEGIN');
    const { rows: booking } = await client.query(
      `SELECT * FROM bookings WHERE id = $1 AND assigned_technician_id = $2`,
      [id, req.user.id]
    );
    if (!booking[0]) {
      return res.status(404).json({ error: 'Booking not found or not assigned to you' });
    }
    if (booking[0].status === 'completed') {
      return res.status(400).json({ error: 'Booking already completed' });
    }

    const { rows } = await client.query(
      `UPDATE bookings SET status = 'completed', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id]
    );
    await client.query(
      `INSERT INTO booking_status_log (booking_id, old_status, new_status, changed_by, note)
       VALUES ($1, $2, 'completed', $3, $4)`,
      [id, booking[0].status, req.user.id, note || 'Service completed by technician']
    );
    await client.query('COMMIT');

    res.json({ message: 'Booking marked as completed', booking: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
