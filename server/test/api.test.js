import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.JWT_SECRET ||= 'test-only-secret-not-for-production';
process.env.GEMINI_API_KEY = ''; // tests never call the real AI
let memory;
let app;
let User;

before(async () => {
  // TEST_MONGODB_URI is optional; otherwise a throwaway MongoDB is started.
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memory = await MongoMemoryServer.create();
    uri = memory.getUri();
  }
  await mongoose.connect(uri, { dbName: 'opspilot_test' });
  await mongoose.connection.dropDatabase();
  ({ default: app } = await import('../src/app.js'));
  ({ default: User } = await import('../src/models/User.js'));
  await User.init();
});

after(async () => {
  await mongoose.disconnect();
  await memory?.stop();
});

const register = async (name) => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email: `${name}@example.test`, password: 'password-123', role: 'admin' });
  return res.body;
};
const as = (who) => ({ Authorization: `Bearer ${who.token}` });

test('roles, ticket visibility and audit trail', async () => {
  const alice = await register('alice');
  const bob = await register('bobby');
  const sam = await register('sammy');
  assert.equal(alice.user.role, 'requester', 'sign-up cannot choose a role');
  const lead = await register('itlead');
  await User.updateOne({ _id: sam.user.id }, { role: 'agent' });
  await User.updateOne({ _id: lead.user.id }, { role: 'it_manager' });

  const created = await request(app).post('/api/tickets').set(as(alice))
    .send({ title: 'Printer is offline', description: 'The floor two printer shows offline.' });
  assert.equal(created.status, 201);
  const url = `/api/tickets/${created.body._id}`;

  assert.equal((await request(app).get(url)).status, 401);
  assert.equal((await request(app).get(url).set(as(bob))).status, 404);
  assert.equal((await request(app).get('/api/tickets').set(as(bob))).body.length, 0);
  assert.equal((await request(app).patch(url).set(as(alice)).send({ status: 'closed' })).status, 403);

  const started = await request(app).patch(url).set(as(sam)).send({ status: 'in_progress' });
  assert.equal(started.status, 200);
  assert.equal((await request(app).patch(url).set(as(sam)).send({ assignee: sam.user.id })).status, 403);
  const bad = await request(app).patch(url).set(as(lead)).send({ assignee: bob.user.id });
  assert.equal(bad.status, 400);
  assert.equal((await request(app).patch(url).set(as(lead)).send({ assignee: lead.user.id })).status, 400);
  const assigned = await request(app).patch(url).set(as(lead)).send({ assignee: sam.user.id });
  assert.equal(assigned.body.assignee.name, 'sammy');

  await request(app).post(`${url}/comments`).set(as(alice)).send({ body: 'Still offline today.' });
  const log = await request(app).get(`${url}/audit`).set(as(sam));
  assert.deepEqual(log.body.map((e) => e.action), ['ticket.created', 'ticket.updated', 'ticket.updated', 'ticket.commented']);
});

test('a proposal changes nothing until approved, and only once', async () => {
  const { default: Action } = await import('../src/models/Action.js');
  const carol = await register('carol');
  const dev = await register('devan');
  await User.updateOne({ _id: dev.user.id }, { role: 'agent' });
  const created = await request(app).post('/api/tickets').set(as(carol))
    .send({ title: 'Email not syncing', description: 'No new mail since this morning.' });
  const id = created.body._id;
  const propose = (from, to) => Action.create({
    ticket: id, field: 'priority', from, to, display: to, reason: 'test', requestedBy: dev.user.id,
  });
  const decide = (who, action, decision) =>
    request(app).post(`/api/tickets/${id}/actions/${action.id}`).set(as(who)).send({ decision });
  const priority = async () => (await request(app).get(`/api/tickets/${id}`).set(as(dev))).body.priority;

  const first = await propose('medium', 'high');
  assert.equal(await priority(), 'medium');
  assert.equal((await decide(carol, first, 'approve')).status, 403);
  assert.equal((await decide(dev, first, 'approve')).status, 200);
  assert.equal(await priority(), 'high');
  assert.equal((await decide(dev, first, 'approve')).status, 409);

  const outdated = await propose('medium', 'low');
  assert.equal((await decide(dev, outdated, 'approve')).status, 409);
  assert.equal(await priority(), 'high');

  const unwanted = await propose('high', 'urgent');
  assert.equal((await decide(dev, unwanted, 'reject')).status, 200);
  assert.equal(await priority(), 'high');
});

