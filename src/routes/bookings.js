const express = require('express');
const { pool } = require('../config/database');
const { generateBookingNumber } = require('../utils/helpers');
const { sendWhatsApp } = require('../utils/twilio');

const router = express.Router();

router.post('/', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const {
      customer_name, customer_phone, customer_address,
      service_id, appliance_brand, issue_description,
      preferred_date, preferred_time_slot,
    } = req.body;

    if (!customer_name || !customer_phone || !customer_address || !service_id || !preferred_date || !preferred_time_slot) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const { rows: svcRows } = await pool.query(
      'SELECT name_en FROM services WHERE id = $1 AND is_active = true',
      [service_id]
    );
    if (!svcRows[0]) return res.status(400).json({ error: 'Invalid service' });

    await client.query('BEGIN');
    const booking_number = await generateBookingNumber(pool);

    const { rows } = await client.query(
      `INSERT INTO bookings
         (booking_number, customer_name, customer_phone, customer_address,
          service_id, appliance_brand, issue_description, preferred_date, preferred_time_slot)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [booking_number, customer_name, customer_phone, customer_address,
       service_id, appliance_brand, issue_description, preferred_date, preferred_time_slot]
    );

    await client.query(
      `INSERT INTO booking_status_log (booking_id, old_status, new_status, note)
       VALUES ($1, NULL, 'pending', 'Booking created')`,
      [rows[0].id]
    );
    await client.query('COMMIT');

    const msg = `Hello ${customer_name}! Your A S SERVICE booking is confirmed.\nBooking #: ${booking_number}\nService: ${svcRows[0].name_en}\nDate: ${preferred_date} | Time: ${preferred_time_slot}\nWe will contact you soon. For queries call: +91-9999999999`;
    sendWhatsApp(customer_phone, msg);

    res.status(201).json({
      message: 'Booking created successfully',
      booking_number,
      booking: rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

router.get('/:booking_number', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT b.*, s.name_en as service_name_en, s.name_ta as service_name_ta,
              u.name as technician_name, u.phone as technician_phone
       FROM bookings b
       LEFT JOIN services s ON b.service_id = s.id
       LEFT JOIN users u ON b.assigned_technician_id = u.id
       WHERE b.booking_number = $1`,
      [req.params.booking_number.toUpperCase()]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Booking not found' });

    const { rows: logs } = await pool.query(
      `SELECT bsl.*, u.name as changed_by_name
       FROM booking_status_log bsl
       LEFT JOIN users u ON bsl.changed_by = u.id
       WHERE bsl.booking_id = $1
       ORDER BY bsl.created_at ASC`,
      [rows[0].id]
    );

    res.json({ booking: rows[0], statusLog: logs });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
