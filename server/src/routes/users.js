import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import User, { ROLES } from '../models/User.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../services/audit.js';

const router = Router();
router.use(requireAuth);

router.get('/staff', requireRole('agent', 'admin'), async (req, res) => {
  res.json(await User.find({ role: { $in: ['agent', 'admin'] } }, 'name role'));
});

router.patch('/:id/role', requireRole('admin'), async (req, res) => {
  const { role } = z.object({ role: z.enum(ROLES) }).parse(req.body);
  if (req.params.id === req.user.id) return res.status(400).json({ error: 'You cannot change your own role' });
  const user = mongoose.isValidObjectId(req.params.id) && (await User.findById(req.params.id));
  if (!user) return res.status(404).json({ error: 'User not found' });
  const from = user.role;
  user.role = role;
  await user.save();
  await audit(req.user._id, 'user.role_changed', undefined, { user: user.id, from, to: role });
  res.json({ id: user.id, role });
});

export default router;
