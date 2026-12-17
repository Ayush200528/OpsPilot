import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET ||= 'test-only-secret-not-for-production';
process.env.GEMINI_API_KEY = 'fake-key-for-tests';
const { suggestTriage } = await import('../src/services/triage.js');

const ticket = { title: 'VPN is down', description: 'Nobody on my team can connect.' };
const reply = (value) => async () =>
  Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] });

test('accepts a valid suggestion', async (t) => {
  const good = { category: 'network', priority: 'urgent', reason: 'A whole team is blocked.' };
  t.mock.method(globalThis, 'fetch', reply(good));
  assert.deepEqual(await suggestTriage(ticket), good);
});

test('rejects values outside the allowed lists', async (t) => {
  t.mock.method(globalThis, 'fetch', reply({ category: 'network', priority: 'apocalyptic', reason: 'x' }));
  assert.equal(await suggestTriage(ticket), null);
});

test('returns null when the AI service fails', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('busy', { status: 503 }));
  assert.equal(await suggestTriage(ticket), null);
});
