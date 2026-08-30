import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const result = await db.execute({
      sql: 'SELECT * FROM workspaces WHERE user_id = ? ORDER BY updated_at DESC',
      args: [req.user!.id],
    });
    const workspaces = result.rows.map((row) => ({
      ...row,
      parameters: JSON.parse(row.parameters as string),
      scenarios: JSON.parse(row.scenarios as string),
      presets: JSON.parse(row.presets as string),
      favorites: JSON.parse(row.favorites as string),
      is_public: Boolean(row.is_public),
    }));
    res.json({ ok: true, data: workspaces });
  } catch (err) {
    console.error('[Workspaces] List error:', err);
    res.status(500).json({ ok: false, error: 'Failed to list workspaces', status: 500 });
  }
});

router.post('/', async (req, res) => {
  try {
    const body = req.body;
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO workspaces (id, user_id, name, model_id, parameters, scenarios, presets, favorites, is_public, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        req.user!.id,
        body.name || 'Untitled',
        body.model_id || body.modelId || 'bs',
        JSON.stringify(body.parameters || {}),
        JSON.stringify(body.scenarios || {}),
        JSON.stringify(body.presets || {}),
        JSON.stringify(body.favorites || []),
        body.is_public ? 1 : 0,
        now,
        now,
      ],
    });

    const result = await db.execute({ sql: 'SELECT * FROM workspaces WHERE id = ?', args: [id] });
    const ws = result.rows[0];
    res.status(201).json({
      ok: true,
      data: {
        ...ws,
        parameters: JSON.parse(ws.parameters as string),
        scenarios: JSON.parse(ws.scenarios as string),
        presets: JSON.parse(ws.presets as string),
        favorites: JSON.parse(ws.favorites as string),
        is_public: Boolean(ws.is_public),
      },
    });
  } catch (err) {
    console.error('[Workspaces] Create error:', err);
    res.status(500).json({ ok: false, error: 'Failed to create workspace', status: 500 });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const result = await db.execute({
      sql: 'SELECT * FROM workspaces WHERE id = ? AND user_id = ?',
      args: [req.params.id, req.user!.id],
    });

    if (result.rows.length === 0) {
      res.status(404).json({ ok: false, error: 'Workspace not found', status: 404 });
      return;
    }

    const ws = result.rows[0];
    res.json({
      ok: true,
      data: {
        ...ws,
        parameters: JSON.parse(ws.parameters as string),
        scenarios: JSON.parse(ws.scenarios as string),
        presets: JSON.parse(ws.presets as string),
        favorites: JSON.parse(ws.favorites as string),
        is_public: Boolean(ws.is_public),
      },
    });
  } catch (err) {
    console.error('[Workspaces] Get error:', err);
    res.status(500).json({ ok: false, error: 'Failed to get workspace', status: 500 });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const body = req.body;
    const now = new Date().toISOString();

    // Build dynamic SET clause
    const updates: string[] = ['updated_at = ?'];
    const args: (string | number)[] = [now];

    if (body.name !== undefined) { updates.push('name = ?'); args.push(body.name); }
    if (body.model_id !== undefined || body.modelId !== undefined) {
      updates.push('model_id = ?');
      args.push(body.model_id || body.modelId);
    }
    if (body.parameters !== undefined) { updates.push('parameters = ?'); args.push(JSON.stringify(body.parameters)); }
    if (body.scenarios !== undefined) { updates.push('scenarios = ?'); args.push(JSON.stringify(body.scenarios)); }
    if (body.presets !== undefined) { updates.push('presets = ?'); args.push(JSON.stringify(body.presets)); }
    if (body.favorites !== undefined) { updates.push('favorites = ?'); args.push(JSON.stringify(body.favorites)); }
    if (body.is_public !== undefined) { updates.push('is_public = ?'); args.push(body.is_public ? 1 : 0); }

    args.push(req.params.id, req.user!.id);

    await db.execute({
      sql: `UPDATE workspaces SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
      args,
    });

    const result = await db.execute({
      sql: 'SELECT * FROM workspaces WHERE id = ? AND user_id = ?',
      args: [req.params.id, req.user!.id],
    });

    if (result.rows.length === 0) {
      res.status(404).json({ ok: false, error: 'Workspace not found', status: 404 });
      return;
    }

    const ws = result.rows[0];
    res.json({
      ok: true,
      data: {
        ...ws,
        parameters: JSON.parse(ws.parameters as string),
        scenarios: JSON.parse(ws.scenarios as string),
        presets: JSON.parse(ws.presets as string),
        favorites: JSON.parse(ws.favorites as string),
        is_public: Boolean(ws.is_public),
      },
    });
  } catch (err) {
    console.error('[Workspaces] Update error:', err);
    res.status(500).json({ ok: false, error: 'Failed to update workspace', status: 500 });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await db.execute({
      sql: 'DELETE FROM workspaces WHERE id = ? AND user_id = ?',
      args: [req.params.id, req.user!.id],
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('[Workspaces] Delete error:', err);
    res.status(500).json({ ok: false, error: 'Failed to delete workspace', status: 500 });
  }
});

export default router;
