require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const crypto = require('crypto');
const cors = require('cors');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const groupRoutes = require('./routes/groups');
const participantRoutes = require('./routes/participants');
const eventRoutes = require('./routes/events');
const authRoutes = require('./routes/auth');
const { authenticateToken, requireAdmin } = require('./middleware/auth');

const app = express();
const PORT = 3000;
const BOT_API = 'http://localhost:3001';
const INTERNAL_KEY = process.env.INTERNAL_KEY || 'locker_internal_dev_2024';

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser(process.env.COOKIE_SECRET || 'locker_cookie_secret'));
app.set('trust proxy', 1);
app.use(express.json({ limit: '10kb' }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 2000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas peticiones. Intenta de nuevo más tarde.' }
});
app.use(limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Intenta de nuevo más tarde.' }
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.use('/audio', express.static(path.join(__dirname, 'audio')));

// CSRF protection: double-submit cookie pattern
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.path.startsWith('/auth/login') || req.path.startsWith('/auth/register') || req.path.startsWith('/auth/logout') || req.path.startsWith('/auth/csrf') || req.path.startsWith('/internal/')) return next();
  const cookieToken = req.cookies && req.cookies['locker-csrf'];
  const headerToken = req.headers['x-csrf-token'];
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ error: 'CSRF token inválido' });
  }
  next();
});

app.use('/api/auth', authRoutes);

app.get('/api/auth/csrf', (req, res) => {
  const token = crypto.randomBytes(32).toString('hex');
  res.cookie('locker-csrf', token, {
    httpOnly: false, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 24 * 60 * 60 * 1000
  });
  res.json({ csrfToken: token });
});

// Internal event trigger (called by bot with API key, no JWT needed)
app.post('/api/internal/eventos/trigger', async (req, res) => {
  if (req.headers['x-internal-key'] !== INTERNAL_KEY) {
    return res.status(403).json({ error: 'No autorizado' });
  }
  try {
    const { grupoId } = req.body;
    const pool = require('./config/database');
    const [eventos] = await pool.query(
      'SELECT * FROM eventos WHERE grupo_id = ? AND activo = TRUE ORDER BY RAND()',
      [grupoId]
    );
    if (eventos.length === 0) {
      return res.status(404).json({ error: 'No hay eventos activos para este grupo' });
    }
    const evento = eventos[0];
    const [participantes] = await pool.query(
      'SELECT * FROM participantes WHERE grupo_id = ? AND esta_vivo = TRUE',
      [grupoId]
    );
    let afectados = [];
    let resultado = '';
    if (participantes.length > 0) {
      const pesos = participantes.map(p => 1 / (1 + p.veces_seleccionado));
      const totalPeso = pesos.reduce((a, b) => a + b, 0);
      let random = Math.random() * totalPeso;
      let seleccionado = participantes[participantes.length - 1];
      for (let i = 0; i < participantes.length; i++) {
        random -= pesos[i];
        if (random <= 0) { seleccionado = participantes[i]; break; }
      }
      await pool.query(
        'UPDATE participantes SET veces_seleccionado = veces_seleccionado + 1 WHERE id = ?',
        [seleccionado.id]
      );
      const [actualizados] = await pool.query(
        'SELECT veces_seleccionado FROM participantes WHERE grupo_id = ? AND esta_vivo = TRUE',
        [grupoId]
      );
      if (actualizados.every(p => p.veces_seleccionado > 0)) {
        await pool.query(
          'UPDATE participantes SET veces_seleccionado = 0 WHERE grupo_id = ? AND esta_vivo = TRUE',
          [grupoId]
        );
      }
      afectados.push(seleccionado.nombre);
      resultado = `Evento "${evento.nombre}" activado. Afectado: ${seleccionado.nombre}`;
    } else {
      resultado = `Evento "${evento.nombre}" activado. No hay participantes vivos.`;
    }
    await pool.query(
      'INSERT INTO historial_eventos (grupo_id, evento_id, evento_nombre, evento_descripcion, evento_tipo, participantes_afectados, resultado) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [grupoId, evento.id, evento.nombre, evento.descripcion, evento.tipo, JSON.stringify(afectados), resultado]
    );
    await pool.query(
      'DELETE FROM historial_eventos WHERE grupo_id = ? AND id NOT IN (SELECT id FROM (SELECT id FROM historial_eventos WHERE grupo_id = ? ORDER BY created_at DESC LIMIT 6) AS t)',
      [grupoId, grupoId]
    );
    res.json({
      evento: { id: evento.id, nombre: evento.nombre, descripcion: evento.descripcion, tipo: evento.tipo },
      afectados,
      resultado
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Protected API routes
app.use('/api/grupos', authenticateToken, groupRoutes);
app.use('/api/participantes', authenticateToken, participantRoutes);
app.use('/api/eventos', authenticateToken, eventRoutes);

// Auth pages
app.get('/iniciar-sesion', (req, res) => res.sendFile(path.join(__dirname, '..', 'frontend', 'login.html')));
app.get('/registro', (req, res) => res.sendFile(path.join(__dirname, '..', 'frontend', 'registro.html')));
app.get('/app', (req, res) => res.sendFile(path.join(__dirname, '..', 'frontend', 'app.html')));
app.get('/config', (req, res) => res.sendFile(path.join(__dirname, '..', 'frontend', 'config.html')));

// Bot API proxy
function botRequest(method, url, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(BOT_API + url);
    const opts = {
      hostname: u.hostname, port: u.port, path: u.pathname + u.search, method,
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    };
    const r = http.request(opts, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch { resolve({ ok: false }); }
      });
    });
    r.on('error', () => resolve(null));
    r.on('timeout', () => { r.destroy(); resolve(null); });
    if (body) {
      const data = JSON.stringify(body);
      r.setHeader('Content-Length', Buffer.byteLength(data));
      r.write(data);
    }
    r.end();
  });
}

