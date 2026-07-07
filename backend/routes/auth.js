const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const pool = require('../config/database');
const { sendVerificationEmail } = require('../config/mailer');
const { authenticateToken, generateToken, COOKIE_OPTS, loginValidation, registerValidation, configValidation, handleValidation } = require('../middleware/auth');

router.post('/register', registerValidation, handleValidation, async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const [existe] = await pool.query('SELECT id FROM usuarios WHERE email = ? OR username = ?', [email, username]);
    if (existe.length > 0) return res.status(409).json({ error: 'El email o usuario ya existe' });

    const hash = await bcrypt.hash(password, 10);
    const token = crypto.randomUUID();
    const [admins] = await pool.query("SELECT id FROM usuarios WHERE role='admin' LIMIT 1");
    const role = admins.length === 0 ? 'admin' : 'user';
    await pool.query(
      'INSERT INTO usuarios (username, email, password_hash, role, verification_token) VALUES (?, ?, ?, ?, ?)',
      [username, email, hash, role, token]
    );

    const enviado = await sendVerificationEmail(email, token);
    res.status(201).json({
      message: 'Registrado. Revisa tu email para verificar la cuenta.',
      email_enviado: enviado
    });
  } catch (err) {
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

router.get('/verify/:token', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id FROM usuarios WHERE verification_token = ?', [req.params.token]);
    if (rows.length === 0) return res.redirect('/');
    await pool.query('UPDATE usuarios SET verified = 1, verification_token = NULL WHERE id = ?', [rows[0].id]);
    res.redirect('/');
  } catch (err) {
    res.redirect('/');
  }
});

router.post('/login', loginValidation, handleValidation, async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await pool.query('SELECT * FROM usuarios WHERE email = ?', [email]);
    if (rows.length === 0) return res.status(401).json({ error: 'Credenciales inválidas' });
    const user = rows[0];
    if (!(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ error: 'Credenciales inválidas' });
    if (!user.verified) return res.status(403).json({ error: 'Email no verificado. Revisa tu bandeja de entrada.' });

    const jtoken = generateToken({ id: user.id, username: user.username, email: user.email, role: user.role || 'user' });
    res.cookie('token', jtoken, COOKIE_OPTS);
    res.json({
      user: {
        id: user.id, username: user.username, email: user.email, role: user.role || 'user',
        discord_token: user.discord_token || '', guild_id: user.guild_id || '',
        voice_channel_id: user.voice_channel_id || '', text_channel_id: user.text_channel_id || '',
        grupo_id: user.grupo_id || ''
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('token', { path: '/' });
  res.json({ ok: true });
});



router.get('/me', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, username, email, verified, role, discord_token, guild_id, voice_channel_id, text_channel_id, grupo_id FROM usuarios WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

router.put('/config', authenticateToken, configValidation, handleValidation, async (req, res) => {
  try {
    const { discord_token, guild_id, voice_channel_id, text_channel_id, grupo_id } = req.body;
    await pool.query(
      'UPDATE usuarios SET discord_token = ?, guild_id = ?, voice_channel_id = ?, text_channel_id = ?, grupo_id = ? WHERE id = ?',
      [discord_token || null, guild_id || null, voice_channel_id || null, text_channel_id || null, grupo_id || null, req.user.id]
    );
    res.json({ message: 'Configuración guardada' });
  } catch (err) {
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

router.put('/me', authenticateToken, async (req, res) => {
  try {
    const { username, email, password, current_password } = req.body;
    const [rows] = await pool.query('SELECT * FROM usuarios WHERE id = ?', [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    const user = rows[0];

    if (username && username !== user.username) {
      const [dup] = await pool.query('SELECT id FROM usuarios WHERE username = ? AND id != ?', [username, req.user.id]);
      if (dup.length > 0) return res.status(409).json({ error: 'El nombre de usuario ya está en uso' });
    }

    if (email && email !== user.email) {
      if (!current_password) return res.status(400).json({ error: 'Contraseña actual requerida para cambiar email' });
      if (!(await bcrypt.compare(current_password, user.password_hash))) return res.status(401).json({ error: 'Contraseña incorrecta' });
      const [dup] = await pool.query('SELECT id FROM usuarios WHERE email = ? AND id != ?', [email, req.user.id]);
      if (dup.length > 0) return res.status(409).json({ error: 'El email ya está registrado' });
    }

    if (password) {
      if (!current_password) return res.status(400).json({ error: 'Contraseña actual requerida para cambiar contraseña' });
      if (!(await bcrypt.compare(current_password, user.password_hash))) return res.status(401).json({ error: 'Contraseña incorrecta' });
    }

    const newUsername = username || user.username;
    const newEmail = email || user.email;
    const newHash = password ? await bcrypt.hash(password, 10) : user.password_hash;

    await pool.query(
      'UPDATE usuarios SET username = ?, email = ?, password_hash = ? WHERE id = ?',
      [newUsername, newEmail, newHash, req.user.id]
    );

    const jtoken = generateToken({ id: req.user.id, username: newUsername, email: newEmail, role: user.role || 'user' });
    res.cookie('token', jtoken, COOKIE_OPTS);
    res.json({ message: 'Cuenta actualizada', username: newUsername, email: newEmail });
  } catch (err) {
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

router.delete('/me', authenticateToken, async (req, res) => {
  try {
    const { captcha } = req.body;
    if (captcha !== 'ELIMINAR') return res.status(400).json({ error: 'Escribe ELIMINAR para confirmar' });

    const [rows] = await pool.query('SELECT role FROM usuarios WHERE id = ?', [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    if (rows[0].role === 'admin') {
      const [admins] = await pool.query("SELECT id FROM usuarios WHERE role='admin'");
      if (admins.length <= 1) return res.status(403).json({ error: 'No puedes eliminar el único administrador' });
    }

    await pool.query('DELETE FROM historial_eventos WHERE grupo_id IN (SELECT id FROM grupos WHERE user_id = ?)', [req.user.id]);
    await pool.query('DELETE FROM eventos WHERE grupo_id IN (SELECT id FROM grupos WHERE user_id = ?)', [req.user.id]);
    await pool.query('DELETE FROM participantes WHERE grupo_id IN (SELECT id FROM grupos WHERE user_id = ?)', [req.user.id]);
    await pool.query('DELETE FROM grupos WHERE user_id = ?', [req.user.id]);
    await pool.query('DELETE FROM usuarios WHERE id = ?', [req.user.id]);

    res.clearCookie('token', { path: '/' });
    res.json({ message: 'Cuenta eliminada' });
  } catch (err) {
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
