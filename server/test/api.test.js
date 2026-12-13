import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { openDatabase } from '../src/db.js';
import { createWorkManageServer } from '../src/server.js';
import { config as baseConfig } from '../src/config.js';

const config = {
  ...baseConfig,
  dbPath: ':memory:',
  secureCookie: false,
  corsOrigins: ['http://localhost:5173'],
  sessionDays: 1,
  trustProxy: false
};

const db = openDatabase(':memory:');
const { server } = createWorkManageServer({ db, config });

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

async function api(path, { method = 'GET', body, cookie, origin = 'http://localhost:5173', headers: extraHeaders = {} } = {}) {
  const headers = { origin, ...extraHeaders };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const response = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  const setCookie = response.headers.getSetCookie?.() || [];
  return {
    status: response.status,
    data,
    etag: response.headers.get('etag'),
    cookie: setCookie[0]?.split(';')[0] || null
  };
}

test('health endpoint is public', async () => {
  const result = await api('/api/health');
  assert.equal(result.status, 200);
  assert.equal(result.data.ok, true);
});

test('registration, starter project, session cookie and logout', async () => {
  const register = await api('/api/auth/register', {
    method: 'POST',
    body: { name: '测试甲', email: 'alice@example.com', password: 'password123' }
  });
  assert.equal(register.status, 201);
  assert.equal(register.data.user.email, 'alice@example.com');
  assert.equal(register.data.user.role, 'owner');
  assert.ok(register.cookie.startsWith('wm_session='));

  const aliceCookie = register.cookie;
  const me = await api('/api/auth/me', { cookie: aliceCookie });
  assert.equal(me.status, 200);
  assert.equal(me.data.projects.length, 1);
  assert.equal(me.data.projects[0].role, 'owner');

  const bootstrap = await api('/api/bootstrap', { cookie: aliceCookie });
  assert.equal(bootstrap.status, 200);
  assert.equal(bootstrap.data.projects.length, 1);
  assert.equal(bootstrap.data.tasks.length, 3);
  assert.equal(bootstrap.data.tasks[0].assigneeId, bootstrap.data.user.id);

  const duplicate = await api('/api/auth/register', {
    method: 'POST',
    body: { name: '测试甲', email: 'alice@example.com', password: 'password123' }
  });
  assert.equal(duplicate.status, 409);

  const logout = await api('/api/auth/logout', { method: 'POST', cookie: aliceCookie });
  assert.equal(logout.status, 204);
  const afterLogout = await api('/api/auth/me', { cookie: aliceCookie });
  assert.equal(afterLogout.status, 401);
});

test('bearer token mode works for mini-program / API clients', async () => {
  const login = await api('/api/auth/login', {
    method: 'POST',
    headers: { 'x-wm-client': 'api' },
    body: { email: 'alice@example.com', password: 'password123' }
  });
  assert.equal(login.status, 200);
  assert.ok(login.data.token);
  const authorization = `Bearer ${login.data.token}`;
  const me = await api('/api/auth/me', { headers: { authorization } });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, 'alice@example.com');

  const logout = await api('/api/auth/logout', { method: 'POST', headers: { authorization } });
  assert.equal(logout.status, 204);
  const after = await api('/api/auth/me', { headers: { authorization } });
  assert.equal(after.status, 401);
});

