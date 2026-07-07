async function cargarParticipantes() {
  try {
    const grupoId = document.getElementById('participante-grupo-filter').value;
    const tbody = document.querySelector('#participantes-table tbody');
    tbody.innerHTML = '';

    if (!grupoId) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Selecciona un grupo primero</td></tr>';
      return;
    }

    document.getElementById('participante-grupo-id').value = grupoId;

    const participantes = await API.get(`/participantes/grupo/${grupoId}`);
    if (participantes.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No hay participantes en este grupo</td></tr>';
      return;
    }

    const totalPeso = participantes.reduce((sum, p) => sum + 1 / (1 + p.veces_seleccionado), 0);

    for (const p of participantes) {
      const tr = document.createElement('tr');
      const estado = p.esta_vivo ? '<span class="estado-vivo">Vivo</span>' : '<span class="estado-muerto">Muerto</span>';
      const peso = 1 / (1 + p.veces_seleccionado);
      const prob = ((peso / totalPeso) * 100).toFixed(1);
      tr.innerHTML = `
        <td><strong>${esc(p.nombre)}</strong></td>
        <td>${estado}</td>
        <td>${p.veces_seleccionado}</td>
        <td><span class="prob-bar" style="background:${p.esta_vivo ? '#c9a84c' : '#ddd'}">${p.esta_vivo ? prob + '%' : '-'}</span></td>
        <td>${esc(p.pokemon_equipo || '-')}</td>
        <td>
          <button class="btn secondary small" onclick="toggleEstado(${p.id}, ${p.esta_vivo})">
            ${p.esta_vivo ? 'Marcar Muerto' : 'Revivir'}
          </button>
          <button class="btn danger small" onclick="eliminarParticipante(${p.id})">Eliminar</button>
        </td>
      `;
      tbody.appendChild(tr);
    }
  } catch (err) {
    console.error('Error cargando participantes:', err);
  }
}

async function toggleEstado(id, actual) {
  try {
    await API.put(`/participantes/${id}`, { esta_vivo: !actual });
    cargarParticipantes();
  } catch (err) {
    console.error('Error cambiando estado:', err);
  }
}

async function eliminarParticipante(id) {
  if (!confirm('¿Eliminar este participante?')) return;
  try {
    await API.delete(`/participantes/${id}`);
    cargarParticipantes();
  } catch (err) {
    console.error('Error eliminando participante:', err);
  }
}

document.getElementById('participante-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const grupoId = document.getElementById('participante-grupo-id').value;
  if (!grupoId) { alert('Selecciona un grupo primero'); return; }
  try {
    await API.post('/participantes', {
      grupo_id: parseInt(grupoId),
      nombre: document.getElementById('participante-nombre').value
    });
    document.getElementById('participante-nombre').value = '';
    cargarParticipantes();
  } catch (err) {
    console.error('Error creando participante:', err);
  }
});

document.getElementById('participante-grupo-filter').addEventListener('change', cargarParticipantes);
