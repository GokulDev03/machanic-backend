require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const { pool } = require('./config/database');

async function seed() {
  const client = await pool.connect();
  try {
    console.log('Seeding database...');

    const adminHash = await bcrypt.hash('admin123', 10);
    await client.query(`
      INSERT INTO users (name, phone, email, password_hash, role)
      VALUES ('Admin', '9999999999', 'admin@asservice.com', $1, 'admin')
      ON CONFLICT (phone) DO UPDATE SET password_hash = $1
    `, [adminHash]);
    console.log('Admin user created: phone=9999999999 password=admin123');

    await client.query(`
      INSERT INTO services (name_en, name_ta, description_en, description_ta, price_from, price_to, icon)
      VALUES
        ('AC Service & Repair', 'ஏசி சர்வீஸ் & பழுது', 'Complete AC service including cleaning, gas filling, and all repair works', 'சுத்தம், கேஸ் நிரப்புதல் மற்றும் அனைத்து பழுது பணிகள் உட்பட முழுமையான ஏசி சர்வீஸ்', 500, 3000, 'wind'),
        ('Refrigerator Repair', 'குளிர்சாதன பெட்டி பழுது', 'All types of refrigerator repairs including cooling, compressor, and ice-maker issues', 'குளிர்ச்சி, கம்பரசர் மற்றும் ஐஸ் மேக்கர் பிரச்சினைகள் உட்பட அனைத்து வகையான குளிர்சாதன பெட்டி பழுது', 400, 2500, 'box'),
        ('Washing Machine Service', 'வாஷிங் மெஷின் சர்வீஸ்', 'Washing machine repair and service for all brands - front load and top load', 'முன்பக்க மற்றும் மேற்புற சுமை உட்பட அனைத்து பிராண்டுகளுக்கும் வாஷிங் மெஷின் பழுது மற்றும் சர்வீஸ்', 350, 2000, 'waves'),
        ('TV Repair', 'டிவி பழுது', 'Television repair for LED, LCD, OLED and Smart TVs of all brands', 'அனைத்து பிராண்டுகளின் LED, LCD, OLED மற்றும் ஸ்மார்ட் டிவிகளுக்கான தொலைக்காட்சி பழுது', 300, 2500, 'tv')
      ON CONFLICT DO NOTHING
    `);
    console.log('Default services inserted');

    console.log('Seeding complete!');
  } catch (err) {
    console.error('Seed error:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
