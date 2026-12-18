import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import Leave, { LEAVE_TYPES } from '../models/Leave.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { audit } from '../services/audit.js';
import { balances, isRealDate, today, weekdays } from '../services/leave.js';

const router = Router();
router.use(requireAuth);

const populate = (query) => query.populate('employee decidedBy', 'name');

router.get('/mine', async (req, res) => {
  const year = Number(req.query.year) || new Date().getUTCFullYear();
  res.json({
    balances: await balances(req.user._id, year),
    leaves: await populate(Leave.find({ employee: req.user._id }).sort({ startDate: -1 }).limit(50)),
  });
});

router.post('/', async (req, res) => {
  const data = z
    .object({
      type: z.enum(Object.keys(LEAVE_TYPES)),
      startDate: z.string().refine(isRealDate, 'Use a real date'),
      endDate: z.string().refine(isRealDate, 'Use a real date'),
      reason: z.string().trim().min(5).max(500),
    })
    .parse(req.body);

  if (data.startDate < today()) return res.status(400).json({ error: 'Leave cannot start in the past' });
  if (data.endDate < data.startDate) return res.status(400).json({ error: 'The end date is before the start date' });
  if (data.startDate.slice(0, 4) !== data.endDate.slice(0, 4)) {
    return res.status(400).json({ error: 'Apply separately for leave that crosses into a new year' });
  }
  const days = weekdays(data.startDate, data.endDate);
  if (days === 0) return res.status(400).json({ error: 'Those dates are only weekend days' });

  const clash = await Leave.exists({
    employee: req.user._id,
    state: { $in: ['pending', 'approved'] },
    startDate: { $lte: data.endDate },
    endDate: { $gte: data.startDate },
  });
  if (clash) return res.status(409).json({ error: 'You already have leave on some of those dates' });

  const left = (await balances(req.user._id, data.startDate.slice(0, 4)))[data.type].left;
  if (days > left) return res.status(400).json({ error: `You have ${left} ${data.type} days left, and this needs ${days}` });

  const leave = await Leave.create({ ...data, days, employee: req.user._id });
  await audit(req.user._id, 'leave.applied', undefined, { leave: leave.id, days, type: data.type });
  res.status(201).json(leave);
});

router.post('/:id/cancel', async (req, res) => {
  const leave =
    mongoose.isValidObjectId(req.params.id) &&
    (await Leave.findOneAndUpdate(
      { _id: req.params.id, employee: req.user._id, state: 'pending' },
      { state: 'cancelled' },
      { returnDocument: 'after' }
    ));
  if (!leave) return res.status(409).json({ error: 'Only a pending request can be cancelled' });
  await audit(req.user._id, 'leave.cancelled', undefined, { leave: leave.id });
  res.json(leave);
});

// People you approve for: your direct reports, or everyone if you are an admin.
async function approvable(user) {
  if (user.role === 'admin') return { $ne: user._id };
  const reports = await User.find({ manager: user._id }, '_id');
  return { $in: reports.map((u) => u._id) };
}

router.get('/team', async (req, res) => {
  const employee = await approvable(req.user);
  res.json(await populate(Leave.find({ state: 'pending', employee }).sort({ startDate: 1 }).limit(100)));
});

router.post('/:id/decision', async (req, res) => {
  const { decision, note } = z
    .object({ decision: z.enum(['approve', 'reject']), note: z.string().trim().max(300).optional() })
    .parse(req.body);

  const existing = mongoose.isValidObjectId(req.params.id) && (await Leave.findById(req.params.id));
  const allowed = existing && (await User.exists({ _id: existing.employee, ...(await approverFilter(req.user)) }));
  if (!allowed || String(existing.employee) === req.user.id) {
    return res.status(404).json({ error: 'Leave request not found' });
  }
  if (decision === 'approve') {
    const year = existing.startDate.slice(0, 4);
    const others = await Leave.find({
      _id: { $ne: existing._id },
      employee: existing.employee,
      state: 'approved',
      startDate: { $gte: `${year}-01-01`, $lte: `${year}-12-31` },
      type: existing.type,
    });
    const used = others.reduce((sum, l) => sum + l.days, 0);
    if (used + existing.days > LEAVE_TYPES[existing.type]) {
      return res.status(400).json({ error: 'Approving this would go over the yearly allowance' });
    }
  }
  // Claiming the pending request in one step means it is decided only once.
  const leave = await Leave.findOneAndUpdate(
    { _id: existing._id, state: 'pending' },
    { state: decision === 'approve' ? 'approved' : 'rejected', decidedBy: req.user._id, decidedAt: new Date(), note },
    { returnDocument: 'after' }
  );
  if (!leave) return res.status(409).json({ error: 'This request was already decided or cancelled' });
  await audit(req.user._id, `leave.${leave.state}`, undefined, { leave: leave.id, employee: String(leave.employee) });
  res.json(leave);
});

async function approverFilter(user) {
  if (user.role === 'admin') return {};
  return { manager: user._id };
}

export default router;
