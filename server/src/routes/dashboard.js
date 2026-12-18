import { Router } from 'express';
import Ticket from '../models/Ticket.js';
import Task from '../models/Task.js';
import Leave from '../models/Leave.js';
import User, { STAFF } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { balances, today } from '../services/leave.js';

const router = Router();
router.use(requireAuth);

const LIVE = ['open', 'in_progress'];
const count = (rows) => Object.fromEntries(rows.map((r) => [String(r._id), r.n]));
const group = (match, key) => Ticket.aggregate([{ $match: match }, { $group: { _id: key, n: { $sum: 1 } } }]);
const addDays = (text, n) => new Date(Date.parse(`${text}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

function taskSummary(tasks, now) {
  const s = { todo: 0, in_progress: 0, submitted: 0, done: 0, overdue: 0, returned: 0 };
  for (const t of tasks) {
    s[t.status]++;
    if (t.status === 'todo' || t.status === 'in_progress') {
      if (t.dueDate && t.dueDate < now) s.overdue++;
      if (t.reviewNote && t.status === 'in_progress') s.returned++;
    }
  }
  return s;
}

// Everything the dashboards show, in one request. Team and desk are null when they do not apply.
router.get('/', async (req, res) => {
  const me = req.user;
  const now = today();

  const [raised, assignedOpen, tasks, balance, upcoming, pendingMine, recent, reports] = await Promise.all([
    group({ requester: me._id }, '$status'),
    Ticket.countDocuments({ assignee: me._id, status: { $in: LIVE } }),
    Task.find({ assignee: me._id }).lean(),
    balances(me._id, now.slice(0, 4)),
    Leave.find({ employee: me._id, state: 'approved', endDate: { $gte: now } }).sort({ startDate: 1 }).limit(3).lean(),
    Leave.countDocuments({ employee: me._id, state: 'pending' }),
    Ticket.find({ $or: [{ requester: me._id }, { assignee: me._id }] })
      .sort({ createdAt: -1 }).limit(5).select('title status priority createdAt').lean(),
    User.find({ manager: me._id }, 'name designation').sort({ name: 1 }).lean(),
  ]);

  const result = {
    me: {
      tickets: count(raised), assignedOpen, tasks: taskSummary(tasks, now),
      balances: balance, upcomingLeave: upcoming, pendingLeaves: pendingMine, recent,
    },
    team: null,
    desk: null,
  };

  if (reports.length) {
    const ids = reports.map((r) => r._id);
    const [teamTasks, away, pendingLeaves] = await Promise.all([
      Task.find({ assignee: { $in: ids }, status: { $ne: 'done' } }).lean(),
      Leave.find({ employee: { $in: ids }, state: 'approved', endDate: { $gte: now }, startDate: { $lte: addDays(now, 30) } })
        .populate('employee', 'name').sort({ startDate: 1 }).lean(),
      Leave.countDocuments({ employee: { $in: ids }, state: 'pending' }),
    ]);
    const members = reports.map((p) => {
      const s = taskSummary(teamTasks.filter((t) => String(t.assignee) === String(p._id)), now);
      const leave = away.find((l) => String(l.employee._id) === String(p._id) && l.startDate <= now);
      return {
        _id: p._id, name: p.name, designation: p.designation,
        open: s.todo + s.in_progress, submitted: s.submitted, overdue: s.overdue, onLeaveUntil: leave?.endDate || null,
      };
    });
    result.team = {
      size: members.length, pendingLeaves, members,
      toReview: members.reduce((n, m) => n + m.submitted, 0),
      overdue: members.reduce((n, m) => n + m.overdue, 0),
      onLeaveToday: members.filter((m) => m.onLeaveUntil).map((m) => m.name),
      leaveAhead: away.map((l) => ({ _id: l._id, name: l.employee.name, type: l.type, startDate: l.startDate, endDate: l.endDate })),
    };
  }

  if (STAFF.includes(me.role)) {
    const sees = me.role === 'it_manager' || me.role === 'admin';
    const [byStatus, byPriority, unassigned, agents, load] = await Promise.all([
      group({}, '$status'),
      group({ status: { $in: LIVE } }, '$priority'),
      Ticket.countDocuments({ status: { $in: LIVE }, assignee: null }),
      sees ? User.find({ role: 'agent' }, 'name').sort({ name: 1 }).lean() : [],
      group({ status: { $in: LIVE }, assignee: { $ne: null } }, '$assignee'),
    ]);
    const loads = count(load);
    result.desk = {
      byStatus: count(byStatus), byPriority: count(byPriority), unassigned,
      workload: agents.map((a) => ({ _id: a._id, name: a.name, open: loads[String(a._id)] || 0 })),
    };
  }

  res.json(result);
});

export default router;
