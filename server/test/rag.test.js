import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET ||= 'test-only-secret-not-for-production';
process.env.GEMINI_API_KEY = 'fake-key-for-tests';
const { draftReply, closest } = await import('../src/services/rag.js');

const ticket = { title: 'VPN drops', description: 'It disconnects every few minutes.' };
const articles = [
  { _id: 'a', title: 'Battery', body: 'x', embedding: [0, 1] },
  { _id: 'b', title: 'VPN', body: 'y', embedding: [1, 0] },
];
const fakeGemini = (answer) => async (url) =>
  Response.json(
    url.endsWith(':embedContent')
      ? { embedding: { values: [1, 0.1] } }
      : { candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] }
  );

test('ranks the most similar article first', () => {
  assert.equal(closest([1, 0.1], articles)[0].title, 'VPN');
});

test('returns a draft with its sources', async (t) => {
  t.mock.method(globalThis, 'fetch', fakeGemini({ reply: 'Restart the router.', used: [1] }));
  assert.deepEqual(await draftReply(ticket, articles), {
    reply: 'Restart the router.',
    sources: [{ id: 'b', title: 'VPN' }],
  });
});

test('discards a draft that cites no real article', async (t) => {
  t.mock.method(globalThis, 'fetch', fakeGemini({ reply: 'Reinstall Windows.', used: [9] }));
  assert.deepEqual(await draftReply(ticket, articles), { reply: '', sources: [] });
});
