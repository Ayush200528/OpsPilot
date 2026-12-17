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
  await User.updateOne({ _id: sam.user.id }, { role: 'agent' });

  const created = await request(app).post('/api/tickets').set(as(alice))
    .send({ title: 'Printer is offline', description: 'The floor two printer shows offline.' });
  assert.equal(created.status, 201);
  const url = `/api/tickets/${created.body._id}`;

  assert.equal((await request(app).get(url)).status, 401);
  assert.equal((await request(app).get(url).set(as(bob))).status, 404);
  assert.equal((await request(app).get('/api/tickets').set(as(bob))).body.length, 0);
  assert.equal((await request(app).patch(url).set(as(alice)).send({ status: 'closed' })).status, 403);

  const updated = await request(app).patch(url).set(as(sam)).send({ status: 'in_progress', assignee: sam.user.id });
  assert.equal(updated.body.assignee.name, 'sammy');
  const bad = await request(app).patch(url).set(as(sam)).send({ assignee: bob.user.id });
  assert.equal(bad.status, 400);

  await request(app).post(`${url}/comments`).set(as(alice)).send({ body: 'Still offline today.' });
  const log = await request(app).get(`${url}/audit`).set(as(sam));
  assert.deepEqual(log.body.map((e) => e.action), ['ticket.created', 'ticket.updated', 'ticket.commented']);
});
