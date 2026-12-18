import { Router } from 'express';
import User from '../models/User.js';
import Leave from '../models/Leave.js';
import Task from '../models/Task.js';
import { requireAuth } from '../middleware/auth.js';
import { balances, today } from '../services/leave.js';

const router = Router();
router.use(requireAuth);

// Direct reports of the signed-in person, with what a manager needs to see.
router.get('/', async (req, res) => {
  const reports = await User.find({ manager: req.user._id }, 'name email department designation').sort({ name: 1 }).lean();
  const now = today();
  res.json(
    await Promise.all(
      reports.map(async (person) => ({
        ...person,
        balances: await balances(person._id, now.slice(0, 4)),
        pendingLeaves: await Leave.find({ employee: person._id, state: 'pending' }).sort({ startDate: 1 }).lean(),
        upcomingLeaves: await Leave.find({ employee: person._id, state: 'approved', endDate: { $gte: now } })
          .sort({ startDate: 1 })
          .limit(5)
          .lean(),
        tasks: await Task.find({ assignee: person._id, status: { $ne: 'done' } }).sort({ dueDate: 1 }).lean(),
      }))
    )
  );
});

export default router;
