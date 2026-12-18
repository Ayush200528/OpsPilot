import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { config } from './config.js';
import auth from './routes/auth.js';
import tickets from './routes/tickets.js';
import actions from './routes/actions.js';
import articles from './routes/articles.js';
import leaves from './routes/leaves.js';
import tasks from './routes/tasks.js';
import team from './routes/team.js';
import dashboard from './routes/dashboard.js';
import users from './routes/users.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', auth);
app.use('/api/tickets/:id/actions', actions);
app.use('/api/tickets', tickets);
app.use('/api/users', users);
app.use('/api/dashboard', dashboard);
app.use('/api/leaves', leaves);
app.use('/api/tasks', tasks);
app.use('/api/team', team);
app.use('/api/articles', articles);

app.use((err, req, res, next) => {
  if (err instanceof ZodError) {
    const { path, message } = err.issues[0];
    return res.status(400).json({ error: `${path.join('.') || 'body'}: ${message}` });
  }
  if (err.code === 11000) return res.status(409).json({ error: 'That email is already registered' });
  if (err.status && err.status < 500) return res.status(err.status).json({ error: 'Bad request' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

export default app;
