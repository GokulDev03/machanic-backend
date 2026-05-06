let twilioClient = null;

const initTwilio = () => {
  if (!twilioClient && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    try {
      const twilio = require('twilio');
      twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    } catch {
      console.warn('Twilio not available, messages will be logged only');
    }
  }
};

const sendSMS = async (to, message) => {
  initTwilio();
  if (!twilioClient) {
    console.log(`[SMS] To: ${to} | ${message}`);
    return;
  }
  try {
    await twilioClient.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: to.startsWith('+') ? to : `+91${to}`,
    });
  } catch (err) {
    console.error('SMS error:', err.message);
  }
};

const sendWhatsApp = async (to, message) => {
  initTwilio();
  if (!twilioClient) {
    console.log(`[WhatsApp] To: ${to} | ${message}`);
    return;
  }
  try {
    await twilioClient.messages.create({
      body: message,
      from: `whatsapp:${process.env.TWILIO_PHONE_NUMBER}`,
      to: `whatsapp:${to.startsWith('+') ? to : `+91${to}`}`,
    });
  } catch (err) {
    console.error('WhatsApp error:', err.message);
  }
};

module.exports = { sendSMS, sendWhatsApp };
