import test from 'node:test';
import assert from 'node:assert/strict';
import { retryConflict } from '../src/transactions/retry-policy.ts';
const conflict = new Error('serialization');
const isConflict = error => error === conflict;

test('retries the full callback on a serialization conflict', async () => {
  let calls = 0; const delays = [];
  const result = await retryConflict(async () => { if (++calls < 3) throw conflict; return 201; }, isConflict, async ms => { delays.push(ms); });
  assert.equal(result, 201); assert.equal(calls, 3); assert.equal(delays.length, 2);
  assert.ok(delays[0] >= 20 && delays[0] < 40); assert.ok(delays[1] >= 40 && delays[1] < 60);
});
test('does not retry unrelated errors or exceed five attempts', async () => {
  let calls = 0; const permanent = new Error('invalid input');
  await assert.rejects(retryConflict(async () => { calls++; throw permanent; }, isConflict, async () => {}), error => error === permanent);
  assert.equal(calls, 1);
  calls = 0;
  await assert.rejects(retryConflict(async () => { calls++; throw conflict; }, isConflict, async () => {}), error => error === conflict);
  assert.equal(calls, 5);
});
