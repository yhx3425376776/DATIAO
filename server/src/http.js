import { createHash } from 'node:crypto';

export class HttpError extends Error {
  constructor(status, code, message, details = null, headers = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.headers = headers;
  }
}

export function badRequest(message, details = null) {
  return new HttpError(400, 'bad_request', message, details);
}

export function unauthorized(message = '请先登录') {
  return new HttpError(401, 'unauthorized', message);
}

export function forbidden(message = '没有权限执行该操作') {
  return new HttpError(403, 'forbidden', message);
}

export function notFound(message = '资源不存在') {
  return new HttpError(404, 'not_found', message);
}

export function conflict(message = '资源冲突', details = null) {
  return new HttpError(409, 'conflict', message, details);
}

export function unprocessable(message = '请求参数不合法', details = null) {
  return new HttpError(422, 'validation_error', message, details);
}

export function tooManyRequests(message = '请求过于频繁，请稍后再试', retryAfter = 60) {
  return new HttpError(429, 'rate_limited', message, null, { 'Retry-After': String(retryAfter) });
}

export async function readJson(req, maxBytes = 1024 * 1024) {
  const contentType = String(req.headers['content-type'] || '');
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new HttpError(415, 'unsupported_media_type', '请求体必须是 application/json');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      throw new HttpError(413, 'payload_too_large', '请求体超过大小限制');
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  let parsed;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw badRequest('JSON 格式不正确');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw unprocessable('JSON 根节点必须是对象');
  }
  return parsed;
}

export function sendJson(res, status, payload, headers = {}) {
  if (res.writableEnded) return;
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...headers
  });
  res.end(body);
}

export function sendNoContent(res, headers = {}) {
  if (res.writableEnded) return;
  res.writeHead(204, {
    'Cache-Control': 'no-store',
    ...headers
  });
  res.end();
}

export function sendNotModified(res, etag) {
  if (res.writableEnded) return;
  res.writeHead(304, {
    ETag: etag,
    'Cache-Control': 'private, max-age=0, must-revalidate'
  });
  res.end();
}

export function sendJsonEtag(req, res, payload, { etagPayload = payload, headers = {} } = {}) {
  const hash = createHash('sha256').update(JSON.stringify(etagPayload)).digest('base64url');
  const etag = `"${hash}"`;
  if (req.headers['if-none-match'] === etag) {
    sendNotModified(res, etag);
    return false;
  }
  sendJson(res, 200, payload, {
    ETag: etag,
    'Cache-Control': 'private, max-age=0, must-revalidate',
    ...headers
  });
  return true;
}

export function clientIp(req, trustProxy = false) {
  if (trustProxy) {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (forwarded) return forwarded;
  }
  return req.socket?.remoteAddress || 'unknown';
}

function compilePath(pathname) {
  const keys = [];
  const pattern = pathname.replace(/\/:([A-Za-z0-9_]+)/g, (_, key) => {
    keys.push(key);
    return '/([^/]+)';
  });
  return {
    regex: new RegExp(`^${pattern}/?$`),
    keys
  };
}

export function createRouter() {
  const routes = [];

  function add(method, pathname, handler) {
    const { regex, keys } = compilePath(pathname);
    routes.push({ method, pathname, regex, keys, handler });
  }

  function match(method, pathname) {
    let pathMatched = false;
    for (const route of routes) {
      const matchResult = route.regex.exec(pathname);
      if (!matchResult) continue;
      pathMatched = true;
      if (route.method !== method) continue;
      const params = {};
      route.keys.forEach((key, index) => {
        params[key] = decodeURIComponent(matchResult[index + 1]);
      });
      return { route, params };
    }
    return { route: null, params: null, methodNotAllowed: pathMatched };
  }

  return { add, match, routes };
}

export function getBearerToken(req) {
  const header = String(req.headers.authorization || '');
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}
