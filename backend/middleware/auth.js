const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');

const JWT_SECRET = process.env.JWT_SECRET || 'locker_secret_dev_2024';

const COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  path: '/'
};

function authenticateToken(req, res, next) {
  const token = req.cookies?.token || (req.headers['authorization'] && req.headers['authorization'].split(' ')[1]);
  if (!token) return res.status(401).json({ error: 'No autorizado' });
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Token inválido' });
    req.user = user;
    next();
  });
}

function requireAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') return next();
  res.status(403).json({ error: 'Solo el administrador puede realizar esta acción' });
}

function optionalAuth(req, res, next) {
  const token = req.cookies?.token;
  if (token) {
    jwt.verify(token, JWT_SECRET, (err, user) => {
      if (!err) req.user = user;
      next();
    });
  } else {
    next();
  }
}

function generateToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Email inválido'),
  body('password').isLength({ min: 1 }).withMessage('Contraseña requerida')
];

const registerValidation = [
  body('username').trim().isLength({ min: 2, max: 30 }).matches(/^[a-zA-Z0-9_]+$/).withMessage('Usuario: 2-30 caracteres, solo letras/números/_'),
  body('email').isEmail().normalizeEmail().withMessage('Email inválido'),
  body('password').isLength({ min: 6 }).withMessage('Contraseña: mínimo 6 caracteres')
];

const configValidation = [
  body('discord_token').optional({ nullable: true }).trim().isString(),
  body('guild_id').optional({ nullable: true }).trim().isString(),
  body('voice_channel_id').optional({ nullable: true }).trim().isString(),
  body('text_channel_id').optional({ nullable: true }).trim().isString(),
  body('grupo_id').optional({ nullable: true }).trim().isString()
];

function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg });
  next();
}

module.exports = { authenticateToken, optionalAuth, requireAdmin, generateToken, JWT_SECRET, COOKIE_OPTS, loginValidation, registerValidation, configValidation, handleValidation };
