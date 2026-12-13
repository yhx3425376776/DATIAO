import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(serverRoot, '..');

// Node 20.12+ can load an .env file without dotenv. Keep this optional so the
// server also works with real environment variables in containers.
try {
  process.loadEnvFile(path.join(serverRoot, '.env'));
} catch {
  // No .env file — fine.
}

function bool(value, fallback = false) {
  if (value == null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function number(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const isProduction = process.env.NODE_ENV === 'production';
const secureCookie = bool(process.env.COOKIE_SECURE, isProduction);

export const config = {
  env: process.env.NODE_ENV || 'development',
  isProduction,
  serverRoot,
  repoRoot,
  host: process.env.HOST || '127.0.0.1',
  port: number(process.env.PORT, 8787),
  dbPath: process.env.DATABASE_PATH || path.join(serverRoot, 'data', 'workmanage.db'),
  sessionDays: number(process.env.SESSION_DAYS, 30),
  secureCookie,
  // For GitHub Pages, add https://<user>.github.io to this list.
  corsOrigins: (process.env.CORS_ORIGINS
    || 'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8787')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  trustProxy: bool(process.env.TRUST_PROXY, false),
  maxBodyBytes: number(process.env.MAX_BODY_BYTES, 1024 * 1024)
};