test('task CRUD, progress and comments are server-authoritative', async () => {
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'password123' }
  });
  assert.equal(login.status, 200);
  const cookie = login.cookie;

  const projects = await api('/api/bootstrap', { cookie });
  const projectId = projects.data.projects[0].id;

  const created = await api(`/api/projects/${projectId}/tasks`, {
    method: 'POST',
    cookie,
    body: {
      title: '后端接口联调',
      description: '验证服务端进度与评论',
      priority: 'high',
      dueDate: new Date(Date.now() + 5 * 86400000).toISOString()
    }
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.task.status, 'todo');
  assert.equal(created.data.task.progress, 0);
  const taskId = created.data.task.id;

  const updated = await api(`/api/tasks/${taskId}`, {
    method: 'PATCH',
    cookie,
    body: { progress: 100 }
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.task.progress, 100);
  assert.equal(updated.data.task.status, 'done');

  const comment = await api(`/api/tasks/${taskId}/comments`, {
    method: 'POST',
    cookie,
    body: { text: '接口已联调完成' }
  });
  assert.equal(comment.status, 201);
  assert.equal(comment.data.comment.text, '接口已联调完成');

  const after = await api('/api/bootstrap', { cookie });
  const syncedTask = after.data.tasks.find((task) => task.id === taskId);
  assert.equal(syncedTask.comments.length, 1);
  assert.equal(syncedTask.progress, 100);

  const deleted = await api(`/api/tasks/${taskId}`, { method: 'DELETE', cookie });
  assert.equal(deleted.status, 204);
  const afterDelete = await api('/api/bootstrap', { cookie });
  assert.equal(afterDelete.data.tasks.some((task) => task.id === taskId), false);
});

test('snapshot sync supports ETag revalidation', async () => {
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'password123' }
  });
  const first = await api('/api/sync', { cookie: login.cookie });
  assert.equal(first.status, 200);
  assert.ok(first.etag);
  const second = await api('/api/sync', {
    cookie: login.cookie,
    headers: { 'if-none-match': first.etag }
  });
  assert.equal(second.status, 304);
});

test('score below 60 blocks creation on the server, invitation enables collaboration', async () => {
  const alice = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'password123' }
  });
  const bob = await api('/api/auth/register', {
    method: 'POST',
    body: { name: '测试乙', email: 'bob@example.com', password: 'password123' }
  });
  const aliceState = await api('/api/bootstrap', { cookie: alice.cookie });
  const projectId = aliceState.data.projects[0].id;

  const invite = await api(`/api/projects/${projectId}/members`, {
    method: 'POST',
    cookie: alice.cookie,
    body: { email: 'bob@example.com' }
  });
  assert.equal(invite.status, 200);
  assert.equal(invite.data.members.length, 2);

  const bobState = await api('/api/bootstrap', { cookie: bob.cookie });
  assert.equal(bobState.data.projects.length, 2);
  assert.ok(bobState.data.projects.some((project) => project.id === projectId));

  db.prepare('UPDATE users SET score = 50 WHERE id = ?').run(bob.data.user.id);
  const blocked = await api(`/api/projects/${projectId}/tasks`, {
    method: 'POST',
    cookie: bob.cookie,
    body: { title: '这个任务不应该被创建' }
  });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.error.code, 'forbidden');

  db.prepare('UPDATE users SET score = 80 WHERE id = ?').run(bob.data.user.id);
  const allowed = await api(`/api/projects/${projectId}/tasks`, {
    method: 'POST',
    cookie: bob.cookie,
    body: { title: '评分恢复后的任务' }
  });
  assert.equal(allowed.status, 201);
});

test('rating updates weighted score and cannot be repeated within 24h', async () => {
  const alice = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'password123' }
  });
  const state = await api('/api/bootstrap', { cookie: alice.cookie });
  const bob = state.data.users.find((user) => user.email === 'bob@example.com');
  assert.ok(bob);

  const result = await api(`/api/members/${bob.id}/ratings`, {
    method: 'POST',
    cookie: alice.cookie,
    body: { score: 90, comment: '交付稳定' }
  });
  assert.equal(result.status, 201);
  assert.equal(result.data.rating.score, 90);
  assert.ok(result.data.user.score >= 80);

  const again = await api(`/api/members/${bob.id}/ratings`, {
    method: 'POST',
    cookie: alice.cookie,
    body: { score: 10 }
  });
  assert.equal(again.status, 409);
});

test('CORS rejects unknown origins and allows the configured frontend', async () => {
  const blocked = await api('/api/health', { origin: 'https://evil.example' });
  assert.equal(blocked.status, 403);
  const allowed = await api('/api/health', { origin: 'http://localhost:5173' });
  assert.equal(allowed.status, 200);
});
