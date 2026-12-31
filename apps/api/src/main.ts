import { createApp } from './app.js';
import { Database } from './database.js';
import { deploymentConfig } from './deployment/config.js';
import { createPrivateServer, PRIVATE_PORT } from './collaboration/server.js';
const port = Number(process.env.API_PORT ?? '3001');
if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === PRIVATE_PORT) throw new Error('Invalid API_PORT');
const deployment = deploymentConfig();
const app = await createApp(port);
const collaboration = createPrivateServer(app.get(Database));
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  try { await collaboration.stop(); } finally { await app.close(); }
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void stop().catch(error => { console.error(error); process.exitCode = 1; }); });
try {
  await app.listen(port, deployment.bind);
  await new Promise<void>((resolve, reject) => {
    const http = collaboration.server.httpServer;
    http.once('error', reject);
    void collaboration.server.listen().then(() => { http.off('error', reject); resolve(); }, error => { http.off('error', reject); reject(error); });
  });
  console.log(`CollabSpace API: ${deployment.bind}:${port}; private WS: ${PRIVATE_PORT}; proxy=${deployment.proxied}`);
} catch (error) { await stop(); throw error; }
