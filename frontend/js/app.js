function esc(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
  });
});

document.addEventListener('DOMContentLoaded', () => {
  cargarGrupos();
  cargarParticipantes();
  cargarEventos();
  checkTimerStatus();
  cargarHistorial();
  timerCheckInterval = setInterval(checkTimerStatus, 2000);
});
