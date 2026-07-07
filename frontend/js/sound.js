let soundCtx = null;
let soundEnabled = true;

function getAudioCtx() {
  if (!soundCtx) soundCtx = new (window.AudioContext || window.webkitAudioContext)();
  return soundCtx;
}

function playPokemonBlip() {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioCtx();
    const now = ctx.currentTime;

    const g = ctx.createGain();
    g.connect(ctx.destination);
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(880, now);
    o.frequency.setValueAtTime(1175, now + 0.05);
    o.connect(g);
    o.start(now);
    o.stop(now + 0.15);
  } catch {}
}

document.addEventListener('mouseover', e => {
  const el = e.target.closest('.btn, .tab, .feature-card, .how-it-works, .historial-item, .auth-form, .config-form, .top-header nav a, .top-header nav button, #dark-toggle, .ultimo-evento, .toggle-switch');
  if (el) playPokemonBlip();
});
