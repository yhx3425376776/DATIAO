/**
 * Seed the reference database with the same demo dataset used by the static
 * frontend. All demo accounts use the password: workmanage
 *
 *   node server/src/seed.js --reset
 */
import { rmSync } from 'node:fs';
import { config } from './config.js';
import { openDatabase, tableCount, transaction } from './db.js';
import { hashPassword } from './auth.js';

const reset = process.argv.includes('--reset');
const { seedData } = await import('../../assets/js/data.js');

if (reset && config.dbPath !== ':memory:') {
  for (const suffix of ['', '-wal', '-shm']) {
    try { rmSync(`${config.dbPath}${suffix}`, { force: true }); } catch { /* ignore */ }
  }
}

const db = openDatabase(config.dbPath);
if (!reset && tableCount(db, 'users') > 0) {
  console.log(`Database already seeded (${config.dbPath}). Use --reset to replace it.`);
  db.close();
  process.exit(0);
}

const data = seedData();
const passwordHash = await hashPassword('workmanage');
const taskProject = new Map(data.tasks.map((task) => [task.id, task.projectId]));

transaction(db, () => {
  db.exec(`
    DELETE FROM sessions;
    DELETE FROM ratings;
    DELETE FROM activities;
    DELETE FROM notifications;
    DELETE FROM comments;
    DELETE FROM subtasks;
    DELETE FROM milestones;
    DELETE FROM tasks;
    DELETE FROM project_members;
    DELETE FROM projects;
    DELETE FROM users;
  `);

  const insertUser = db.prepare(`
    INSERT INTO users
      (id, email, password_hash, name, initials, title, organization, student_id, phone,
       color, score, rating_count, bio, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const user of data.users) {
    insertUser.run(
      user.id, user.email, passwordHash, user.name, user.initials, user.title,
      user.organization, user.studentId, user.phone, user.color, user.score,
      user.ratingCount, user.bio, user.joinedAt, user.joinedAt
    );
  }

  const insertProject = db.prepare(`
    INSERT INTO projects
      (id, name, code, description, color, mark, status, owner_id, start_date, end_date,
       tags, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)
  `);
  const insertMember = db.prepare(`
    INSERT INTO project_members (project_id, user_id, role, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertMilestone = db.prepare(`
    INSERT INTO milestones (id, project_id, title, date, status, position, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const project of data.projects) {
    insertProject.run(
      project.id, project.name, project.code, project.description, project.color,
      project.mark, project.ownerId, project.startDate, project.endDate,
      JSON.stringify(project.tags || []), project.createdAt, project.createdAt
    );
    project.memberIds.forEach((userId) => {
      insertMember.run(
        project.id, userId, userId === project.ownerId ? 'owner' : 'member',
        project.createdAt, project.createdAt
      );
    });
    project.milestones.forEach((milestone, index) => {
      insertMilestone.run(
        `${project.id}_${milestone.id}`, project.id, milestone.title, milestone.date,
        milestone.status, index, milestone.date, milestone.date
      );
    });
  }

  const insertTask = db.prepare(`
    INSERT INTO tasks
      (id, project_id, title, description, status, priority, assignee_id, creator_id,
       start_date, due_date, progress, tags, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertSubtask = db.prepare(`
    INSERT INTO subtasks (id, task_id, title, done, position, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertComment = db.prepare(`
    INSERT INTO comments (id, task_id, user_id, text, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  for (const task of data.tasks) {
    insertTask.run(
      task.id, task.projectId, task.title, task.description, task.status, task.priority,
      task.assigneeId, task.creatorId, task.startDate, task.dueDate, task.progress,
      JSON.stringify(task.tags || []), task.createdAt, task.updatedAt
    );
    task.subtasks.forEach((subtask, index) => {
      insertSubtask.run(
        `${task.id}_${subtask.id}`, task.id, subtask.title, subtask.done ? 1 : 0,
        index, task.createdAt, task.updatedAt
      );
    });
    task.comments.forEach((comment) => {
      insertComment.run(
        `${task.id}_${comment.id}`, task.id, comment.userId, comment.text, comment.createdAt
      );
    });
  }

  const notificationUsers = {
    n1: 'u1', n2: 'u1', n3: 'u3', n4: 'u2', n5: 'u1', n6: 'u1'
  };
  const insertNotification = db.prepare(`
    INSERT INTO notifications
      (id, user_id, type, title, body, route, task_id, project_id, read_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const notification of data.notifications) {
    const createdAt = notification.createdAt;
    insertNotification.run(
      notification.id, notificationUsers[notification.id] || 'u1',
      notification.type, notification.title, notification.body, notification.route,
      notification.taskId || null, notification.projectId || null,
      notification.read ? createdAt : null, createdAt, createdAt
    );
  }

  const insertActivity = db.prepare(`
    INSERT INTO activities (id, project_id, task_id, user_id, type, text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const activity of data.activities) {
    insertActivity.run(
      activity.id, activity.taskId ? taskProject.get(activity.taskId) || null : null,
      activity.taskId || null, activity.userId, activity.type, activity.text, activity.createdAt
    );
  }

  const insertRating = db.prepare(`
    INSERT INTO ratings (id, from_user_id, to_user_id, project_id, score, comment, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const rating of data.ratings) {
    insertRating.run(
      rating.id, rating.fromUserId, rating.toUserId, 'p1', rating.score,
      rating.comment, rating.createdAt
    );
  }
});

console.log(`Seeded ${data.users.length} users, ${data.projects.length} projects and ${data.tasks.length} tasks.`);
console.log('Demo login: mayuheng@sspu.edu.cn / workmanage');
console.log('Low-score demo: liuzhiyuan@sspu.edu.cn / workmanage');
db.close();
