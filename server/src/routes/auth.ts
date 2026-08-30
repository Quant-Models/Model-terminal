import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db.js';
import { env } from '../config.js';

const router = Router();

router.post('/signup', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password) {
      res.status(400).json({ ok: false, error: 'Email and password required', status: 400 });
      return;
    }

    const existing = await db.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [email] });
    if (existing.rows.length > 0) {
      res.status(400).json({ ok: false, error: 'Email already registered', status: 400 });
      return;
    }

    const id = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);
    const createdAt = new Date().toISOString();

    await db.execute({
      sql: 'INSERT INTO users (id, email, password_hash, name, created_at) VALUES (?, ?, ?, ?, ?)',
      args: [id, email, passwordHash, name || '', createdAt],
    });

    const token = jwt.sign({ id, email, name: name || '' }, env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ ok: true, data: { user: { id, email, name: name || '' }, token } });
  } catch (err) {
    console.error('[Auth] Signup error:', err);
    res.status(500).json({ ok: false, error: 'Signup failed', status: 500 });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ ok: false, error: 'Email and password required', status: 400 });
      return;
    }

    const result = await db.execute({
      sql: 'SELECT id, email, password_hash, name FROM users WHERE email = ?',
      args: [email],
    });

    if (result.rows.length === 0) {
      res.status(401).json({ ok: false, error: 'Invalid credentials', status: 401 });
      return;
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash as string);
    if (!valid) {
      res.status(401).json({ ok: false, error: 'Invalid credentials', status: 401 });
      return;
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name },
      env.JWT_SECRET,
      { expiresIn: '7d' },
    );
    res.json({ ok: true, data: { user: { id: user.id, email: user.email, name: user.name }, token } });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({ ok: false, error: 'Login failed', status: 500 });
  }
});

router.post('/logout', (_req, res) => {
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  if (!req.user) {
    res.status(401).json({ ok: false, error: 'Not authenticated', status: 401 });
    return;
  }
  res.json({ ok: true, data: { user: req.user } });
});

export default router;
