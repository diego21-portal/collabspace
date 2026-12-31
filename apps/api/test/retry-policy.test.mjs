import test from 'node:test';
import assert from 'node:assert/strict';
import { isSerializableConflict, retryConflict } from '../src/transactions/retry-policy.ts';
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

// Match the DriverAdapterError.cause shape from the actual CI failure, not
// the English message or a mock predicate that always returns true.
function adapterConflict(originalCode = '40001') {
  const error = new Error('TransactionWriteConflict', {
    cause: { kind: 'TransactionWriteConflict', originalCode, originalMessage: 'serialization failure' },
  });
  error.name = 'DriverAdapterError';
  return error;
}

test('classifies Prisma, PostgreSQL and adapter write conflicts only', () => {
  for (const code of ['P2034', '40001', '40P01']) {
    assert.equal(isSerializableConflict(Object.assign(new Error(), { code })), true);
  }
  assert.equal(isSerializableConflict(adapterConflict()), true);
  assert.equal(isSerializableConflict(adapterConflict('40P01')), true);
  for (const code of ['P2002', 'P2003', 'P2028', '23505', '23503', '08006']) {
    assert.equal(isSerializableConflict(Object.assign(new Error(), { code })), false);
  }
  assert.equal(isSerializableConflict(adapterConflict('23505')), false);
  assert.equal(isSerializableConflict(new Error('TransactionWriteConflict')), false);
  assert.equal(isSerializableConflict(new Error('other', { cause: { kind: 'UniqueConstraintViolation', originalCode: '23505' } })), false);
  assert.equal(isSerializableConflict(null), false);
});

test('retries the observed adapter error, including a failure at commit', async () => {
  let calls = 0;
  const result = await retryConflict(async () => {
    if (++calls < 3) throw adapterConflict();
    return 201;
  }, isSerializableConflict, async () => {});
  assert.equal(result, 201);
  assert.equal(calls, 3);
});

test('exhausted adapter conflicts propagate; unrelated failures are never retried', async () => {
  let calls = 0;
  const conflict = adapterConflict();
  await assert.rejects(retryConflict(async () => { calls++; throw conflict; }, isSerializableConflict, async () => {}), error => error === conflict);
  assert.equal(calls, 5);
  calls = 0;
  const permanent = Object.assign(new Error('unique constraint'), { code: 'P2002' });
  await assert.rejects(retryConflict(async () => { calls++; throw permanent; }, isSerializableConflict, async () => {}), error => error === permanent);
  assert.equal(calls, 1);
});
