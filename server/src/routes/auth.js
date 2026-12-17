import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import User from '../models/User.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 100 }));

const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
});

const session = (user) => ({
  token: jwt.sign({ sub: user.id }, config.jwtSecret, { expiresIn: '8h' }),
  user: { id: user.id, name: user.name, email: user.email, role: user.role },
});

// Public sign-up always creates a requester; admins promote people later.
router.post('/register', async (req, res) => {
  const data = credentials.extend({ name: z.string().trim().min(2) }).parse(req.body);
  const passwordHash = await bcrypt.hash(data.password, 10);
  const user = await User.create({ name: data.name, email: data.email, passwordHash });
  res.status(201).json(session(user));
});

router.post('/login', async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  res.json(session(user));
});

router.get('/me', requireAuth, (req, res) => res.json(session(req.user).user));

export default router;
