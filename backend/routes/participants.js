const express = require('express');
const router = express.Router();
const pool = require('../config/database');

router.get('/grupo/:grupo_id', async (req, res) => {
  try {
    const [grupo] = await pool.query('SELECT id FROM grupos WHERE id = ? AND user_id = ?', [req.params.grupo_id, req.user.id]);
    if (grupo.length === 0) return res.status(404).json({ error: 'Grupo no encontrado' });
    const [rows] = await pool.query('SELECT * FROM participantes WHERE grupo_id = ? ORDER BY nombre ASC', [req.params.grupo_id]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { grupo_id, nombre } = req.body;
    const [grupo] = await pool.query('SELECT id FROM grupos WHERE id = ? AND user_id = ?', [grupo_id, req.user.id]);
    if (grupo.length === 0) return res.status(404).json({ error: 'Grupo no encontrado' });
    const [result] = await pool.query('INSERT INTO participantes (grupo_id, nombre) VALUES (?, ?)', [grupo_id, nombre]);
    const [rows] = await pool.query('SELECT * FROM participantes WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { nombre, esta_vivo, pokemon_equipo } = req.body;
    const [part] = await pool.query('SELECT p.id FROM participantes p JOIN grupos g ON p.grupo_id = g.id WHERE p.id = ? AND g.user_id = ?', [req.params.id, req.user.id]);
    if (part.length === 0) return res.status(404).json({ error: 'Participante no encontrado' });
    const updates = [];
    const values = [];
    if (nombre !== undefined) { updates.push('nombre = ?'); values.push(nombre); }
    if (esta_vivo !== undefined) { updates.push('esta_vivo = ?'); values.push(esta_vivo); }
    if (pokemon_equipo !== undefined) { updates.push('pokemon_equipo = ?'); values.push(pokemon_equipo); }
    if (updates.length === 0) return res.status(400).json({ error: 'Sin campos a actualizar' });
    values.push(req.params.id);
    await pool.query(`UPDATE participantes SET ${updates.join(', ')} WHERE id = ?`, values);
    const [rows] = await pool.query('SELECT * FROM participantes WHERE id = ?', [req.params.id]);
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const [part] = await pool.query('SELECT p.id FROM participantes p JOIN grupos g ON p.grupo_id = g.id WHERE p.id = ? AND g.user_id = ?', [req.params.id, req.user.id]);
    if (part.length === 0) return res.status(404).json({ error: 'Participante no encontrado' });
    await pool.query('DELETE FROM participantes WHERE id = ?', [req.params.id]);
    res.json({ message: 'Participante eliminado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
