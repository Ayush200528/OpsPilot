import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import Action from '../models/Action.js';
import Ticket from '../models/Ticket.js';
import User, { STAFF } from '../models/User.js';
import { config } from '../config.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../services/audit.js';
import { proposeActions } from '../services/agent.js';

// Mounted at /api/tickets/:id/actions, for staff only.
const router = Router({ mergeParams: true });
router.use(requireAuth, requireRole(...STAFF));

router.use(async (req, res, next) => {
  req.ticket = mongoose.isValidObjectId(req.params.id) && (await Ticket.findById(req.params.id));
  if (!req.ticket) return res.status(404).json({ error: 'Ticket not found' });
  next();
});

const pending = (ticket) => Action.find({ ticket, state: 'pending' }).sort({ createdAt: 1 });
const note = ({ field, display, reason }) => ({ field, to: display, reason });

router.get('/', async (req, res) => res.json(await pending(req.ticket._id)));

router.post('/', rateLimit({ windowMs: 60 * 1000, limit: 10 }), async (req, res) => {
  if (!config.geminiKey) return res.status(503).json({ error: 'AI proposals need GEMINI_API_KEY' });
  const users = await User.find({ role: 'agent' }, 'name').lean();
  const staff = await Promise.all(
    users.map(async (u) => ({
      ...u,
      open: await Ticket.countDocuments({ assignee: u._id, status: { $in: ['open', 'in_progress'] } }),
    }))
  );
  let proposed;
  try {
    proposed = await proposeActions(req.ticket, staff);
  } catch (err) {
    console.warn('AI proposal failed:', err.message);
    return res.status(502).json({ error: 'The AI service did not respond. Try again.' });
  }
  await Action.updateMany({ ticket: req.ticket._id, state: 'pending' }, { state: 'replaced' });
  for (const item of proposed) {
    await Action.create({ ...item, ticket: req.ticket._id, requestedBy: req.user._id });
    await audit(req.user._id, 'action.proposed', req.ticket._id, note(item));
  }
  res.status(201).json(await pending(req.ticket._id));
});

router.post('/:actionId', async (req, res) => {
  const { decision } = z.object({ decision: z.enum(['approve', 'reject']) }).parse(req.body);
  // Assigning is the IT support manager's decision, even when the AI proposes it.
  if (decision === 'approve' && req.user.role !== 'it_manager') {
    const peek = mongoose.isValidObjectId(req.params.actionId) &&
      (await Action.findOne({ _id: req.params.actionId, ticket: req.ticket._id, state: 'pending' }));
    if (peek?.field === 'assignee') return res.status(403).json({ error: 'Only the IT support manager can approve an assignment' });
  }
  // Claiming the pending action in one step means it can only be decided once.
  const action =
    mongoose.isValidObjectId(req.params.actionId) &&
    (await Action.findOneAndUpdate(
      { _id: req.params.actionId, ticket: req.ticket._id, state: 'pending' },
      { state: decision === 'approve' ? 'approved' : 'rejected', decidedBy: req.user._id, decidedAt: new Date() },
      { returnDocument: 'after' }
    ));
  if (!action) return res.status(409).json({ error: 'This proposal is no longer waiting for a decision' });

  if (decision === 'approve') {
    const finishes = action.field === 'status' && ['resolved', 'closed'].includes(action.to);
    const stillStaff =
      action.field !== 'assignee' || (await User.exists({ _id: action.to, role: 'agent' }));
    // Apply only if the ticket still has the value the AI saw.
    const result =
      !finishes &&
      stillStaff &&
      (await Ticket.updateOne({ _id: req.ticket._id, [action.field]: action.from }, { [action.field]: action.to }));
    if (!result?.matchedCount) {
      action.state = 'stale';
      await action.save();
      return res.status(409).json({ error: 'The ticket changed after this was proposed. Ask the AI again.' });
    }
  }
  await audit(req.user._id, `action.${action.state}`, req.ticket._id, note(action));
  res.json({ state: action.state });
});

export default router;
