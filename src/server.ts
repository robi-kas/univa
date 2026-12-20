import { serve } from '@hono/node-server';
import { app } from './app.ts';
import { ensureDefaultPaymentAccount } from './banks.ts';
import { config } from './config.ts';
import { startNotify } from './notify.ts';
import { startChecks } from './verify.ts';

void ensureDefaultPaymentAccount().catch(() => {});
startNotify();
startChecks();
const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, () => console.log(`${config.name} is running at ${config.origin}`));
if ('requestTimeout' in server) {
  server.requestTimeout = 120_000;
  server.headersTimeout = 15_000;
  server.maxConnections = 1000;
}
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 5000).unref(); });
