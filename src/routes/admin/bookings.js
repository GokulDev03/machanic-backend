const express = require('express');
const { pool } = require('../../config/database');
const { authenticate, requireAdmin } = require('../../middleware/auth');
const { sendSMS } = require('../../utils/twilio');

const router = express.Router();
router.use(authenticate, requireAdmin);

router.get('/stats', async (req, res, next) => {
  try {
    const { rows: statusCounts } = await pool.query(
      `SELECT status, COUNT(*) as count FROM bookings GROUP BY status`
    );
    const { rows: todayRows } = await pool.query(
      `SELECT COUNT(*) as count FROM bookings WHERE DATE(created_at) = CURRENT_DATE`
    );
    const { rows: recent } = await pool.query(
      `SELECT b.*, s.name_en as service_name, u.name as technician_name
       FROM bookings b
       LEFT JOIN services s ON b.service_id = s.id
       LEFT JOIN users u ON b.assigned_technician_id = u.id
       ORDER BY b.created_at DESC LIMIT 10`
    );
    const { rows: unread } = await pool.query(
      `SELECT COUNT(*) as count FROM contact_messages WHERE is_read = false`
    );
    res.json({
      statusCounts,
      todayCount: parseInt(todayRows[0].count),
      recentBookings: recent,
      unreadMessages: parseInt(unread[0].count),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { status, date, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const params = [];
    let where = 'WHERE 1=1';

    if (status) { params.push(status); where += ` AND b.status = $${params.length}`; }
    if (date)   { params.push(date);   where += ` AND b.preferred_date = $${params.length}`; }

    const countParams = [...params];
    const { rows: countRows } = await pool.query(
      `SELECT COUNT(*) FROM bookings b ${where}`,
      countParams
    );

    params.push(parseInt(limit), offset);
    const { rows } = await pool.query(
      `SELECT b.*, s.name_en as service_name, u.name as technician_name
       FROM bookings b
       LEFT JOIN services s ON b.service_id = s.id
       LEFT JOIN users u ON b.assigned_technician_id = u.id
       ${where}
       ORDER BY b.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      bookings: rows,
      total: parseInt(countRows[0].count),
      page: parseInt(page),
      limit: parseInt(limit),
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/status', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { status, admin_notes } = req.body;
    const valid = ['pending', 'confirmed', 'assigned', 'completed', 'cancelled'];
    if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status' });

    await client.query('BEGIN');
    const { rows: old } = await client.query(
      'SELECT status, customer_phone, customer_name, booking_number FROM bookings WHERE id = $1',
      [id]
    );
    if (!old[0]) return res.status(404).json({ error: 'Booking not found' });

    const { rows } = await client.query(
      `UPDATE bookings SET status = $1, admin_notes = COALESCE($2, admin_notes), updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [status, admin_notes || null, id]
    );
    await client.query(
      `INSERT INTO booking_status_log (booking_id, old_status, new_status, changed_by, note)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, old[0].status, status, req.user.id, admin_notes || null]
    );
    await client.query('COMMIT');

    const sms = `Dear ${old[0].customer_name}, your A S SERVICE booking #${old[0].booking_number} is now: ${status.toUpperCase()}. Queries: +91-9999999999`;
    sendSMS(old[0].customer_phone, sms);

    res.json({ message: 'Status updated successfully', booking: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

router.put('/:id/assign', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { technician_id } = req.body;
    if (!technician_id) return res.status(400).json({ error: 'technician_id required' });

    await client.query('BEGIN');
    const { rows: tech } = await client.query(
      `SELECT name, phone FROM users WHERE id = $1 AND role = 'technician' AND is_active = true`,
      [technician_id]
    );
    if (!tech[0]) return res.status(404).json({ error: 'Technician not found or inactive' });

    const { rows: old } = await client.query(
      'SELECT status, customer_phone, customer_name, booking_number FROM bookings WHERE id = $1',
      [id]
    );
    if (!old[0]) return res.status(404).json({ error: 'Booking not found' });

    const { rows } = await client.query(
      `UPDATE bookings SET assigned_technician_id = $1, status = 'assigned', updated_at = NOW()
       WHERE id = $2 RETURNING *`,
      [technician_id, id]
    );
    await client.query(
      `INSERT INTO booking_status_log (booking_id, old_status, new_status, changed_by, note)
       VALUES ($1, $2, 'assigned', $3, $4)`,
      [id, old[0].status, req.user.id, `Assigned to ${tech[0].name}`]
    );
    await client.query('COMMIT');

    const sms = `Dear ${old[0].customer_name}, technician ${tech[0].name} (${tech[0].phone}) has been assigned to your A S SERVICE booking #${old[0].booking_number}.`;
    sendSMS(old[0].customer_phone, sms);

    res.json({ message: 'Technician assigned successfully', booking: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
