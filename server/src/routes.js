import {
  cleanupExpiredSessions,
  clearSessionCookie,
  createSessionToken,
  hashToken,
  sessionCookie,
  sessionUser,
  verifyPassword
} from './auth.js';
import {
  addActivity,
  addNotification,
  buildState,
  canCreateTask,
  createSessionRecord,
  createUserWithStarterProject,
  getProject,
  getMembership,
  getTask,
  getUser,
  getUserByEmail,
  newId,
  nowIso,
  projectMemberIds,
  rateMember,
  requireMembership,
  requireOwner,
  serializeUser
} from './domain.js';
import {
  clientIp,
  createRouter,
  badRequest,
  conflict,
  forbidden,
  notFound,
  readJson,
  sendJson,
  sendJsonEtag,
  sendNoContent,
  unauthorized,
  unprocessable
} from './http.js';
import { createRateLimiter } from './rate-limit.js';
import {
  boolean,
  email,
  has,
  integer,
  isoDate,
  oneOf,
  optionalText,
  password,
  tags,
  text
} from './validate.js';
import {
  publicComment,
  publicMembership,
  publicMilestone,
  publicProject,
  publicSubtask,
  publicTask
} from './serializers.js';

const STATUSES = ['todo', 'doing', 'review', 'done'];
const PRIORITIES = ['high', 'medium', 'low'];
const PROJECT_COLORS = ['#5468ff', '#16b6a4', '#ef9f37', '#8a7bf5', '#e96178'];

function placeholders(count) {
  return Array.from({ length: count }, () => '?').join(', ');
}

function taskWithChildren(db, task) {
  if (!task) return null;
  const subtasks = db.prepare(`
    SELECT * FROM subtasks WHERE task_id = ? ORDER BY position ASC, created_at ASC
  `).all(task.id).map(publicSubtask);
  const comments = db.prepare(`
    SELECT * FROM comments WHERE task_id = ? ORDER BY created_at ASC
  `).all(task.id).map((row) => publicComment(row, getUser(db, row.user_id)));
  return publicTask(task, subtasks, comments);
}

function projectWithMembers(db, projectId) {
  const project = getProject(db, projectId);
  if (!project) return null;
  const members = db.prepare(`
    SELECT * FROM project_members
    WHERE project_id = ? AND deleted_at IS NULL
    ORDER BY created_at ASC
  `).all(projectId).map(publicMembership).map((row) => ({
    userId: row.userId,
    role: row.role,
    joinedAt: row.joinedAt
  }));
  const milestones = db.prepare(`
    SELECT * FROM milestones WHERE project_id = ? ORDER BY position ASC, date ASC
  `).all(projectId).map(publicMilestone);
  return publicProject(project, members, milestones);
}

function touchProject(db, projectId) {
  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(nowIso(), projectId);
}

function validateAssignee(db, projectId, assigneeId) {
  if (assigneeId == null || assigneeId === '') return null;
  const membership = getMembership(db, projectId, assigneeId);
  if (!membership) throw unprocessable('负责人必须是项目成员', { field: 'assigneeId' });
  return assigneeId;
}

function parseProjectBody(body, { partial = false } = {}) {
  const result = {};
  if (!partial || has(body, 'name')) result.name = text(body.name, '项目名称', { min: 2, max: 80 });
  if (!partial || has(body, 'description')) result.description = optionalText(body.description, '项目简介', { max: 1000 }) ?? '';
  if (has(body, 'code')) {
    result.code = body.code == null || body.code === ''
      ? null
      : text(body.code, '项目编号', { min: 2, max: 40 });
  }
  if (has(body, 'color')) result.color = oneOf(body.color, '项目颜色', PROJECT_COLORS, PROJECT_COLORS[0]);
  if (has(body, 'startDate')) result.startDate = isoDate(body.startDate, '开始时间');
  if (has(body, 'endDate')) result.endDate = isoDate(body.endDate, '结束时间');
  if (has(body, 'tags')) result.tags = tags(body.tags);
  return result;
}

