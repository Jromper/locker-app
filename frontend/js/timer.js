let timerCheckInterval = null;

API.init().then(u => {
  if (u && u.role !== 'admin') {
    document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
  }
}).catch(() => {});

async function checkTimerStatus() {
  try {
    const status = await API.get('/timer/status');
    const statusDiv = document.getElementById('timer-status');
    if (status.activo) {
      statusDiv.textContent = 'Temporizador: Activo';
      statusDiv.className = 'timer-status activo';
    } else {
      statusDiv.textContent = 'Temporizador: Detenido';
      statusDiv.className = 'timer-status detenido';
    }
    const botDiv = document.getElementById('bot-status');
    if (status.bot) {
      botDiv.textContent = 'Bot: ' + status.bot;
      botDiv.style.color = '#2ecc71';
    } else {
      botDiv.textContent = 'Bot: Desconectado';
      botDiv.style.color = '#e74c3c';
    }
  } catch (err) {
    console.error('Error checking status:', err);
  }
}

document.getElementById('timer-start').addEventListener('click', async () => {
  try {
    const res = await API.post('/timer/start', {});
    checkTimerStatus();
    showMensaje(res.message || 'Timer iniciado');
    if (!timerCheckInterval) {
      timerCheckInterval = setInterval(checkTimerStatus, 3000);
    }
  } catch (err) {
    console.error('Error iniciando timer:', err);
  }
});

document.getElementById('timer-stop').addEventListener('click', async () => {
  try {
    const res = await API.post('/timer/stop', {});
    checkTimerStatus();
    showMensaje(res.message || 'Timer detenido');
  } catch (err) {
    console.error('Error deteniendo timer:', err);
  }
});

document.getElementById('timer-trigger-now').addEventListener('click', async () => {
  try {
    const res = await API.post('/timer/evento', {});
    if (res.ok) {
      document.getElementById('ultimo-evento').innerHTML = '<p style="color:#2ecc71;">Evento disparado desde Discord</p>';
      setTimeout(checkTimerStatus, 2000);
    } else {
      document.getElementById('ultimo-evento').innerHTML = '<p style="color:#e74c3c;">' + (res.message || 'Error') + '</p>';
    }
  } catch (err) {
    console.error('Error disparando evento:', err);
    document.getElementById('ultimo-evento').innerHTML = '<p style="color:#e74c3c;">Error al disparar evento</p>';
  }
});

const botToggle = document.getElementById('bot-toggle');

async function actualizarEstadoBot() {
  try {
    const r = await API.get('/bot/estado');
    botToggle.checked = r.encendido;
  } catch {}
}
actualizarEstadoBot();

botToggle.addEventListener('change', async () => {
  botToggle.disabled = true;
  try {
    const r = await API.post('/bot/toggle', {});
    botToggle.checked = r.encendido;
    showMensaje(r.message || (r.encendido ? 'Bot encendido' : 'Bot apagado'));
    if (r.encendido) {
      setTimeout(checkTimerStatus, 5000);
    } else {
      document.getElementById('timer-status').textContent = 'Temporizador: Detenido';
      document.getElementById('timer-status').className = 'timer-status detenido';
      document.getElementById('bot-status').textContent = 'Bot: Desconectado';
      document.getElementById('bot-status').style.color = '#e74c3c';
    }
  } catch (err) {
    botToggle.checked = !botToggle.checked;
    console.error('Error toggling bot:', err);
  }
  botToggle.disabled = false;
});

checkTimerStatus();

function showMensaje(texto) {
  const el = document.getElementById('ultimo-evento');
  el.innerHTML = '<p style="color:#c9a84c;">' + texto + '</p>';
  setTimeout(() => { if (el.innerHTML.includes(texto)) el.innerHTML = ''; }, 5000);
}
