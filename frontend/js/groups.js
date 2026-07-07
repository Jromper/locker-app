async function cargarGrupos() {
  try {
    const grupos = await API.get('/grupos');
    const tbody = document.querySelector('#grupos-table tbody');
    tbody.innerHTML = '';

    for (const grupo of grupos) {
      const miembros = await API.get(`/participantes/grupo/${grupo.id}`);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${esc(grupo.nombre)}</strong></td>
        <td>${esc(grupo.descripcion || '-')}</td>
        <td>${miembros.length}</td>
        <td>
          <button class="btn secondary small" onclick="seleccionarGrupo(${grupo.id})">Seleccionar</button>
          <button class="btn danger small" onclick="eliminarGrupo(${grupo.id})">Eliminar</button>
        </td>
      `;
      tbody.appendChild(tr);
    }

    llenarSelectores(grupos);
  } catch (err) {
    console.error('Error cargando grupos:', err);
  }
}

function llenarSelectores(grupos) {
  const selectores = ['participante-grupo-filter', 'evento-grupo-filter', 'timer-grupo', 'historial-grupo-filter'];
  selectores.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const currentVal = sel.value;
    sel.innerHTML = '<option value="">Selecciona un grupo</option>';
    grupos.forEach(g => {
      sel.innerHTML += `<option value="${g.id}">${esc(g.nombre)}</option>`;
    });
    if (currentVal) sel.value = currentVal;
  });
}

function seleccionarGrupo(id) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelector('[data-tab="participantes"]').classList.add('active');
  document.getElementById('tab-participantes').classList.add('active');
  document.getElementById('participante-grupo-filter').value = id;
  document.getElementById('evento-grupo-filter').value = id;
  cargarParticipantes();
  cargarEventos();
}

async function eliminarGrupo(id) {
  if (!confirm('¿Eliminar este grupo y todos sus datos?')) return;
  try {
    await API.delete(`/grupos/${id}`);
    cargarGrupos();
  } catch (err) {
    console.error('Error eliminando grupo:', err);
  }
}

document.getElementById('grupo-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await API.post('/grupos', {
      nombre: document.getElementById('grupo-nombre').value,
      descripcion: document.getElementById('grupo-desc').value
    });
    document.getElementById('grupo-nombre').value = '';
    document.getElementById('grupo-desc').value = '';
    cargarGrupos();
  } catch (err) {
    console.error('Error creando grupo:', err);
  }
});
