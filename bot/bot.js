require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const { LavalinkManager } = require('lavalink-client');
const axios = require('axios');
const { EdgeTTS } = require('node-edge-tts');
const tts = new EdgeTTS({
  voice: 'es-ES-AlvaroNeural',
  lang: 'es-ES',
  outputFormat: 'audio-24khz-48kbitrate-mono-mp3'
});
const path = require('path');
const fs = require('fs');
const IS_WIN = process.platform === 'win32';
const FFMPEG = IS_WIN
  ? '"C:\\ffmpeg\\ffmpeg-master-latest-win64-gpl\\bin\\ffmpeg"'
  : 'ffmpeg';
const { execSync } = require('child_process');
const mysql = require('mysql2/promise');

let configFile = {};
try { configFile = require('./config.json'); } catch (e) {}

const CONFIG = {
  token: process.env.DISCORD_TOKEN || configFile.token || 'YOUR_BOT_TOKEN',
  clientId: configFile.clientId || '',
  apiUrl: process.env.API_URL || configFile.apiUrl || 'http://localhost:3000/api',
  apiKey: process.env.INTERNAL_KEY || configFile.internalKey || 'locker_internal_dev_2024',
  prefix: '!'
};

const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'locker_db',
  connectionLimit: 5
});

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ]
});

client.lavalink = new LavalinkManager({
  nodes: [{
    authorization: process.env.LAVALINK_PASS || 'locker_pass',
    host: process.env.LAVALINK_HOST || 'localhost',
    port: parseInt(process.env.LAVALINK_PORT) || 2333,
    id: 'main'
  }],
  sendToShard: (guildId, payload) => {
    const guild = client.guilds.cache.get(guildId);
    if (guild) guild.shard.send(payload);
  },
  autoSkip: true,
  client: {
    id: configFile.clientId || '',
    username: 'LockeR Bot'
  }
});

const timers = new Map();
const ocupado = new Set();

async function ttsToFile(texto, filePath) {
  await tts.ttsPromise(texto, filePath);
}

async function generarAudio(texto, pausa = false) {
  const base = path.join(__dirname, '..', 'backend', 'audio');
  const ts = Date.now() + '_' + Math.random().toString(36).slice(2, 6);

  if (!pausa) {
    const f = `evento_${ts}.mp3`;
    await ttsToFile(texto, path.join(base, f));
    return { url: `http://localhost:3000/audio/${f}`, filename: f };
  }

  const partes = texto.split('||');
  const outName = `evento_${ts}.mp3`;
  const outPath = path.join(base, outName);
  const silFile = path.join(base, `s_${ts}.mp3`);
  const tmpFiles = [];

  try {
    execSync(`${FFMPEG} -y -f lavfi -i anullsrc=r=44100:cl=mono -t 0.5 "${silFile}"`, { timeout: 5000 });

    let listContent = '';
    for (let i = 0; i < partes.length; i++) {
      const f = path.join(base, `p${i}_${ts}.mp3`);
      await ttsToFile(partes[i], f);
      tmpFiles.push(f);
      listContent += `file '${f}'\n`;
      if (i < partes.length - 1) listContent += `file '${silFile}'\n`;
    }

    const listPath = path.join(base, `l_${ts}.txt`);
    fs.writeFileSync(listPath, listContent);
    tmpFiles.push(listPath);
    execSync(`${FFMPEG} -y -f concat -safe 0 -i "${listPath}" -c copy "${outPath}"`, { timeout: 10000 });
    for (const a of [...tmpFiles, silFile]) try { fs.unlinkSync(a); } catch {}
    return { url: `http://localhost:3000/audio/${outName}`, filename: outName };
  } catch (e) {
    for (const a of [...tmpFiles, silFile]) try { fs.unlinkSync(a); } catch {}
    throw e;
  }
}

