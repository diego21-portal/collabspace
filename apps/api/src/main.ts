import { createApp } from './app.js';
const port = Number(process.env.API_PORT ?? '3001');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid API_PORT');
const app = await createApp(port);
app.enableShutdownHooks();
await app.listen(port, '127.0.0.1');
console.log(`CollabSpace API: http://127.0.0.1:${port}/api/health`);
