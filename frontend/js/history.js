async function cargarHistorial() {
  try {
    const grupoId = document.getElementById('historial-grupo-filter').value;
    const div = document.getElementById('historial-lista');
    div.innerHTML = '';

    if (!grupoId) {
      div.innerHTML = '<p class="empty-state">Selecciona un grupo para ver el historial</p>';
      return;
    }

    const historial = await API.get(`/eventos/historial/${grupoId}`);
    if (historial.length === 0) {
      div.innerHTML = '<p class="empty-state">No hay eventos registrados aún</p>';
      return;
    }

    historial.forEach(h => {
      const item = document.createElement('div');
      item.className = 'historial-item';
      const tipoClass = `tipo-${h.evento_tipo}`;
      const fecha = new Date(h.created_at).toLocaleString();
      item.innerHTML = `
        <div class="fecha">${esc(fecha)}</div>
        <div class="nombre">${esc(h.evento_nombre)}</div>
        <div class="desc">${esc(h.evento_descripcion)}</div>
        <div>
          <span class="evento-tipo ${tipoClass}">${h.evento_tipo}</span>
          ${h.participantes_afectados ? `<span style="margin-left:10px;color:#888;">Afectados: ${esc(JSON.parse(h.participantes_afectados).join(', ') || 'Nadie')}</span>` : ''}
        </div>
      `;
      div.appendChild(item);
    });
  } catch (err) {
    console.error('Error cargando historial:', err);
  }
}

document.getElementById('historial-grupo-filter').addEventListener('change', cargarHistorial);

document.getElementById('historial-vaciar').addEventListener('click', async () => {
  const grupoId = document.getElementById('historial-grupo-filter').value;
  if (!grupoId) { alert('Selecciona un grupo'); return; }
  if (!confirm('¿Vaciar todo el historial de este grupo?')) return;
  try {
    await API.delete(`/eventos/historial/${grupoId}`);
    cargarHistorial();
  } catch (err) {
    console.error('Error vaciando historial:', err);
    alert('Error al vaciar el historial');
  }
});
