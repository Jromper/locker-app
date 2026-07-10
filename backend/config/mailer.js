const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || ''
  }
});

async function sendVerificationEmail(email, token) {
  const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
  const verifyUrl = `${baseUrl}/api/auth/verify/${token}`;
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || '"LockeR" <noreply@locker.app>',
      to: email,
      subject: 'Verifica tu cuenta - LockeR',
      html: `
        <h2>Bienvenido a LockeR</h2>
        <p>Haz clic en el siguiente enlace para verificar tu cuenta:</p>
        <a href="${verifyUrl}" style="display:inline-block;padding:12px 24px;background:#c9a84c;color:#fff;text-decoration:none;border-radius:6px;">Verificar Email</a>
        <p>O copia este enlace: <br>${verifyUrl}</p>
        <hr><p style="color:#888;">Si no creaste esta cuenta, ignora este mensaje.</p>
      `
    });
    return true;
  } catch (err) {
    console.error('Error enviando email:', err.message);
    return false;
  }
}

module.exports = { sendVerificationEmail };
