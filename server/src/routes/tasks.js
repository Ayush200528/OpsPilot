import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import Task, { TASK_STATES } from '../models/Task.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { audit } from '../services/audit.js';
import { isRealDate, today } from '../services/leave.js';

const router = Router();
router.use(requireAuth);

const populate = (query) => query.populate('assignee assignedBy', 'name');

// A person manages the work of their direct reports. Admins manage anyone's.
const manages = async (user, assigneeId) =>
  user.role === 'admin' || Boolean(await User.exists({ _id: assigneeId, manager: user._id }));

router.get('/mine', async (req, res) => {
  res.json(await populate(Task.find({ assignee: req.user._id }).sort({ status: -1, dueDate: 1 }).limit(100)));
});

router.post('/', async (req, res) => {
  const data = z
    .object({
      assignee: z.string().refine(mongoose.isValidObjectId, 'Invalid id'),
      title: z.string().trim().min(3).max(140),
      description: z.string().trim().max(2000).optional(),
      dueDate: z.string().refine(isRealDate, 'Use a real date').optional(),
    })
    .parse(req.body);
  if (data.dueDate && data.dueDate < today()) return res.status(400).json({ error: 'The due date is in the past' });
  if (!(await manages(req.user, data.assignee)) || !(await User.exists({ _id: data.assignee }))) {
    return res.status(403).json({ error: 'You can only assign work to your own team' });
  }
  const task = await Task.create({ ...data, assignedBy: req.user._id });
  await audit(req.user._id, 'task.assigned', undefined, { task: task.id, assignee: data.assignee, title: task.title });
  res.status(201).json(task);
});

router.patch('/:id', async (req, res) => {
  const { status } = z.object({ status: z.enum(TASK_STATES) }).parse(req.body);
  const task = mongoose.isValidObjectId(req.params.id) && (await Task.findById(req.params.id));
  const allowed = task && (String(task.assignee) === req.user.id || (await manages(req.user, task.assignee)));
  if (!allowed) return res.status(404).json({ error: 'Task not found' });
  if (task.status !== status) {
    const from = task.status;
    task.status = status;
    await task.save();
    await audit(req.user._id, 'task.status_changed', undefined, { task: task.id, from, to: status });
  }
  res.json(task);
});

export default router;
