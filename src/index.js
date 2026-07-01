require('dotenv').config();
const express = require('express');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const servicesRoutes = require('./routes/services');
const bookingsRoutes = require('./routes/bookings');
const contactRoutes = require('./routes/contact');
const adminBookingsRoutes = require('./routes/admin/bookings');
const adminServicesRoutes = require('./routes/admin/services');
const adminTechniciansRoutes = require('./routes/admin/technicians');
const technicianRoutes = require('./routes/technician/bookings');
const { pool } = require('./config/database');


const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'A S SERVICE API', version: '1.0.0' }));

app.use('/api/auth', authRoutes);
app.use('/api/services', servicesRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/admin/bookings', adminBookingsRoutes);
app.use('/api/admin/services', adminServicesRoutes);
app.use('/api/admin/technicians', adminTechniciansRoutes);
app.use('/api/technician/bookings', technicianRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`A S SERVICE API running on port ${PORT}`);
});
(async () => {
  try {
    await pool.query('SELECT NOW()');
    console.log('✅ PostgreSQL Connected Successfully');
  } catch (err) {
    console.error('❌ Database Connection Failed');
    console.error(err);
  }
})();

module.exports = app;