function parseTaskBody(body, { partial = false } = {}) {
  const result = {};
  if (!partial || has(body, 'title')) result.title = text(body.title, '任务标题', { min: 2, max: 140 });
  if (!partial || has(body, 'description')) result.description = optionalText(body.description, '任务说明', { max: 4000 }) ?? '';
  if (has(body, 'status')) result.status = oneOf(body.status, '任务状态', STATUSES);
  if (has(body, 'priority')) result.priority = oneOf(body.priority, '优先级', PRIORITIES, 'medium');
  if (has(body, 'assigneeId')) result.assigneeId = body.assigneeId || null;
  if (has(body, 'startDate')) result.startDate = isoDate(body.startDate, '开始时间');
  if (has(body, 'dueDate')) result.dueDate = isoDate(body.dueDate, '截止时间');
  if (has(body, 'progress')) result.progress = integer(body.progress, '进度', { min: 0, max: 100 });
  if (has(body, 'tags')) result.tags = tags(body.tags);
  return result;
}

export function createRoutes({ db, config, bus }) {
  const router = createRouter();
  const limiter = createRateLimiter();

  function auth(req) {
    const session = sessionUser(db, req);
    if (!session) throw unauthorized();
    return session;
  }

  function setSessionCookie(res, token) {
    res.setHeader('Set-Cookie', sessionCookie(token, {
      secure: config.secureCookie,
      maxAgeSeconds: config.sessionDays * 86400
    }));
  }

  function createSession(req, res, userId) {
    cleanupExpiredSessions(db);
    const token = createSessionToken();
    const record = createSessionRecord(db, userId, {
      token,
      tokenHash: hashToken(token),
      userAgent: String(req.headers['user-agent'] || '').slice(0, 240),
      ip: clientIp(req, config.trustProxy),
      sessionDays: config.sessionDays
    });
    setSessionCookie(res, token);
    return record;
  }

  function isTokenClient(req) {
    return String(req.headers['x-wm-client'] || '').toLowerCase() === 'api';
  }

  function authRateKey(req, emailValue = '') {
    return `auth:${clientIp(req, config.trustProxy)}:${String(emailValue).toLowerCase()}`;
  }

  function requireTaskAccess(req, taskId) {
    const user = auth(req).user;
    const task = getTask(db, taskId);
    if (!task) throw notFound('任务不存在');
    const membership = requireMembership(db, task.project_id, user.id);
    return { user, task, membership };
  }

  // ------------------------------------------------------------------------
  // Health
  // ------------------------------------------------------------------------

  router.add('GET', '/api/health', async ({ res }) => {
    const row = db.prepare('SELECT 1 AS ok').get();
    sendJson(res, 200, {
      ok: row?.ok === 1,
      service: 'workmanage-api',
      time: nowIso(),
      version: '1.0.0-reference'
    });
  });

  // ------------------------------------------------------------------------
  // Authentication
  // ------------------------------------------------------------------------

  router.add('POST', '/api/auth/register', async ({ req, res }) => {
    limiter.consume(`register:${clientIp(req, config.trustProxy)}`, 10, 60 * 60 * 1000);
    const body = await readJson(req, config.maxBodyBytes);
    const emailValue = email(body.email);
    const nameValue = text(body.name, '姓名', { min: 2, max: 32 });
    const passwordValue = password(body.password);

    const user = await createUserWithStarterProject(db, {
      email: emailValue,
      password: passwordValue,
      name: nameValue
    });
    const session = createSession(req, res, user.id);
    sendJson(res, 201, {
      user: serializeUser(db, user),
      ...(isTokenClient(req) ? { token: session.token, expiresAt: session.expiresAt } : {})
    });
  });

  router.add('POST', '/api/auth/login', async ({ req, res }) => {
    const body = await readJson(req, config.maxBodyBytes);
    const emailValue = email(body.email);
    const passwordValue = password(body.password);
    limiter.consume(authRateKey(req, emailValue), 8, 15 * 60 * 1000);

    const row = getUserByEmail(db, emailValue);
    const valid = row ? await verifyPassword(passwordValue, row.password_hash) : false;
    if (!valid) throw unauthorized('邮箱或密码不正确');

    const session = createSession(req, res, row.id);
    sendJson(res, 200, {
      user: serializeUser(db, row),
      ...(isTokenClient(req) ? { token: session.token, expiresAt: session.expiresAt } : {})
    });
  });

  router.add('POST', '/api/auth/logout', async ({ req, res }) => {
    const session = sessionUser(db, req);
    if (session) {
      db.prepare('DELETE FROM sessions WHERE id = ?').run(session.sessionId);
    }
    res.setHeader('Set-Cookie', clearSessionCookie({ secure: config.secureCookie }));
    sendNoContent(res);
  });

  router.add('GET', '/api/auth/me', async ({ req, res }) => {
    const { user } = auth(req);
    const projects = db.prepare(`
      SELECT p.id, p.name, p.code, m.role
      FROM projects p
      JOIN project_members m ON m.project_id = p.id
      WHERE m.user_id = ? AND m.deleted_at IS NULL AND p.deleted_at IS NULL
      ORDER BY p.created_at ASC
    `).all(user.id);
    sendJson(res, 200, { user: serializeUser(db, user), projects });
  });

  router.add('PATCH', '/api/me', async ({ req, res }) => {
    const { user } = auth(req);
    const body = await readJson(req, config.maxBodyBytes);
    const fields = [];
    const values = [];
    if (has(body, 'name')) {
      fields.push('name = ?');
      values.push(text(body.name, '姓名', { min: 2, max: 32 }));
    }
    if (has(body, 'title')) {
      fields.push('title = ?');
      values.push(text(body.title, '职位', { min: 1, max: 40 }));
    }
    if (has(body, 'bio')) {
      fields.push('bio = ?');
      values.push(optionalText(body.bio, '个人简介', { max: 300 }) ?? '');
    }
    if (has(body, 'organization')) {
      fields.push('organization = ?');
      values.push(optionalText(body.organization, '学院', { max: 80 }) ?? '');
    }
    if (has(body, 'phone')) {
      fields.push('phone = ?');
      values.push(optionalText(body.phone, '电话', { max: 30 }) ?? '');
    }
    if (!fields.length) throw badRequest('没有可更新的字段');
    fields.push('updated_at = ?');
    values.push(nowIso(), user.id);
    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    sendJson(res, 200, { user: serializeUser(db, getUser(db, user.id)) });
  });

  // ------------------------------------------------------------------------
  // Snapshot / sync / events
  // ------------------------------------------------------------------------

  function sendState(req, res, userId) {
    const state = buildState(db, userId);
    const payload = { ...state, serverTime: nowIso() };
    sendJsonEtag(req, res, payload, { etagPayload: state });
  }

  router.add('GET', '/api/bootstrap', async ({ req, res }) => {
    const { user } = auth(req);
    sendState(req, res, user.id);
  });

  router.add('GET', '/api/sync', async ({ req, res }) => {
    const { user } = auth(req);
    // The reference dataset is intentionally small. A full snapshot avoids
    // subtle merge bugs during the demo; the ETag makes repeat polling cheap.
    sendState(req, res, user.id);
  });

  router.add('GET', '/api/events', async ({ req, res }) => {
    const { user } = auth(req);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write('retry: 5000\n\n');
    res.write(`event: ready\ndata: ${JSON.stringify({ userId: user.id, time: nowIso() })}\n\n`);
    bus.add(user.id, res);
    req.on('close', () => bus.remove(user.id, res));
  });

  // ------------------------------------------------------------------------
  // Projects
  // ------------------------------------------------------------------------

  router.add('GET', '/api/projects', async ({ req, res }) => {
    const { user } = auth(req);
    const rows = db.prepare(`
      SELECT p.* FROM projects p
      JOIN project_members m ON m.project_id = p.id
      WHERE m.user_id = ? AND m.deleted_at IS NULL AND p.deleted_at IS NULL
      ORDER BY p.created_at ASC
    `).all(user.id);
    sendJson(res, 200, { projects: rows.map((row) => projectWithMembers(db, row.id)) });
  });

  router.add('POST', '/api/projects', async ({ req, res }) => {
    const { user } = auth(req);
    const body = await readJson(req, config.maxBodyBytes);
    const parsed = parseProjectBody(body);
    const id = newId('p');
    const timestamp = nowIso();
    const startDate = parsed.startDate || timestamp;
    const endDate = parsed.endDate || new Date(Date.now() + 60 * 86400000).toISOString();
    if (new Date(endDate) <= new Date(startDate)) {
      throw unprocessable('结束时间必须晚于开始时间', { field: 'endDate' });
    }
    const color = parsed.color || PROJECT_COLORS[Math.floor(Math.random() * PROJECT_COLORS.length)];
    const code = parsed.code || `WM-${new Date().getFullYear()}-${String(db.prepare('SELECT COUNT(*) AS c FROM projects').get().c + 1).padStart(3, '0')}`;

    db.exec('BEGIN IMMEDIATE;');
    try {
      db.prepare(`
        INSERT INTO projects
          (id, name, code, description, color, mark, status, owner_id, start_date, end_date,
           tags, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)
      `).run(
        id, parsed.name, code, parsed.description || '', color, parsed.name.slice(0, 1),
        user.id, startDate, endDate, JSON.stringify(parsed.tags || []), timestamp, timestamp
      );
      db.prepare(`
        INSERT INTO project_members (project_id, user_id, role, created_at, updated_at)
        VALUES (?, ?, 'owner', ?, ?)
      `).run(id, user.id, timestamp, timestamp);
      addActivity(db, {
        projectId: id, userId: user.id, type: 'create', text: `创建了项目「${parsed.name}」`
      });
      db.exec('COMMIT;');
    } catch (error) {
      try { db.exec('ROLLBACK;'); } catch { /* ignore */ }
      throw error;
    }
    sendJson(res, 201, { project: projectWithMembers(db, id) });
  });

  router.add('PATCH', '/api/projects/:id', async ({ req, res, params }) => {
    const { user } = auth(req);
    requireOwner(db, params.id, user.id);
    const body = await readJson(req, config.maxBodyBytes);
    const parsed = parseProjectBody(body, { partial: true });
    const fields = [];
    const values = [];
    if (has(parsed, 'name')) { fields.push('name = ?'); values.push(parsed.name); }
    if (has(parsed, 'description')) { fields.push('description = ?'); values.push(parsed.description); }
    if (has(parsed, 'code') && parsed.code) { fields.push('code = ?'); values.push(parsed.code); }
    if (has(parsed, 'color')) { fields.push('color = ?'); values.push(parsed.color); }
    if (has(parsed, 'startDate')) { fields.push('start_date = ?'); values.push(parsed.startDate); }
    if (has(parsed, 'endDate')) { fields.push('end_date = ?'); values.push(parsed.endDate); }
    if (has(parsed, 'tags')) { fields.push('tags = ?'); values.push(JSON.stringify(parsed.tags)); }
    if (!fields.length) throw badRequest('没有可更新的字段');
    fields.push('updated_at = ?');
    values.push(nowIso(), params.id);
    db.prepare(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    bus.publishProject(params.id, 'change', { type: 'project', id: params.id });
    sendJson(res, 200, { project: projectWithMembers(db, params.id) });
  });

  router.add('DELETE', '/api/projects/:id', async ({ req, res, params }) => {
    const { user } = auth(req);
    requireOwner(db, params.id, user.id);
    const timestamp = nowIso();
    db.prepare('UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ?')
      .run(timestamp, timestamp, params.id);
    addActivity(db, {
      projectId: params.id, userId: user.id, type: 'delete', text: '删除了项目'
    });
    bus.publishProject(params.id, 'change', { type: 'project', id: params.id, deleted: true });
    sendNoContent(res);
  });

  router.add('POST', '/api/projects/:id/members', async ({ req, res, params }) => {
    const { user } = auth(req);
    requireOwner(db, params.id, user.id);
    const body = await readJson(req, config.maxBodyBytes);
    const emailValue = email(body.email);
    const target = getUserByEmail(db, emailValue);
    if (!target) throw notFound('该邮箱尚未注册 WorkManage，请让对方先注册');
    if (target.id === user.id) throw conflict('你已经是项目负责人');
    const timestamp = nowIso();
    db.prepare(`
      INSERT INTO project_members (project_id, user_id, role, created_at, updated_at, deleted_at)
      VALUES (?, ?, 'member', ?, ?, NULL)
      ON CONFLICT(project_id, user_id) DO UPDATE SET
        deleted_at = NULL, updated_at = excluded.updated_at
    `).run(params.id, target.id, timestamp, timestamp);
    touchProject(db, params.id);
    addActivity(db, {
      projectId: params.id, userId: user.id, type: 'member', text: `邀请 ${target.name} 加入项目`
    });
    addNotification(db, {
      userId: target.id,
      type: 'task',
      title: '你被邀请加入一个课题',
      body: `${user.name} 邀请你加入项目。打开项目空间查看任务安排。`,
      route: `#/projects/${params.id}`,
      projectId: params.id
    });
    bus.publishProject(params.id, 'change', { type: 'member', id: target.id });
    bus.publishUser(target.id, 'change', { type: 'membership', projectId: params.id });
    sendJson(res, 200, {
      members: projectWithMembers(db, params.id).members,
      user: serializeUser(db, target)
    });
  });

  // ------------------------------------------------------------------------
  // Tasks
  // ------------------------------------------------------------------------

  router.add('POST', '/api/projects/:id/tasks', async ({ req, res, params }) => {
    const { user } = auth(req);
    const membership = requireMembership(db, params.id, user.id);
    if (!canCreateTask(user, membership)) {
      throw forbidden('综合评分低于 60 分，暂时无法创建任务');
    }
    const body = await readJson(req, config.maxBodyBytes);
    const parsed = parseTaskBody(body);
    const assigneeId = validateAssignee(db, params.id, body.assigneeId ?? user.id);
    const timestamp = nowIso();
    const id = newId('t');
    const startDate = parsed.startDate || timestamp;
    const dueDate = parsed.dueDate || new Date(Date.now() + 7 * 86400000).toISOString();
    if (new Date(dueDate) < new Date(startDate)) {
      throw unprocessable('截止时间不能早于开始时间', { field: 'dueDate' });
    }
    db.prepare(`
      INSERT INTO tasks
        (id, project_id, title, description, status, priority, assignee_id, creator_id,
         start_date, due_date, progress, tags, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'todo', ?, ?, ?, ?, ?, 0, ?, ?, ?)
    `).run(
      id, params.id, parsed.title, parsed.description || '', parsed.priority || 'medium',
      assigneeId, user.id, startDate, dueDate, JSON.stringify(parsed.tags || []),
      timestamp, timestamp
    );
    touchProject(db, params.id);
    addActivity(db, {
      projectId: params.id, taskId: id, userId: user.id, type: 'create', text: `创建了任务「${parsed.title}」`
    });
    if (assigneeId && assigneeId !== user.id) {
      addNotification(db, {
        userId: assigneeId,
        type: 'task',
        title: '你有一个新任务',
        body: `${user.name} 把「${parsed.title}」分配给了你。`,
        route: `#/tasks/${id}`,
        taskId: id,
        projectId: params.id
      });
    }
    bus.publishProject(params.id, 'change', { type: 'task', id });
    sendJson(res, 201, { task: taskWithChildren(db, getTask(db, id)) });
  });

  router.add('PATCH', '/api/tasks/:id', async ({ req, res, params }) => {
    const { user, task, membership } = requireTaskAccess(req, params.id);
    const body = await readJson(req, config.maxBodyBytes);
    const parsed = parseTaskBody(body, { partial: true });
    if (has(parsed, 'assigneeId')) {
      parsed.assigneeId = validateAssignee(db, task.project_id, parsed.assigneeId);
    }
    const fields = [];
    const values = [];
    if (has(parsed, 'title')) { fields.push('title = ?'); values.push(parsed.title); }
    if (has(parsed, 'description')) { fields.push('description = ?'); values.push(parsed.description); }
    if (has(parsed, 'status')) { fields.push('status = ?'); values.push(parsed.status); }
    if (has(parsed, 'priority')) { fields.push('priority = ?'); values.push(parsed.priority); }
    if (has(parsed, 'assigneeId')) { fields.push('assignee_id = ?'); values.push(parsed.assigneeId); }
    if (has(parsed, 'startDate')) { fields.push('start_date = ?'); values.push(parsed.startDate); }
    if (has(parsed, 'dueDate')) { fields.push('due_date = ?'); values.push(parsed.dueDate); }
    if (has(parsed, 'progress')) { fields.push('progress = ?'); values.push(parsed.progress); }
    if (has(parsed, 'tags')) { fields.push('tags = ?'); values.push(JSON.stringify(parsed.tags)); }

    let status = parsed.status ?? task.status;
    let progress = parsed.progress ?? task.progress;
    if (status === 'done') progress = 100;
    else if (status === 'todo' && !has(parsed, 'progress') && progress >= 100) progress = 0;
    else if (status === 'doing' && progress >= 100) progress = 95;
    if (progress >= 100) status = 'done';
    if (status === 'done' && progress < 100) progress = 100;
    if (has(parsed, 'status') || has(parsed, 'progress')) {
      if (!fields.some((field) => field.startsWith('status'))) { fields.push('status = ?'); values.push(status); }
      if (!fields.some((field) => field.startsWith('progress'))) { fields.push('progress = ?'); values.push(progress); }
    }
    if (!fields.length) throw badRequest('没有可更新的字段');
    fields.push('updated_at = ?');
    values.push(nowIso(), params.id);
    db.prepare(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    touchProject(db, task.project_id);
    addActivity(db, {
      projectId: task.project_id, taskId: task.id, userId: user.id, type: 'edit',
      text: `更新了任务「${task.title}」`
    });
    if (has(parsed, 'assigneeId') && parsed.assigneeId && parsed.assigneeId !== task.assignee_id) {
      addNotification(db, {
        userId: parsed.assigneeId,
        type: 'task',
        title: '任务负责人已变更',
        body: `「${task.title}」现在由你负责。`,
        route: `#/tasks/${task.id}`,
        taskId: task.id,
        projectId: task.project_id
      });
    }
    bus.publishProject(task.project_id, 'change', { type: 'task', id: task.id });
    sendJson(res, 200, { task: taskWithChildren(db, getTask(db, params.id)) });
  });

  router.add('DELETE', '/api/tasks/:id', async ({ req, res, params }) => {
    const { user, task, membership } = requireTaskAccess(req, params.id);
    if (task.creator_id !== user.id && membership.role !== 'owner') {
      throw forbidden('只有任务创建人或项目负责人可以删除任务');
    }
    const timestamp = nowIso();
    db.prepare('UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ?')
      .run(timestamp, timestamp, params.id);
    touchProject(db, task.project_id);
    addActivity(db, {
      projectId: task.project_id, taskId: task.id, userId: user.id, type: 'delete',
      text: `删除了任务「${task.title}」`
    });
    bus.publishProject(task.project_id, 'change', { type: 'task', id: task.id, deleted: true });
    sendNoContent(res);
  });

  router.add('POST', '/api/tasks/:id/comments', async ({ req, res, params }) => {
    const { user, task } = requireTaskAccess(req, params.id);
    const body = await readJson(req, config.maxBodyBytes);
    const value = text(body.text, '评论内容', { min: 1, max: 2000 });
    const id = newId('c');
    const createdAt = nowIso();
    db.prepare(`
      INSERT INTO comments (id, task_id, user_id, text, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, task.id, user.id, value, createdAt);
    db.prepare('UPDATE tasks SET updated_at = ? WHERE id = ?').run(createdAt, task.id);
    touchProject(db, task.project_id);
    addActivity(db, {
      projectId: task.project_id, taskId: task.id, userId: user.id, type: 'comment',
      text: `在「${task.title}」下添加了评论`
    });
    if (task.assignee_id && task.assignee_id !== user.id) {
      addNotification(db, {
        userId: task.assignee_id,
        type: 'comment',
        title: `${user.name} 评论了你负责的任务`,
        body: `「${task.title}」：${value.slice(0, 80)}`,
        route: `#/tasks/${task.id}`,
        taskId: task.id,
        projectId: task.project_id
      });
    }
    bus.publishProject(task.project_id, 'change', { type: 'comment', id: task.id });
    const row = db.prepare('SELECT * FROM comments WHERE id = ?').get(id);
    sendJson(res, 201, { comment: publicComment(row, user) });
  });

  router.add('POST', '/api/tasks/:id/subtasks', async ({ req, res, params }) => {
    const { user, task } = requireTaskAccess(req, params.id);
    const body = await readJson(req, config.maxBodyBytes);
    const title = text(body.title, '子任务标题', { min: 1, max: 160 });
    const position = Number(db.prepare('SELECT COUNT(*) AS c FROM subtasks WHERE task_id = ?').get(task.id).c);
    const id = newId('st');
    const timestamp = nowIso();
    db.prepare(`
      INSERT INTO subtasks (id, task_id, title, done, position, created_at, updated_at)
      VALUES (?, ?, ?, 0, ?, ?, ?)
    `).run(id, task.id, title, position, timestamp, timestamp);
    addActivity(db, {
      projectId: task.project_id, taskId: task.id, userId: user.id, type: 'edit',
      text: `为「${task.title}」添加了子任务`
    });
    bus.publishProject(task.project_id, 'change', { type: 'task', id: task.id });
    sendJson(res, 201, { subtask: publicSubtask(db.prepare('SELECT * FROM subtasks WHERE id = ?').get(id)) });
  });

  router.add('PATCH', '/api/tasks/:id/subtasks/:subtaskId', async ({ req, res, params }) => {
    const { user, task } = requireTaskAccess(req, params.id);
    const subtask = db.prepare('SELECT * FROM subtasks WHERE id = ? AND task_id = ?')
      .get(params.subtaskId, task.id);
    if (!subtask) throw notFound('子任务不存在');
    const body = await readJson(req, config.maxBodyBytes);
    const fields = [];
    const values = [];
    if (has(body, 'title')) { fields.push('title = ?'); values.push(text(body.title, '子任务标题', { min: 1, max: 160 })); }
    if (has(body, 'done')) { fields.push('done = ?'); values.push(boolean(body.done, 'done') ? 1 : 0); }
    if (!fields.length) throw badRequest('没有可更新的字段');
    fields.push('updated_at = ?');
    values.push(nowIso(), subtask.id);
    db.prepare(`UPDATE subtasks SET ${fields.join(', ')} WHERE id = ?`).run(...values);

    const all = db.prepare('SELECT done FROM subtasks WHERE task_id = ?').all(task.id);
    const done = all.filter((row) => row.done === 1).length;
    const progress = all.length ? Math.round((done / all.length) * 100) : task.progress;
    const status = progress >= 100 ? 'done' : task.status === 'done' ? 'doing' : task.status;
    db.prepare('UPDATE tasks SET progress = ?, status = ?, updated_at = ? WHERE id = ?')
      .run(progress, status, nowIso(), task.id);
    touchProject(db, task.project_id);
    addActivity(db, {
      projectId: task.project_id, taskId: task.id, userId: user.id, type: 'check',
      text: `更新了「${task.title}」的子任务`
    });
    bus.publishProject(task.project_id, 'change', { type: 'task', id: task.id });
    sendJson(res, 200, {
      subtask: publicSubtask(db.prepare('SELECT * FROM subtasks WHERE id = ?').get(subtask.id)),
      task: taskWithChildren(db, getTask(db, task.id))
    });
  });

  // ------------------------------------------------------------------------
  // Ratings & notifications
  // ------------------------------------------------------------------------

  router.add('POST', '/api/members/:id/ratings', async ({ req, res, params }) => {
    const { user } = auth(req);
    limiter.consume(`rating:${user.id}`, 20, 24 * 60 * 60 * 1000);
    const body = await readJson(req, config.maxBodyBytes);
    const score = integer(body.score, '评分', { min: 0, max: 100 });
    const comment = body.comment == null ? '' : text(body.comment, '评语', { min: 0, max: 200 });
    const projectId = body.projectId ? text(body.projectId, '项目 ID', { min: 1, max: 80 }) : null;
    const result = rateMember(db, {
      fromUser: user,
      targetId: params.id,
      projectId,
      score,
      comment
    });
    if (result.rating.projectId) {
      bus.publishProject(result.rating.projectId, 'change', { type: 'rating', id: result.user.id });
    }
    bus.publishUser(params.id, 'change', { type: 'rating', id: result.user.id });
    sendJson(res, 201, result);
  });

  router.add('POST', '/api/notifications/:id/read', async ({ req, res, params }) => {
    const { user } = auth(req);
    const row = db.prepare('SELECT * FROM notifications WHERE id = ? AND user_id = ?')
      .get(params.id, user.id);
    if (!row) throw notFound('消息不存在');
    const timestamp = nowIso();
    db.prepare('UPDATE notifications SET read_at = ?, updated_at = ? WHERE id = ?')
      .run(timestamp, timestamp, params.id);
    bus.publishUser(user.id, 'change', { type: 'notification', id: params.id });
    sendNoContent(res);
  });

  router.add('POST', '/api/notifications/read-all', async ({ req, res }) => {
    const { user } = auth(req);
    const timestamp = nowIso();
    db.prepare('UPDATE notifications SET read_at = ?, updated_at = ? WHERE user_id = ? AND read_at IS NULL')
      .run(timestamp, timestamp, user.id);
    bus.publishUser(user.id, 'change', { type: 'notification', id: 'all' });
    sendNoContent(res);
  });

  return { router, limiter };
}