test('only an admin manages roles, and demotion frees assigned tickets', async () => {
  const root = await register('rootx');
  const eve = await register('evexx');
  const fay = await register('fayxx');
  const boss = await register('itboss');
  await User.updateOne({ _id: root.user.id }, { role: 'admin' });
  await User.updateOne({ _id: boss.user.id }, { role: 'it_manager' });
  const setRole = (who, target, role) =>
    request(app).patch(`/api/users/${target.user.id}/role`).set(as(who)).send({ role });

  assert.equal((await request(app).get('/api/users').set(as(eve))).status, 403);
  assert.equal((await setRole(eve, eve, 'admin')).status, 403);
  assert.equal((await setRole(root, root, 'requester')).status, 400);
  assert.equal((await setRole(root, eve, 'agent')).status, 200);

  const created = await request(app).post('/api/tickets').set(as(fay))
    .send({ title: 'Screen flickers', description: 'The external monitor keeps flickering.' });
  const url = `/api/tickets/${created.body._id}`;
  assert.equal((await request(app).patch(url).set(as(root)).send({ assignee: eve.user.id })).status, 403);
  assert.equal((await request(app).patch(url).set(as(boss)).send({ assignee: eve.user.id })).status, 200);
  assert.equal((await setRole(root, eve, 'requester')).status, 200);
  assert.equal((await request(app).get(url).set(as(root))).body.assignee, null);

  const log = await request(app).get('/api/users/role-changes').set(as(root));
  assert.equal(log.body[0].target, 'evexx');
});

test('an agent needs the requester code to resolve a ticket', async () => {
  const gil = await register('gilxx');
  const hana = await register('hanax');
  await User.updateOne({ _id: hana.user.id }, { role: 'agent' });
  const created = await request(app).post('/api/tickets').set(as(gil))
    .send({ title: 'Keyboard not typing', description: 'Several keys stopped working today.' });
  const url = `/api/tickets/${created.body._id}`;
  const { resolutionCode } = created.body;
  assert.match(resolutionCode, /^\d{6}$/);
  assert.equal((await request(app).get(url).set(as(hana))).body.resolutionCode, undefined);

  const resolve = (code) => request(app).patch(url).set(as(hana)).send({ status: 'resolved', ...(code && { code }) });
  const wrong = resolutionCode === '000000' ? '111111' : '000000';
  assert.equal((await resolve()).status, 400);
  assert.equal((await resolve(wrong)).status, 400);
  const done = await resolve(resolutionCode);
  assert.equal(done.status, 200);
  assert.equal(done.body.status, 'resolved');
});

test('directory profiles are edited by admins without reporting loops', async () => {
  const boss = await register('bossx');
  const ian = await register('ianxx');
  await User.updateOne({ _id: boss.user.id }, { role: 'admin' });
  const edit = (who, target, body) =>
    request(app).patch(`/api/users/${target.user.id}/profile`).set(as(who)).send(body);

  assert.equal((await edit(ian, ian, { designation: 'CEO' })).status, 403);
  assert.equal((await edit(boss, ian, { department: 'Finance', manager: boss.user.id })).status, 200);
  assert.equal((await edit(boss, boss, { manager: ian.user.id })).status, 400);
  assert.equal((await edit(boss, ian, { role: 'admin' })).status, 400);

  const list = (await request(app).get('/api/users/directory').set(as(ian))).body;
  const entry = list.find((u) => u._id === ian.user.id);
  assert.equal(entry.department, 'Finance');
  assert.equal(entry.manager.name, 'bossx');
  assert.equal(entry.passwordHash, undefined);
});

test('leave goes to the manager and balances are enforced', async () => {
  const boss = await register('mgrxx');
  const emp = await register('empxx');
  const other = await register('othxx');
  await User.updateOne({ _id: emp.user.id }, { manager: boss.user.id });
  const year = new Date().getUTCFullYear() + 1;
  // A real Monday, so the day counts do not depend on the year.
  const monday = new Date(Date.UTC(year, 2, 1));
  while (monday.getUTCDay() !== 1) monday.setUTCDate(monday.getUTCDate() + 1);
  const day = (n) => new Date(monday.getTime() + n * 86_400_000).toISOString().slice(0, 10);
  const apply = (who, body) => request(app).post('/api/leaves').set(as(who)).send({ type: 'casual', reason: 'Family trip', ...body });

  assert.equal((await apply(emp, { startDate: '2000-01-03', endDate: '2000-01-04' })).status, 400);
  assert.equal((await apply(emp, { startDate: day(4), endDate: day(0) })).status, 400);
  assert.equal((await apply(emp, { startDate: day(0), endDate: day(29) })).status, 400);
  const first = await apply(emp, { startDate: day(0), endDate: day(4) });
  assert.equal(first.status, 201);
  assert.equal(first.body.days, 5);
  assert.equal((await apply(emp, { startDate: day(3), endDate: day(7) })).status, 409);

  const decide = (who, id, decision) => request(app).post(`/api/leaves/${id}/decision`).set(as(who)).send({ decision });
  assert.equal((await decide(emp, first.body._id, 'approve')).status, 404);
  assert.equal((await decide(other, first.body._id, 'approve')).status, 404);
  assert.equal((await request(app).get('/api/leaves/team').set(as(other))).body.length, 0);
  assert.equal((await request(app).get('/api/leaves/team').set(as(boss))).body.length, 1);
  assert.equal((await decide(boss, first.body._id, 'approve')).status, 200);
  assert.equal((await decide(boss, first.body._id, 'reject')).status, 409);

  const mine = await request(app).get(`/api/leaves/mine?year=${year}`).set(as(emp));
  assert.equal(mine.body.balances.casual.left, 7);
  assert.equal((await apply(emp, { startDate: day(35), endDate: day(53) })).status, 400);
});