app.post('/api/timer/start', authenticateToken, async (req, res) => {
  const r = await botRequest('POST', '/start', { userId: req.user.id });
  if (r) return res.json(r);
  res.json({ ok: false, message: 'Bot no conectado' });
});

app.post('/api/timer/stop', authenticateToken, async (req, res) => {
  const r = await botRequest('POST', '/stop', { userId: req.user.id });
  if (r) return res.json(r);
  res.json({ ok: false, message: 'Bot no conectado' });
});

app.post('/api/timer/evento', authenticateToken, async (req, res) => {
  const r = await botRequest('POST', '/evento', { userId: req.user.id });
  if (r) return res.json(r);
  res.json({ ok: false, message: 'Bot no conectado' });
});

app.get('/api/timer/status', authenticateToken, async (req, res) => {
  const r = await botRequest('GET', `/status?userId=${req.user.id}`);
  if (r) return res.json({ activo: r.userTimer || false, bot: r.bot || '' });
  res.json({ activo: false, bot: '' });
});

let botProcess = null;
let lavalinkProcess = null;

const IS_WIN = process.platform === 'win32';
const JAVA_PATH = IS_WIN
  ? 'C:\\Program Files\\Eclipse Adoptium\\jdk-17.0.19.10-hotspot\\bin\\java.exe'
  : 'java';
const BOT_PATH = path.join(__dirname, '..', 'bot');
const LAVALINK_DIR = path.join(BOT_PATH, 'lavalink');

function puertoDisponible(port, host) {
  return new Promise(r => {
    const s = require('net').createConnection({ host: host || 'localhost', port }, () => { s.end(); r(true); });
    s.on('error', () => r(false));
  });
}

async function testBotAPI() {
  try { const r = await botRequest('GET', '/status'); return !!r; } catch { return false; }
}

app.get('/api/bot/estado', authenticateToken, async (req, res) => {
  const lavalinkOK = lavalinkProcess && !lavalinkProcess.killed;
  const lavalinkPuerto = await puertoDisponible(2333);
  const botOK = (botProcess && !botProcess.killed) || await testBotAPI();
  const mysqlOK = await puertoDisponible(3306);
  res.json({ encendido: botOK, lavalink: lavalinkOK || lavalinkPuerto, mysql: mysqlOK });
});

async function levantarMySQL() {
  if (await puertoDisponible(3306, '127.0.0.1')) return;
  if (!IS_WIN) return;
  try {
    const mysqld = 'C:\\xampp\\mysql\\bin\\mysqld.exe';
    if (require('fs').existsSync(mysqld)) {
      spawn(mysqld, [], { detached: true, stdio: 'ignore' }).unref();
      for (let i = 0; i < 10; i++) {
        if (await puertoDisponible(3306, '127.0.0.1')) return;
        await new Promise(r => setTimeout(r, 1500));
      }
    }
  } catch {}
}

app.post('/api/bot/toggle', authenticateToken, requireAdmin, async (req, res) => {
  const vivo = (botProcess && !botProcess.killed) || await testBotAPI();
  if (vivo) {
    await botRequest('POST', '/shutdown').catch(() => {});
    if (botProcess && !botProcess.killed) { botProcess.kill(); botProcess = null; }
    if (lavalinkProcess && !lavalinkProcess.killed) { lavalinkProcess.kill(); lavalinkProcess = null; }
    await new Promise(r => setTimeout(r, 1000));
    res.json({ ok: true, encendido: false, message: 'Sistema apagado' });
  } else {
    try {
      await levantarMySQL();
      if (!(await puertoDisponible(2333, '127.0.0.1'))) {
        lavalinkProcess = spawn(JAVA_PATH, ['-jar', 'Lavalink.jar'], {
          cwd: LAVALINK_DIR, detached: false, stdio: 'ignore'
        });
        lavalinkProcess.on('exit', () => { lavalinkProcess = null; });
        for (let i = 0; i < 15; i++) {
          if (await puertoDisponible(2333, '127.0.0.1')) break;
          await new Promise(r => setTimeout(r, 2000));
        }
      }
      botProcess = spawn(IS_WIN ? 'C:\\nodejs\\node-v20.18.3-win-x64\\node.exe' : 'node', [path.join(BOT_PATH, 'bot.js')], {
        cwd: BOT_PATH, detached: false, stdio: 'ignore'
      });
      botProcess.on('exit', () => { botProcess = null; });
      await new Promise(r => setTimeout(r, 5000));
      res.json({ ok: true, encendido: true, message: 'Sistema encendido' });
    } catch (err) {
      res.json({ ok: false, message: err.message });
    }
  }
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
  console.log(`API disponible en http://localhost:${PORT}/api`);
});