async function playAudio(guildId, voiceChannelId, textChannelId, texto, pausa = false) {
  if (!voiceChannelId || !guildId) return;

  try {
    const { url, filename } = await generarAudio(texto, pausa);
    await new Promise(r => setTimeout(r, 500));

    let player = client.lavalink.getPlayer(guildId);
    if (!player) {
      player = client.lavalink.createPlayer({
        guildId,
        voiceChannelId,
        textChannelId,
        selfDeaf: false,
        selfMute: false,
        volume: 80
      });
    }

    await player.connect();

    const result = await player.search({ query: url, source: 'http' }, client.user);
    if (!result || !result.tracks || result.tracks.length === 0) return;

    await player.queue.add(result.tracks[0]);
    if (!player.playing && !player.paused) await player.play();

    const cleanup = () => {
      setTimeout(() => { player.disconnect(); player.destroy(); limpiarAudio(filename); }, 2000);
    };
    const handler = (p) => { if (p.guildId === guildId) cleanup(); };
    client.lavalink.once('trackEnd', handler);
    client.lavalink.once('trackError', handler);
    client.lavalink.once('trackStuck', handler);
  } catch (e) {}
}

function limpiarAudio(filename) {
  try { fs.unlinkSync(path.join(__dirname, '..', 'backend', 'audio', filename)); } catch {}
}

async function getUserConfig(userId) {
  const [rows] = await db.query(
    'SELECT guild_id, voice_channel_id, text_channel_id, grupo_id FROM usuarios WHERE id = ?',
    [userId]
  );
  return rows.length > 0 ? rows[0] : null;
}

async function triggerEvent(userId) {
  if (ocupado.has(userId)) return;
  ocupado.add(userId);
  try {
    const config = await getUserConfig(userId);
    if (!config || !config.grupo_id) {
      console.log(`[${userId}] No hay config para este usuario`);
      return;
    }

    const res = await axios.post(`${CONFIG.apiUrl}/internal/eventos/trigger`,
      { userId, grupoId: config.grupo_id },
      { headers: { 'x-internal-key': CONFIG.apiKey, 'Content-Type': 'application/json' } }
    );
    const { evento, afectados, resultado } = res.data;

    const emojis = { positivo: '🎉', negativo: '💀', neutral: '⚡' };
    const colores = { positivo: 0x2ecc71, negativo: 0xe74c3c, neutral: 0xf1c40f };

    if (config.text_channel_id) {
      const channel = await client.channels.fetch(config.text_channel_id).catch(() => null);
      if (channel) {
        await channel.send({
          embeds: [new EmbedBuilder()
            .setColor(colores[evento.tipo] || 0xf1c40f)
            .setTitle(`${emojis[evento.tipo] || '⚡'} Evento Aleatorio: ${evento.nombre}`)
            .setDescription(evento.descripcion)
            .addFields(
              { name: 'Tipo', value: evento.tipo.charAt(0).toUpperCase() + evento.tipo.slice(1), inline: true },
              { name: 'Afectado', value: afectados.length > 0 ? afectados.join(', ') : 'Nadie', inline: true }
            )
            .setFooter({ text: resultado })
            .setTimestamp()]
        });
      }
    }

    const txt = afectados.length > 0 ? afectados.join(' y ') : 'nadie';
    playAudio(config.guild_id, config.voice_channel_id, config.text_channel_id,
      'Evento aleatorio||' + evento.nombre + '. ' + evento.descripcion + '||' + txt, true);

    console.log(`[${userId}] ${resultado}`);
  } catch (err) {
    if (err.response && err.response.status === 404) {
      const config = await getUserConfig(userId);
      if (config && config.text_channel_id) {
        const channel = await client.channels.fetch(config.text_channel_id).catch(() => null);
        if (channel) await channel.send('⚠️ No hay eventos activos para este grupo.');
      }
    } else {
      console.error(`[${userId}] Error:`, err.message);
    }
  } finally {
    ocupado.delete(userId);
  }
}

function startTimer(userId, intervaloMs) {
  userId = String(userId);
  if (timers.has(userId)) clearInterval(timers.get(userId));
  const id = setInterval(() => triggerEvent(userId), intervaloMs || 300000);
  timers.set(userId, id);
  return `Timer iniciado para usuario ${userId}`;
}

function stopTimer(userId) {
  userId = String(userId);
  if (timers.has(userId)) {
    clearInterval(timers.get(userId));
    timers.delete(userId);
    return `Timer detenido para usuario ${userId}`;
  }
  return `No hay timer activo para el usuario ${userId}`;
}

