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
  const content = document.getElementById(`tab-${tab.dataset.tab}`);
  if (!content) return;
  const hoverOn = () => { tab.classList.add('hovered'); content.classList.add('hovered'); };
  const hoverOff = () => { tab.classList.remove('hovered'); content.classList.remove('hovered'); };
  tab.addEventListener('mouseenter', hoverOn);
  tab.addEventListener('mouseleave', hoverOff);
  content.addEventListener('mouseenter', hoverOn);
  content.addEventListener('mouseleave', hoverOff);
});

document.addEventListener('DOMContentLoaded', () => {
  cargarGrupos();
  cargarParticipantes();
  cargarEventos();
  checkTimerStatus();
  timerCheckInterval = setInterval(checkTimerStatus, 2000);
});
