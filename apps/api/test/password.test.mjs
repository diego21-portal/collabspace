import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../src/auth/password.ts';
test('salt, verification, malformed hash and wrong password', async () => {
  const password = 'fake-local-password-123';
  const one = await hashPassword(password);
  const two = await hashPassword(password);
  assert.notEqual(one, two);
  assert.equal(await verifyPassword(password, one), true);
  assert.equal(await verifyPassword('wrong-password-123', one), false);
  assert.equal(await verifyPassword(password, 'broken'), false);
});