client.on('raw', (d) => client.lavalink.sendRawData(d));

const mensajesVistos = new Set();

client.on('messageCreate', (message) => {
  if (message.author.bot) return;
  if (!message.content.startsWith(CONFIG.prefix)) return;
  if (mensajesVistos.has(message.id)) return;
  mensajesVistos.add(message.id);
  setImmediate(async () => {
    const args = message.content.slice(CONFIG.prefix.length).trim().split(/\s+/);
    const cmd = args[0].toLowerCase();

    switch (cmd) {
      case 'start': message.reply(startTimer(args[1], parseInt(args[2]) * 1000 || 300000)); break;
      case 'stop': message.reply(stopTimer(args[1])); break;
      case 'evento':
        if (args[1]) await triggerEvent(args[1]);
        else message.reply('Uso: !evento <userId>');
        break;
      case 'testvoz':
        const vc = message.member?.voice?.channelId;
        if (!vc) { message.reply('❌ Debes estar en un canal de voz'); break; }
        await playAudio(message.guildId, vc, message.channelId,
          'Esto es una prueba||del bot LockeR con Lavalink', true);
        message.reply('✅ Probando audio...');
        break;
      case 'config':
        message.reply({
          embeds: [new EmbedBuilder()
            .setColor(0xcc2936)
            .setTitle('Configuración')
            .addFields(
              { name: 'Timers activos', value: String(timers.size), inline: true },
              { name: 'Prefix', value: CONFIG.prefix, inline: true }
            )]
        });
        break;
      case 'ayuda':
        message.reply({
          embeds: [new EmbedBuilder()
            .setColor(0xc9a84c)
            .setTitle('Comandos LockeR Bot')
            .setDescription('!start <userId> [segundos] - Inicia timer\n!stop <userId> - Detiene timer\n!evento <userId> - Dispara evento\n!testvoz - Prueba audio\n!config - Configuración\n!ayuda - Comandos')]
        });
        break;
    }
  });
});

client.once('ready', () => {
  console.log('Bot conectado como ' + client.user.tag);
  iniciarAPI();
  client.lavalink.init({ ...client.user }).catch(e => {
    console.log('Lavalink no disponible, se reintentará en 10s');
    setTimeout(() => client.lavalink.init({ ...client.user }).catch(() => {}), 10000);
  });
  console.log('Bot listo - API en puerto 3001');
});

function iniciarAPI() {
  const http = require('http');
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') { res.end(); return; }

    let body = '';
    req.on('data', c => body += c);
    req.on('end', async () => {
      try {
        const json = body ? JSON.parse(body) : {};
        const u = req.url.split('?')[0];
        const m = req.method;

        if (m === 'GET' && u === '/status') {
          const userId = req.url.split('?')[1] ? new URLSearchParams(req.url.split('?')[1]).get('userId') : null;
          const userTimer = userId ? timers.has(userId) : null;
          res.end(JSON.stringify({
            ok: true, timers: timers.size, bot: client.user?.tag || '',
            userTimer: userTimer
          }));
        } else if (m === 'POST' && u === '/start') {
          const msg = startTimer(json.userId, json.intervaloMs);
          res.end(JSON.stringify({ ok: true, message: msg }));
        } else if (m === 'POST' && u === '/stop') {
          const msg = stopTimer(json.userId);
          res.end(JSON.stringify({ ok: true, message: msg }));
        } else if (m === 'POST' && u === '/evento') {
          if (json.userId) {
            triggerEvent(json.userId);
            res.end(JSON.stringify({ ok: true }));
          } else {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: 'userId requerido' }));
          }
        } else if (m === 'POST' && u === '/shutdown') {
          res.end(JSON.stringify({ ok: true }));
          setTimeout(() => { process.exit(0); }, 200);
        } else {
          res.statusCode = 404;
          res.end(JSON.stringify({ ok: false, error: 'not found' }));
        }
      } catch (e) {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
  });
  server.listen(3001, () => console.log('API bot escuchando en puerto 3001'));
}

client.login(CONFIG.token);