test('managers see their team and assign work only to it', async () => {
  const lead = await register('leadx');
  const mate = await register('matex');
  const stranger = await register('strgr');
  await User.updateOne({ _id: mate.user.id }, { manager: lead.user.id });
  const create = (who, assignee, extra = {}) =>
    request(app).post('/api/tasks').set(as(who)).send({ assignee, title: 'Prepare the monthly report', ...extra });

  const team = await request(app).get('/api/team').set(as(lead));
  assert.deepEqual(team.body.map((p) => p.name), ['matex']);
  assert.equal((await request(app).get('/api/team').set(as(stranger))).body.length, 0);

  assert.equal((await create(stranger, mate.user.id)).status, 403);
  assert.equal((await create(mate, mate.user.id)).status, 403);
  assert.equal((await create(lead, mate.user.id, { dueDate: '2000-01-01' })).status, 400);
  const made = await create(lead, mate.user.id);
  assert.equal(made.status, 201);

  const id = made.body._id;
  const update = (who, status) => request(app).patch(`/api/tasks/${id}`).set(as(who)).send({ status });
  const submit = (who) => request(app).post(`/api/tasks/${id}/submit`).set(as(who));
  const review = (who, decision, note) => request(app).post(`/api/tasks/${id}/review`).set(as(who)).send({ decision, note });

  assert.equal((await update(stranger, 'in_progress')).status, 404);
  assert.equal((await update(mate, 'done')).status, 400);
  assert.equal((await update(mate, 'in_progress')).status, 200);
  assert.equal((await submit(lead)).status, 409);
  assert.equal((await review(lead, 'approve')).status, 409);
  assert.equal((await submit(mate)).status, 200);
  assert.equal((await update(mate, 'todo')).status, 409);
  assert.equal((await review(mate, 'approve')).status, 404);
  assert.equal((await review(stranger, 'approve')).status, 404);
  assert.equal((await request(app).get('/api/team').set(as(lead))).body[0].tasks[0].status, 'submitted');

  const back = await review(lead, 'return', 'The totals are missing');
  assert.equal(back.body.status, 'in_progress');
  assert.equal(back.body.reviewNote, 'The totals are missing');
  assert.equal((await submit(mate)).status, 200);
  const approved = await review(lead, 'approve');
  assert.equal(approved.body.status, 'done');
  assert.equal(approved.body.reviewNote, undefined);
  assert.equal((await review(lead, 'approve')).status, 409);
  assert.equal((await request(app).get('/api/tasks/mine').set(as(mate))).body[0].status, 'done');
  assert.equal((await request(app).get('/api/team').set(as(lead))).body[0].tasks.length, 0);
});

test('dashboards show personal numbers, and team numbers only to managers', async () => {
  const lead = await register('dashlead');
  const mate = await register('dashmate');
  const other = await register('dashoth');
  await User.updateOne({ _id: mate.user.id }, { manager: lead.user.id });
  await request(app).post('/api/tickets').set(as(mate))
    .send({ title: 'Mouse is not working', description: 'The wireless mouse stopped responding.' });
  await request(app).post('/api/tasks').set(as(lead)).send({ assignee: mate.user.id, title: 'Update the stock list' });

  const own = (await request(app).get('/api/dashboard').set(as(mate))).body;
  assert.equal(own.me.tickets.open, 1);
  assert.equal(own.me.tasks.todo, 1);
  assert.equal(own.team, null);
  assert.equal(own.desk, null);

  const boss = (await request(app).get('/api/dashboard').set(as(lead))).body;
  assert.equal(boss.team.size, 1);
  assert.equal(boss.team.members[0].open, 1);
  assert.equal((await request(app).get('/api/dashboard').set(as(other))).body.team, null);
  assert.equal((await request(app).get('/api/dashboard')).status, 401);
});
