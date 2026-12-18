import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import Article from '../models/Article.js';
import { STAFF } from '../models/User.js';
import { config } from '../config.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../services/audit.js';
import { embed } from '../services/gemini.js';
import { documentText } from '../services/rag.js';

const router = Router();
router.use(requireAuth, requireRole(...STAFF));

router.get('/', async (req, res) => {
  res.json(await Article.find().sort({ title: 1 }));
});

router.post('/', async (req, res) => {
  const data = z
    .object({ title: z.string().trim().min(5).max(140), body: z.string().trim().min(20).max(5000) })
    .parse(req.body);
  if (!config.geminiKey) return res.status(503).json({ error: 'Adding articles needs GEMINI_API_KEY' });
  let embedding;
  try {
    embedding = await embed(documentText(data));
  } catch (err) {
    console.warn('Embedding failed:', err.message);
    return res.status(502).json({ error: 'The AI service did not respond. Try again.' });
  }
  const article = await Article.create({ ...data, embedding });
  await audit(req.user._id, 'article.created', undefined, { title: article.title });
  res.status(201).json({ _id: article._id, title: article.title, body: article.body });
});

router.delete('/:id', async (req, res) => {
  const article = mongoose.isValidObjectId(req.params.id) && (await Article.findByIdAndDelete(req.params.id));
  if (!article) return res.status(404).json({ error: 'Article not found' });
  await audit(req.user._id, 'article.deleted', undefined, { title: article.title });
  res.json({ ok: true });
});

export default router;
