import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { hashPassword } from './auth.js';
import { transaction } from './db.js';
import { conflict, forbidden, notFound, unprocessable } from './http.js';
import {
  publicActivity,
  publicComment,
  publicMembership,
  publicMilestone,
  publicNotification,
  publicProject,
  publicRating,
  publicSubtask,
  publicTask,
  publicUser
} from './serializers.js';

export const SCORE_THRESHOLD = 60;

export function nowIso() {
  return new Date().toISOString();
}

export function newId(prefix) {
  return `${prefix}_${randomBytes(9).toString('base64url')}`;
}

function placeholders(count) {
  return Array.from({ length: count }, () => '?').join(', ');
}

export function getUser(db, id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

export function getUserByEmail(db, email) {
  return db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email);
}

export function getProject(db, id) {
  return db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(id);
}

export function getTask(db, id) {
  return db.prepare('SELECT * FROM tasks WHERE id = ? AND deleted_at IS NULL').get(id);
}

export function getMembership(db, projectId, userId) {
  return db.prepare(`
    SELECT * FROM project_members
    WHERE project_id = ? AND user_id = ? AND deleted_at IS NULL
  `).get(projectId, userId);
}

export function requireMembership(db, projectId, userId) {
  const membership = getMembership(db, projectId, userId);
  if (!membership) throw notFound('项目不存在或你没有访问权限');
  return membership;
}

export function requireOwner(db, projectId, userId) {
  const membership = requireMembership(db, projectId, userId);
  if (membership.role !== 'owner') throw forbidden('仅项目负责人可以执行该操作');
  return membership;
}

export function projectMemberIds(db, projectId) {
  return db.prepare(`
    SELECT user_id FROM project_members
    WHERE project_id = ? AND deleted_at IS NULL
  `).all(projectId).map((row) => row.user_id);
}

export function canCreateTask(user, membership) {
  return membership.role === 'owner' || Number(user.score) >= SCORE_THRESHOLD;
}

