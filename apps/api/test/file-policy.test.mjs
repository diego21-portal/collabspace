import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FILE_BYTES, MAX_WORKSPACE_BYTES, MAX_FILES, validFileName, validFileSize, withinQuota } from '../src/resources/file-policy.ts';

test('portable file names and explicit extension allowlist', () => {
  for (const name of ['report.pdf', 'Project 1.PNG', 'a_b-c.json', 'notes.final.md', `${'a'.repeat(116)}.txt`]) assert.equal(validFileName(name), true, name);
  for (const name of ['../secret.txt', 'a/b.txt', 'C:\\a.txt', 'x\r\ny.txt', 'x.txt\n', '.hidden.txt', 'x.html', 'x.svg', 'x.exe', 'a.txt ', 'á.txt', 'a.txt"', `${'a'.repeat(117)}.txt`, null]) assert.equal(validFileName(name), false, String(name));
});
test('file byte bounds reject empty, oversized and noninteger values', () => {
  for (const value of [1, MAX_FILE_BYTES]) assert.equal(validFileSize(value), true);
  for (const value of [0, -1, 1.5, MAX_FILE_BYTES + 1, NaN, '12']) assert.equal(validFileSize(value), false);
});
test('quota enforces count and aggregate byte ceilings independently', () => {
  assert.equal(withinQuota(MAX_FILES - 1, MAX_WORKSPACE_BYTES - 1, 1), true);
  assert.equal(withinQuota(MAX_FILES, 1, 1), false);
  assert.equal(withinQuota(1, MAX_WORKSPACE_BYTES, 1), false);
  assert.equal(withinQuota(1, MAX_WORKSPACE_BYTES - MAX_FILE_BYTES, MAX_FILE_BYTES), true);
  assert.equal(withinQuota(1, MAX_WORKSPACE_BYTES - MAX_FILE_BYTES + 1, MAX_FILE_BYTES), false);
  assert.equal(withinQuota(-1, 0, 1), false);
  assert.equal(withinQuota(0, 0, 0), false);
});
