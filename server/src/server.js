import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { createEventBus } from './event-bus.js';
import { createRoutes } from './routes.js';
import { config as defaultConfig } from './config.js';
import { HttpError, notFound, sendJson } from './http.js';

/**
 * Build the HTTP server without starting it (useful for tests).
 */
export function createWorkManageServer({ db, config = defaultConfig }) {
  const bus = createEventBus(db);
  const { router } = createRoutes({ db, config, bus });
  const allowedOrigins = new Set(config.corsOrigins);

  const server = http.createServer(async (req, res) => {
    const startedAt = Date.now();
    const requestId = randomUUID();
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');

    const origin = req.headers.origin;
    if (origin) {
      if (!allowedOrigins.has(origin)) {
        sendJson(res, 403, {
          error: { code: 'origin_not_allowed', message: '该来源不在 CORS 白名单内' }
        });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-WM-Client, Authorization');
      res.setHeader('Access-Control-Expose-Headers', 'ETag, X-Request-Id');
      res.setHeader('Vary', 'Origin');
    }

    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Max-Age', '86400');
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      const url = new URL(req.url, 'http://localhost');
      const { route, params, methodNotAllowed } = router.match(req.method, url.pathname);
      if (!route) {
        if (methodNotAllowed) {
          throw new HttpError(405, 'method_not_allowed', '请求方法不支持');
        }
        throw notFound('接口不存在');
      }
      await route.handler({ req, res, params, query: url.searchParams });
      // SSE routes keep the response open on purpose.
      if (!res.writableEnded && res.getHeader('Content-Type')?.startsWith('text/event-stream')) {
        return;
      }
    } catch (error) {
      if (res.writableEnded) return;
      if (error instanceof HttpError) {
        sendJson(res, error.status, {
          error: {
            code: error.code,
            message: error.message,
            ...(error.details ? { details: error.details } : {})
          }
        }, error.headers);
      } else {
        console.error(`[${requestId}]`, error);
        sendJson(res, 500, {
          error: { code: 'internal_error', message: '服务器内部错误' }
        });
      }
    } finally {
      const path = req.url?.split('?')[0] || '';
      const duration = Date.now() - startedAt;
      if (!path.startsWith('/api/events')) {
        console.log(`${req.method} ${path} ${res.statusCode} ${duration}ms`);
      }
    }
  });

  server.on('close', () => {
    bus.cleanup?.();
  });

  return { server, bus };
}
