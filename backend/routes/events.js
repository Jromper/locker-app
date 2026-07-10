const express = require('express');
const router = express.Router();
const pool = require('../config/database');

router.get('/grupo/:grupo_id', async (req, res) => {
  try {
    const [grupo] = await pool.query('SELECT id FROM grupos WHERE id = ? AND user_id = ?', [req.params.grupo_id, req.user.id]);
    if (grupo.length === 0) return res.status(404).json({ error: 'Grupo no encontrado' });
    const [rows] = await pool.query('SELECT * FROM eventos WHERE grupo_id = ? ORDER BY created_at DESC', [req.params.grupo_id]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { grupo_id, nombre, descripcion, tipo, probabilidad } = req.body;
    const [grupo] = await pool.query('SELECT id FROM grupos WHERE id = ? AND user_id = ?', [grupo_id, req.user.id]);
    if (grupo.length === 0) return res.status(404).json({ error: 'Grupo no encontrado' });
    const [result] = await pool.query(
      'INSERT INTO eventos (grupo_id, nombre, descripcion, tipo, probabilidad) VALUES (?, ?, ?, ?, ?)',
      [grupo_id, nombre, descripcion, tipo || 'neutral', probabilidad || 1.00]
    );
    const [rows] = await pool.query('SELECT * FROM eventos WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { nombre, descripcion, tipo, probabilidad, activo } = req.body;
    const [ev] = await pool.query('SELECT e.id FROM eventos e JOIN grupos g ON e.grupo_id = g.id WHERE e.id = ? AND g.user_id = ?', [req.params.id, req.user.id]);
    if (ev.length === 0) return res.status(404).json({ error: 'Evento no encontrado' });
    await pool.query(
      'UPDATE eventos SET nombre = ?, descripcion = ?, tipo = ?, probabilidad = ?, activo = ? WHERE id = ?',
      [nombre, descripcion, tipo, probabilidad, activo, req.params.id]
    );
    const [rows] = await pool.query('SELECT * FROM eventos WHERE id = ?', [req.params.id]);
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const [ev] = await pool.query('SELECT e.id FROM eventos e JOIN grupos g ON e.grupo_id = g.id WHERE e.id = ? AND g.user_id = ?', [req.params.id, req.user.id]);
    if (ev.length === 0) return res.status(404).json({ error: 'Evento no encontrado' });
    await pool.query('DELETE FROM eventos WHERE id = ?', [req.params.id]);
    res.json({ message: 'Evento eliminado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function weightedRandom(participantes) {
  const pesos = participantes.map(p => 1 / (1 + p.veces_seleccionado));
  const totalPeso = pesos.reduce((a, b) => a + b, 0);
  let random = Math.random() * totalPeso;

  for (let i = 0; i < participantes.length; i++) {
    random -= pesos[i];
    if (random <= 0) return participantes[i];
  }
  return participantes[participantes.length - 1];
}

router.post('/:grupo_id/trigger', async (req, res) => {
  try {
    const [grupo] = await pool.query('SELECT id FROM grupos WHERE id = ? AND user_id = ?', [req.params.grupo_id, req.user.id]);
    if (grupo.length === 0) return res.status(404).json({ error: 'Grupo no encontrado' });
    const [eventos] = await pool.query(
      'SELECT * FROM eventos WHERE grupo_id = ? AND activo = TRUE ORDER BY RAND()',
      [req.params.grupo_id]
    );

    if (eventos.length === 0) {
      return res.status(404).json({ error: 'No hay eventos activos para este grupo' });
    }

    const evento = eventos[0];
    const [participantes] = await pool.query(
      'SELECT * FROM participantes WHERE grupo_id = ? AND esta_vivo = TRUE',
      [req.params.grupo_id]
    );

    let afectados = [];
    let resultado = '';

    if (participantes.length > 0) {
      const seleccionado = weightedRandom(participantes);

      await pool.query(
        'UPDATE participantes SET veces_seleccionado = veces_seleccionado + 1 WHERE id = ?',
        [seleccionado.id]
      );

      const [actualizados] = await pool.query(
        'SELECT veces_seleccionado FROM participantes WHERE grupo_id = ? AND esta_vivo = TRUE',
        [req.params.grupo_id]
      );

      if (actualizados.every(p => p.veces_seleccionado > 0)) {
        await pool.query(
          'UPDATE participantes SET veces_seleccionado = 0 WHERE grupo_id = ? AND esta_vivo = TRUE',
          [req.params.grupo_id]
        );
      }

      afectados.push(seleccionado.nombre);
      resultado = `Evento "${evento.nombre}" activado. Afectado: ${seleccionado.nombre}`;
    } else {
      resultado = `Evento "${evento.nombre}" activado. No hay participantes vivos.`;
    }

    await pool.query(
      'INSERT INTO historial_eventos (grupo_id, evento_id, evento_nombre, evento_descripcion, evento_tipo, participantes_afectados, resultado) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.params.grupo_id, evento.id, evento.nombre, evento.descripcion, evento.tipo, JSON.stringify(afectados), resultado]
    );

    await pool.query(
      'DELETE FROM historial_eventos WHERE grupo_id = ? AND id NOT IN (SELECT id FROM (SELECT id FROM historial_eventos WHERE grupo_id = ? ORDER BY created_at DESC LIMIT 5) AS t)',
      [req.params.grupo_id, req.params.grupo_id]
    );

    res.json({
      evento: {
        id: evento.id,
        nombre: evento.nombre,
        descripcion: evento.descripcion,
        tipo: evento.tipo
      },
      afectados,
      resultado
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/historial/:grupo_id', async (req, res) => {
  try {
    const [grupo] = await pool.query('SELECT id FROM grupos WHERE id = ? AND user_id = ?', [req.params.grupo_id, req.user.id]);
    if (grupo.length === 0) return res.status(404).json({ error: 'Grupo no encontrado' });
    const [rows] = await pool.query(
      'SELECT * FROM historial_eventos WHERE grupo_id = ? ORDER BY created_at DESC LIMIT 5',
      [req.params.grupo_id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/historial/:grupo_id', async (req, res) => {
  try {
    const [grupo] = await pool.query('SELECT id FROM grupos WHERE id = ? AND user_id = ?', [req.params.grupo_id, req.user.id]);
    if (grupo.length === 0) return res.status(404).json({ error: 'Grupo no encontrado' });
    await pool.query('DELETE FROM historial_eventos WHERE grupo_id = ?', [req.params.grupo_id]);
    res.json({ message: 'Historial vaciado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
