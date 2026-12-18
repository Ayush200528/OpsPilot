import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import User, { ROLES, STAFF } from '../models/User.js';
import Ticket from '../models/Ticket.js';
import AuditLog from '../models/AuditLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../services/audit.js';

const router = Router();
router.use(requireAuth);

// The people a ticket can be assigned to: IT support members.
router.get('/assignable', requireRole('it_manager'), async (req, res) => {
  res.json(await User.find({ role: 'agent' }, 'name').sort({ name: 1 }));
});

router.get('/directory', async (req, res) => {
  res.json(
    await User.find({}, 'name email department designation manager').sort({ name: 1 }).populate('manager', 'name')
  );
});

// True if making `managerId` the manager of `userId` would create a reporting loop.
async function loops(userId, managerId) {
  const seen = new Set();
  for (let id = managerId; id && !seen.has(String(id)); ) {
    if (String(id) === userId) return true;
    seen.add(String(id));
    id = (await User.findById(id, 'manager'))?.manager;
  }
  return false;
}

router.patch('/:id/profile', requireRole('admin'), async (req, res) => {
  const data = z
    .object({
      department: z.string().trim().max(60),
      designation: z.string().trim().max(60),
      manager: z.string().refine(mongoose.isValidObjectId, 'Invalid id').nullable(),
    })
    .partial()
    .strict()
    .parse(req.body);
  const user = mongoose.isValidObjectId(req.params.id) && (await User.findById(req.params.id));
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (data.manager) {
    if (!(await User.exists({ _id: data.manager }))) return res.status(400).json({ error: 'Manager not found' });
    if (await loops(user.id, data.manager)) {
      return res.status(400).json({ error: 'That would make someone their own manager' });
    }
  }
  user.set(data);
  await user.save();
  await audit(req.user._id, 'user.profile_updated', undefined, { user: user.id, ...data });
  res.json({ ok: true });
});

router.get('/', requireRole('admin'), async (req, res) => {
  res.json(await User.find({}, 'name email role').sort({ name: 1 }));
});

router.get('/role-changes', requireRole('admin'), async (req, res) => {
  const entries = await AuditLog.find({ action: 'user.role_changed' })
    .sort({ createdAt: -1 })
    .limit(20)
    .populate('actor', 'name')
    .lean();
  const users = await User.find({ _id: { $in: entries.map((e) => e.changes.user) } }, 'name').lean();
  const names = new Map(users.map((u) => [String(u._id), u.name]));
  res.json(entries.map((e) => ({ ...e, target: names.get(e.changes.user) || 'a removed user' })));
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

  // Someone who stops being an IT support member hands their unfinished tickets back to the queue.
  if (from === 'agent' && role !== 'agent') {
    const theirs = await Ticket.find({ assignee: user._id, status: { $in: ['open', 'in_progress'] } }, '_id');
    for (const { _id } of theirs) {
      await Ticket.updateOne({ _id }, { assignee: null });
      await audit(req.user._id, 'ticket.updated', _id, { assignee: { from: user.id, to: null } });
    }
  }
  res.json({ id: user.id, role });
});

export default router;
