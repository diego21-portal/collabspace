import test from 'node:test';
import assert from 'node:assert/strict';
import { deploymentConfig } from '../src/deployment/config.ts';

test('deployment config defaults to loopback and preserves the local origin', () => {
  assert.deepEqual(deploymentConfig(), { proxied: false, origin: 'http://127.0.0.1:3000', bind: '127.0.0.1' });
});
test('deployment accepts an exact HTTPS origin and nondefault TLS port', () => {
  assert.deepEqual(deploymentConfig('https://demo.example.test:8443'), { proxied: true, origin: 'https://demo.example.test:8443', bind: '0.0.0.0' });
});
test('deployment rejects malformed, insecure, noncanonical and credential-bearing origins', () => {
  for (const value of ['', 'http://demo.example.test', 'https://demo.example.test/', 'https://demo.example.test/path', 'https://demo.example.test?q=1', 'https://a:b@demo.example.test', 'https://demo.example.test#x', 'https://DEMO.example.test', '*']) {
    assert.throws(() => deploymentConfig(value), /canonical HTTPS origin/);
  }
});
