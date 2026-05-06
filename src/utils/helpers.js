const generateBookingNumber = async (pool) => {
  const year = new Date().getFullYear();
  const { rows } = await pool.query(
    `SELECT COUNT(*) as count FROM bookings WHERE EXTRACT(YEAR FROM created_at) = $1`,
    [year]
  );
  const seq = parseInt(rows[0].count) + 1;
  return `ASS-${year}-${String(seq).padStart(3, '0')}`;
};

module.exports = { generateBookingNumber };
