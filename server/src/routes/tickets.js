import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import { config } from '../config.js';
import Ticket, { STATUSES, PRIORITIES, CATEGORIES } from '../models/Ticket.js';
import User, { STAFF } from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../services/audit.js';
import { suggestTriage } from '../services/triage.js';
import { draftReply } from '../services/rag.js';
import { DONE, ensureCode, checkCode } from '../services/resolution.js';
import Article from '../models/Article.js';

const router = Router();
const aiLimit = rateLimit({ windowMs: 60 * 1000, limit: 10 });
router.use(requireAuth);

const objectId = z.string().refine(mongoose.isValidObjectId, 'Invalid id');

// Requesters only ever see their own tickets.
const scope = (user) => (user.role === 'requester' ? { requester: user._id } : {});

async function findVisible(req, res) {
  const ticket = mongoose.isValidObjectId(req.params.id)
    ? await Ticket.findOne({ _id: req.params.id, ...scope(req.user) })
    : null;
  if (!ticket) res.status(404).json({ error: 'Ticket not found' });
  return ticket;
}

const populate = (query) =>
  query.populate('requester assignee comments.author', 'name role');

// Staff also receive the AI suggestion. Only the requester receives the resolution code.
async function detail(id, user) {
  let query = populate(Ticket.findById(id).select('+resolutionCode'));
  if (user.role !== 'requester') query = query.select('+suggestion');
  let ticket = await query;
  const isRequester = String(ticket.requester?._id) === user.id;
  if (isRequester && !DONE.includes(ticket.status) && !ticket.resolutionCode) {
    await ensureCode(id);
    return detail(id, user);
  }
  const result = ticket.toJSON();
  if (!isRequester || DONE.includes(result.status)) delete result.resolutionCode;
  return result;
}

router.get('/', async (req, res) => {
  const filter = z
    .object({ status: z.enum(STATUSES).optional(), priority: z.enum(PRIORITIES).optional() })
    .parse(req.query);
  const tickets = await populate(
    Ticket.find({ ...filter, ...scope(req.user) }).sort({ createdAt: -1 }).limit(100)
  );
  res.json(tickets);
});

router.post('/', async (req, res) => {
  const data = z
    .object({
      title: z.string().trim().min(5).max(140),
      description: z.string().trim().min(10).max(5000),
      category: z.enum(CATEGORIES).optional(),
    })
    .parse(req.body);
  const ticket = await Ticket.create({ ...data, requester: req.user._id });
  await audit(req.user._id, 'ticket.created', ticket._id);
  const suggestion = await suggestTriage(ticket);
  if (suggestion) await Ticket.updateOne({ _id: ticket._id }, { suggestion });
  res.status(201).json(await detail(ticket._id, req.user));
});

router.get('/:id', async (req, res) => {
  const ticket = await findVisible(req, res);
  if (ticket) res.json(await detail(ticket._id, req.user));
});

router.patch('/:id', requireRole(...STAFF), async (req, res) => {
  const data = z
    .object({
      status: z.enum(STATUSES),
      priority: z.enum(PRIORITIES),
      category: z.enum(CATEGORIES),
      assignee: objectId.nullable(),
      code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
    })
    .partial()
    .strict()
    .parse(req.body);
  const { code } = data;
  delete data.code;
  if ('assignee' in data && req.user.role !== 'it_manager') {
    return res.status(403).json({ error: 'Only the IT support manager can assign tickets' });
  }

  const ticket = await findVisible(req, res);
  if (!ticket) return;

  if (data.assignee) {
    const member = await User.exists({ _id: data.assignee, role: 'agent' });
    if (!member) return res.status(400).json({ error: 'Tickets can only be assigned to IT support members' });
  }

  // Finishing a ticket needs the requester's code. An admin may override, and that is logged.
  let confirmation;
  if (DONE.includes(data.status) && !DONE.includes(ticket.status)) {
    if (code) {
      if (!(await checkCode(ticket._id, code))) {
        return res.status(400).json({ error: 'That code is not right. Ask the requester to check their ticket.' });
      }
      confirmation = 'requester code';
    } else if (req.user.role === 'admin') {
      confirmation = 'admin override';
    } else {
      return res.status(400).json({ error: "Enter the requester's code to finish this ticket" });
    }
  }

  const changes = {};
  for (const [key, value] of Object.entries(data)) {
    const before = ticket[key] ? String(ticket[key]) : null;
    if (before !== value) changes[key] = { from: before, to: value };
  }
  if (Object.keys(changes).length) {
    ticket.set(data);
    await ticket.save();
    // A used code is discarded, so a reopened ticket gets a new one.
    if (confirmation) {
      changes.confirmation = { to: confirmation };
      await Ticket.updateOne({ _id: ticket._id }, { $unset: { resolutionCode: 1, codeAttempts: 1 } });
    }
    await audit(req.user._id, 'ticket.updated', ticket._id, changes);
  }
  res.json(await detail(ticket._id, req.user));
});

router.post('/:id/comments', async (req, res) => {
  const { body } = z.object({ body: z.string().trim().min(1).max(3000) }).parse(req.body);
  const ticket = await findVisible(req, res);
  if (!ticket) return;
  ticket.comments.push({ author: req.user._id, body });
  await ticket.save();
  await audit(req.user._id, 'ticket.commented', ticket._id);
  res.status(201).json(await detail(ticket._id, req.user));
});

router.post('/:id/draft', requireRole(...STAFF), aiLimit, async (req, res) => {
  const ticket = await findVisible(req, res);
  if (!ticket) return;
  if (!config.geminiKey) return res.status(503).json({ error: 'AI drafting needs GEMINI_API_KEY' });
  const articles = await Article.find().select('+embedding').lean();
  let draft;
  try {
    draft = await draftReply(ticket, articles);
  } catch (err) {
    console.warn('AI draft failed:', err.message);
    return res.status(502).json({ error: 'The AI service did not respond. Try again.' });
  }
  await audit(req.user._id, 'ticket.ai_draft', ticket._id, { articles: draft.sources.map((s) => s.title) });
  res.json(draft);
});

router.get('/:id/audit', requireRole(...STAFF), async (req, res) => {
  const ticket = await findVisible(req, res);
  if (!ticket) return;
  res.json(await AuditLog.find({ ticket: ticket._id }).sort({ createdAt: 1 }).populate('actor', 'name'));
});

export default router;
