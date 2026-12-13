import { config } from './config.js';
import { openDatabase } from './db.js';
import { createWorkManageServer } from './server.js';

const db = openDatabase(config.dbPath);
const { server } = createWorkManageServer({ db, config });

server.listen(config.port, config.host, () => {
  console.log(`\n  WorkManage API`);
  console.log(`  → http://${config.host}:${config.port}`);
  console.log(`  DB: ${config.dbPath}`);
  console.log(`  CORS: ${config.corsOrigins.join(', ')}`);
  console.log(`  Cookies: ${config.secureCookie ? 'Secure / SameSite=None' : 'SameSite=Lax (local)'}\n`);
});

function shutdown(signal) {
  console.log(`\n${signal} received, shutting down…`);
  server.close(() => {
    try { db.close(); } catch { /* ignore */ }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