export function addActivity(db, { projectId = null, taskId = null, userId, type, text }) {
  const id = newId('a');
  const createdAt = nowIso();
  db.prepare(`
    INSERT INTO activities (id, project_id, task_id, user_id, type, text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, projectId, taskId, userId, type, text, createdAt);
  return id;
}

export function addNotification(db, {
  userId, type = 'system', title, body = '', route = '#/dashboard', taskId = null, projectId = null
}) {
  const id = newId('n');
  const createdAt = nowIso();
  db.prepare(`
    INSERT INTO notifications
      (id, user_id, type, title, body, route, task_id, project_id, read_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
  `).run(id, userId, type, title, body, route, taskId, projectId, createdAt, createdAt);
  return id;
}

function userRole(db, userId) {
  const row = db.prepare(`
    SELECT COUNT(*) AS count FROM projects p
    JOIN project_members m ON m.project_id = p.id
    WHERE p.owner_id = ? AND p.deleted_at IS NULL AND m.user_id = p.owner_id AND m.deleted_at IS NULL
  `).get(userId);
  return Number(row?.count || 0) > 0 ? 'owner' : 'member';
}

export function serializeUser(db, row) {
  if (!row) return null;
  return { ...publicUser(row), role: userRole(db, row.id) };
}

export function createSessionRecord(db, userId, { userAgent = '', ip = '', sessionDays = 30, token, tokenHash }) {
  const id = newId('s');
  const createdAt = nowIso();
  const expiresAt = new Date(Date.now() + sessionDays * 86400000).toISOString();
  db.prepare(`
    INSERT INTO sessions (id, token_hash, user_id, expires_at, created_at, last_seen_at, user_agent, ip)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, tokenHash, userId, expiresAt, createdAt, createdAt, userAgent, ip);
  return { id, token, expiresAt };
}

export async function createUserWithStarterProject(db, { email, password, name }) {
  const passwordHash = await hashPassword(password);
  return transaction(db, () => {
    if (getUserByEmail(db, email)) {
      throw conflict('该邮箱已注册，请直接登录');
    }
    const id = newId('u');
    const timestamp = nowIso();
    const initials = name.slice(-1);
    const colors = ['#5468ff', '#16b6a4', '#ef9f37', '#8a7bf5', '#e96178'];
    const color = colors[randomInt(colors.length)];
    db.prepare(`
      INSERT INTO users
        (id, email, password_hash, name, initials, title, organization, student_id, phone, color,
         score, rating_count, bio, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, email, passwordHash, name, initials, '新加入成员', '计算机与信息工程学院',
      '—', '—', color, 75, 1, '通过注册入口加入 WorkManage，准备开始第一个课题。',
      timestamp, timestamp
    );

    const projectId = newId('p');
    const year = new Date().getFullYear();
    const code = `WM-${year}-${String(randomInt(1, 999)).padStart(3, '0')}`;
    const startDate = timestamp;
    const endDate = new Date(Date.now() + 60 * 86400000).toISOString();
    db.prepare(`
      INSERT INTO projects
        (id, name, code, description, color, mark, status, owner_id, start_date, end_date, tags,
         created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)
    `).run(
      projectId, '我的第一个课题', code,
      '这是你的第一个 WorkManage 课题。先明确目标，再把下一步拆成可推进的任务。',
      color, '研', id, startDate, endDate, JSON.stringify(['入门课题']),
      timestamp, timestamp
    );
    db.prepare(`
      INSERT INTO project_members (project_id, user_id, role, created_at, updated_at)
      VALUES (?, ?, 'owner', ?, ?)
    `).run(projectId, id, timestamp, timestamp);
    db.prepare(`
      INSERT INTO milestones (id, project_id, title, date, status, position, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'current', 0, ?, ?)
    `).run(newId('m'), projectId, '完成课题初始化', new Date(Date.now() + 7 * 86400000).toISOString(), timestamp, timestamp);

    const starterTasks = [
      ['完善课题目标与交付物', '写清楚这个课题要解决什么问题、最终交付什么，以及本阶段的验收标准。', 10, 7, 'high'],
      ['邀请一位课题组成员', '在项目成员里输入对方注册邮箱，邀请他加入课题。', 0, 3, 'medium'],
      ['记录第一次进度更新', '拖动任务进度或发表一条评论，体验进度同步与团队动态。', 0, 1, 'low']
    ];
    starterTasks.forEach(([title, description, progress, dueDays, priority], index) => {
      const taskId = newId('t');
      const dueDate = new Date(Date.now() + dueDays * 86400000).toISOString();
      db.prepare(`
        INSERT INTO tasks
          (id, project_id, title, description, status, priority, assignee_id, creator_id,
           start_date, due_date, progress, tags, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        taskId, projectId, title, description, progress > 0 ? 'doing' : 'todo', priority,
        id, id, timestamp, dueDate, progress, JSON.stringify(index === 0 ? ['起步'] : []),
        timestamp, timestamp
      );
      if (index === 0) {
        db.prepare(`
          INSERT INTO subtasks (id, task_id, title, done, position, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(newId('st'), taskId, '写出 3 条可验收的交付标准', 0, 0, timestamp, timestamp);
      }
    });

    addActivity(db, {
      projectId, userId: id, type: 'create', text: `创建了项目「我的第一个课题」`
    });
    addNotification(db, {
      userId: id,
      type: 'system',
      title: '欢迎来到 WorkManage',
      body: '你的课题已经创建完成。先完善目标，再邀请一位成员，开始第一次协作。',
      route: `#/projects/${projectId}`
    });

    return getUser(db, id);
  });
}

function commentsForTasks(db, taskIds, userMap) {
  if (!taskIds.length) return new Map();
  const rows = db.prepare(`
    SELECT * FROM comments
    WHERE task_id IN (${placeholders(taskIds.length)})
    ORDER BY created_at ASC
  `).all(...taskIds);
  const result = new Map();
  for (const row of rows) {
    const list = result.get(row.task_id) || [];
    list.push(publicComment(row, userMap.get(row.user_id)));
    result.set(row.task_id, list);
  }
  return result;
}

function subtasksForTasks(db, taskIds) {
  if (!taskIds.length) return new Map();
  const rows = db.prepare(`
    SELECT * FROM subtasks
    WHERE task_id IN (${placeholders(taskIds.length)})
    ORDER BY position ASC, created_at ASC
  `).all(...taskIds);
  const result = new Map();
  for (const row of rows) {
    const list = result.get(row.task_id) || [];
    list.push(publicSubtask(row));
    result.set(row.task_id, list);
  }
  return result;
}

/**
 * Full state for the signed-in user. The prototype dataset is small, so this
 * is intentionally one coherent snapshot rather than a fragile delta merge.
 * `GET /api/sync` uses the same snapshot with an ETag for cheap polling.
 */
export function buildState(db, userId) {
  const user = getUser(db, userId);
  if (!user) throw notFound('用户不存在');

  const projectRows = db.prepare(`
    SELECT p.* FROM projects p
    JOIN project_members m ON m.project_id = p.id
    WHERE m.user_id = ? AND m.deleted_at IS NULL AND p.deleted_at IS NULL
    ORDER BY p.created_at ASC
  `).all(userId);
  const projectIds = projectRows.map((project) => project.id);

  const membershipRows = projectIds.length
    ? db.prepare(`
        SELECT * FROM project_members
        WHERE project_id IN (${placeholders(projectIds.length)}) AND deleted_at IS NULL
      `).all(...projectIds)
    : [];

  const userIds = new Set([userId, ...membershipRows.map((row) => row.user_id)]);
  const userRows = userIds.size
    ? db.prepare(`SELECT * FROM users WHERE id IN (${placeholders(userIds.size)})`).all(...userIds)
    : [];
  const userMap = new Map(userRows.map((row) => [row.id, row]));

  const taskRows = projectIds.length
    ? db.prepare(`
        SELECT * FROM tasks
        WHERE project_id IN (${placeholders(projectIds.length)}) AND deleted_at IS NULL
        ORDER BY created_at ASC
      `).all(...projectIds)
    : [];
  const taskIds = taskRows.map((task) => task.id);
  const subtasks = subtasksForTasks(db, taskIds);
  const comments = commentsForTasks(db, taskIds, userMap);

  const milestoneRows = projectIds.length
    ? db.prepare(`
        SELECT * FROM milestones
        WHERE project_id IN (${placeholders(projectIds.length)})
        ORDER BY position ASC, date ASC
      `).all(...projectIds)
    : [];
  const milestoneMap = new Map();
  for (const row of milestoneRows) {
    const list = milestoneMap.get(row.project_id) || [];
    list.push(publicMilestone(row));
    milestoneMap.set(row.project_id, list);
  }

  const membershipMap = new Map();
  for (const row of membershipRows) {
    const list = membershipMap.get(row.project_id) || [];
    list.push(publicMembership(row));
    membershipMap.set(row.project_id, list);
  }

  const projects = projectRows.map((project) => publicProject(
    project,
    (membershipMap.get(project.id) || []).map((membership) => ({
      userId: membership.userId,
      role: membership.role,
      joinedAt: membership.joinedAt
    })),
    milestoneMap.get(project.id) || []
  ));

  const tasks = taskRows.map((task) => publicTask(
    task,
    subtasks.get(task.id) || [],
    comments.get(task.id) || []
  ));

  const notifications = db.prepare(`
    SELECT * FROM notifications
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 60
  `).all(userId).map(publicNotification);

  const activities = projectIds.length
    ? db.prepare(`
        SELECT * FROM activities
        WHERE project_id IN (${placeholders(projectIds.length)})
        ORDER BY created_at DESC
        LIMIT 100
      `).all(...projectIds).map((row) => publicActivity(row, userMap.get(row.user_id)))
    : [];

  const teamIds = [...userIds];
  const ratings = teamIds.length
    ? db.prepare(`
        SELECT * FROM ratings
        WHERE to_user_id IN (${placeholders(teamIds.length)})
        ORDER BY created_at DESC
        LIMIT 200
      `).all(...teamIds).map((row) => publicRating(row, userMap.get(row.from_user_id)))
    : [];

  return {
    user: serializeUser(db, user),
    users: userRows.map((row) => serializeUser(db, row)),
    projects,
    tasks,
    notifications,
    activities,
    ratings
  };
}

export function registerActivityAndNotifyTask(db, task, actor, { title, body, type = 'task' }) {
  if (task.assignee_id && task.assignee_id !== actor.id) {
    addNotification(db, {
      userId: task.assignee_id,
      type,
      title,
      body,
      route: `#/tasks/${task.id}`,
      taskId: task.id,
      projectId: task.project_id
    });
  }
}

export function rateMember(db, { fromUser, targetId, projectId = null, score, comment = '' }) {
  const target = getUser(db, targetId);
  if (!target) throw notFound('成员不存在');
  if (target.id === fromUser.id) throw unprocessable('不能给自己评分');

  let membership = null;
  if (projectId) {
    membership = requireMembership(db, projectId, fromUser.id);
    requireMembership(db, projectId, target.id);
  } else {
    membership = db.prepare(`
      SELECT m1.project_id AS project_id
      FROM project_members m1
      JOIN project_members m2 ON m2.project_id = m1.project_id
      JOIN projects p ON p.id = m1.project_id
      WHERE m1.user_id = ? AND m2.user_id = ?
        AND m1.deleted_at IS NULL AND m2.deleted_at IS NULL AND p.deleted_at IS NULL
      LIMIT 1
    `).get(fromUser.id, target.id);
    if (!membership) throw forbidden('你们还没有共同项目，暂时无法评分');
  }

  const recent = db.prepare(`
    SELECT * FROM ratings
    WHERE from_user_id = ? AND to_user_id = ? AND created_at > ?
    LIMIT 1
  `).get(fromUser.id, target.id, new Date(Date.now() - 24 * 3600 * 1000).toISOString());
  if (recent) throw conflict('24 小时内已经给该成员评过分');

  return transaction(db, () => {
    const ratingId = newId('r');
    const createdAt = nowIso();
    db.prepare(`
      INSERT INTO ratings (id, from_user_id, to_user_id, project_id, score, comment, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(ratingId, fromUser.id, target.id, membership.project_id, score, comment, createdAt);

    const newCount = Number(target.rating_count) + 1;
    const newScore = Math.max(0, Math.min(100, Math.round(
      (Number(target.score) * Number(target.rating_count) + score) / newCount
    )));
    db.prepare('UPDATE users SET score = ?, rating_count = ?, updated_at = ? WHERE id = ?')
      .run(newScore, newCount, createdAt, target.id);

    addActivity(db, {
      projectId: membership.project_id,
      userId: fromUser.id,
      type: 'score',
      text: `给 ${target.name} 评分 ${score} 分，综合评分变为 ${newScore} 分`
    });
    addNotification(db, {
      userId: target.id,
      type: 'score',
      title: '成员评分已更新',
      body: `${fromUser.name} 给你评分 ${score} 分，当前综合评分 ${newScore} 分。`,
      route: '#/members',
      projectId: membership.project_id
    });

    const updated = getUser(db, target.id);
    const rating = db.prepare('SELECT * FROM ratings WHERE id = ?').get(ratingId);
    return {
      user: serializeUser(db, updated),
      rating: publicRating(rating, fromUser),
      restored: Number(target.score) < SCORE_THRESHOLD && newScore >= SCORE_THRESHOLD
    };
  });
}
