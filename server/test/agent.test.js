import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET ||= 'test-only-secret-not-for-production';
const { validate } = await import('../src/services/agent.js');

test('keeps only allowed, real changes', () => {
  const ticket = { status: 'open', priority: 'medium', assignee: null };
  const staff = [{ _id: 'u1', name: 'Arjun' }];
  const result = validate(
    [
      { field: 'priority', value: 'medium', reason: 'no change' },
      { field: 'status', value: 'deleted', reason: 'not allowed' },
      { field: 'role', value: 'admin', reason: 'not a ticket field' },
      { field: 'assignee', value: '7', reason: 'no such person' },
      { field: 'assignee', value: '1', reason: 'free' },
      { field: 'assignee', value: '1', reason: 'duplicate' },
    ],
    ticket,
    staff
  );
  assert.deepEqual(result, [{ field: 'assignee', from: null, to: 'u1', display: 'Arjun', reason: 'free' }]);
});
