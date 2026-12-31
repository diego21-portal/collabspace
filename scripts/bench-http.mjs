// Small reproducible local HTTP benchmark. No production targets, no payload
// logging, no account creation, no destructive writes. Search mode uses a
// disposable login session and revokes it at the end.
import { performance } from 'node:perf_hooks';
const [mode = 'health', countArg = '30', parallelArg = '2', ...extra] = process.argv.slice(2);
const count = Number(countArg), parallel = Number(parallelArg);
if (extra.length || !['health', 'search'].includes(mode) || !Number.isInteger(count) || count < 1 || count > (mode === 'search' ? 50 : 100) || !Number.isInteger(parallel) || parallel < 1 || parallel > 4 || parallel > count) {
  console.error('Usage: pnpm bench:http [health|search] [requests:1..100 (search:1..50)] [concurrency:1..4]');
  process.exit(2);
}
const base = 'http://127.0.0.1:3001/api', origin = 'http://127.0.0.1:3000';
let cookie;
async function request(path, method = 'GET', body) {
  return fetch(base + path, { method, redirect: 'error', signal: AbortSignal.timeout(15000), headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
}
function percentile(sorted, fraction) { return sorted.length ? Math.round(sorted[Math.ceil(fraction * sorted.length) - 1] * 100) / 100 : null; }
try {
  let path = '/health';
  if (mode === 'search') {
    const email = process.env.COLLABSPACE_BENCH_EMAIL, password = process.env.COLLABSPACE_BENCH_PASSWORD;
    const query = process.env.COLLABSPACE_BENCH_QUERY ?? 'roadmap';
    if (!email || !password || query.trim().length < 2 || query.length > 80) throw new Error('Missing benchmark configuration');
    const response = await request('/auth/login', 'POST', { email, password });
    const token = response.headers.get('set-cookie')?.split(';')[0];
    await response.arrayBuffer();
    if (!response.ok || !/^collabspace_session=[a-f0-9]{64}$/.test(token ?? '')) throw new Error('Benchmark login failed');
    cookie = token;
    path = `/search?q=${encodeURIComponent(query)}`;
  }
  const statuses = {}, durations = [];
  let index = 0;
  const start = performance.now();
  async function worker() {
    while (index < count) {
      index++;
      const t = performance.now();
      let status = 'network_error';
      try {
        const response = await request(path);
        await response.arrayBuffer(); // Include complete response consumption.
        status = String(response.status);
        if (response.ok) durations.push(performance.now() - t);
      } catch { /* Count failure without printing URL, payload or credentials. */ }
      statuses[status] = (statuses[status] ?? 0) + 1;
    }
  }
  await Promise.all(Array.from({ length: parallel }, () => worker()));
  const elapsed = performance.now() - start;
  durations.sort((a, b) => a - b);
  console.log(JSON.stringify({ mode, requests: count, concurrency: parallel, success: durations.length, failures: count - durations.length, statuses, elapsedMs: Math.round(elapsed), requestsPerSecond: Math.round(count / Math.max(elapsed / 1000, 0.001) * 100) / 100, successfulLatencyMs: { p50: percentile(durations, 0.50), p95: percentile(durations, 0.95), p99: percentile(durations, 0.99), max: percentile(durations, 1) } }, null, 2));
  if (durations.length !== count) process.exitCode = 1;
} catch {
  console.error('Benchmark failed. Check local API, test credentials (search only) and rate-limit window.');
  process.exitCode = 1;
} finally {
  if (cookie) {
    try { const response = await request('/auth/logout', 'POST'); await response.arrayBuffer(); if (!response.ok) throw new Error('Logout failed'); }
    catch { console.error('Could not confirm benchmark session revocation.'); process.exitCode = 1; }
  }
}
