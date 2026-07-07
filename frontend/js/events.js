async function cargarEventos() {
  try {
    const grupoId = document.getElementById('evento-grupo-filter').value;
    const tbody = document.querySelector('#eventos-table tbody');
    tbody.innerHTML = '';

    if (!grupoId) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Selecciona un grupo primero</td></tr>';
      return;
    }

    document.getElementById('evento-grupo-id').value = grupoId;

    const eventos = await API.get(`/eventos/grupo/${grupoId}`);
    if (eventos.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No hay eventos en este grupo</td></tr>';
      return;
    }

    for (const ev of eventos) {
      const tr = document.createElement('tr');
      const tipoClass = `tipo-${ev.tipo}`;
      const tipoLabel = ev.tipo.charAt(0).toUpperCase() + ev.tipo.slice(1);
      tr.innerHTML = `
        <td><strong>${esc(ev.nombre)}</strong></td>
        <td>${esc(ev.descripcion)}</td>
        <td class="${tipoClass}">${tipoLabel}</td>
        <td>${ev.probabilidad}</td>
        <td>${ev.activo ? '✓' : '✗'}</td>
        <td>
          <button class="btn secondary small" onclick="toggleEvento(${ev.id}, ${ev.activo})">
            ${ev.activo ? 'Desactivar' : 'Activar'}
          </button>
          <button class="btn danger small" onclick="eliminarEvento(${ev.id})">Eliminar</button>
        </td>
      `;
      tbody.appendChild(tr);
    }
  } catch (err) {
    console.error('Error cargando eventos:', err);
  }
}

async function toggleEvento(id, activo) {
  try {
    const eventos = await API.get(`/eventos/grupo/${document.getElementById('evento-grupo-filter').value}`);
    const ev = eventos.find(e => e.id === id);
    if (ev) {
      await API.put(`/eventos/${id}`, {
        nombre: ev.nombre,
        descripcion: ev.descripcion,
        tipo: ev.tipo,
        probabilidad: ev.probabilidad,
        activo: !activo
      });
      cargarEventos();
    }
  } catch (err) {
    console.error('Error cambiando estado del evento:', err);
  }
}

async function eliminarEvento(id) {
  if (!confirm('¿Eliminar este evento?')) return;
  try {
    await API.delete(`/eventos/${id}`);
    cargarEventos();
  } catch (err) {
    console.error('Error eliminando evento:', err);
  }
}

document.getElementById('evento-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const grupoId = document.getElementById('evento-grupo-id').value;
  if (!grupoId) { alert('Selecciona un grupo primero'); return; }
  try {
    await API.post('/eventos', {
      grupo_id: parseInt(grupoId),
      nombre: document.getElementById('evento-nombre').value,
      descripcion: document.getElementById('evento-desc').value,
      tipo: document.getElementById('evento-tipo').value,
      probabilidad: parseFloat(document.getElementById('evento-prob').value)
    });
    document.getElementById('evento-nombre').value = '';
    document.getElementById('evento-desc').value = '';
    cargarEventos();
  } catch (err) {
    console.error('Error creando evento:', err);
  }
});

document.getElementById('evento-grupo-filter').addEventListener('change', cargarEventos);
