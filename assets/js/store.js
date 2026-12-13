import {
  DATA_VERSION,
  STORAGE_KEY,
  SCORE_THRESHOLD,
  PROJECT_COLORS,
  seedData,
  startOfDay
} from './data.js';

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedData();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== DATA_VERSION) return seedData();
    return parsed;
  } catch (error) {
    console.warn('WorkManage: failed to read local data, using a fresh demo.', error);
    return seedData();
  }
}

export function getState() {
  return state;
}

export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('WorkManage: failed to persist local data.', error);
  }
}

export function resetDemo() {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* noop */ }
  state = seedData();
  save();
}

export function currentUser() {
  return state.users.find((user) => user.id === state.currentUserId) || null;
}

export function getUser(id) {
  return state.users.find((user) => user.id === id) || null;
}

export function getProject(id) {
  return state.projects.find((project) => project.id === id) || null;
}

export function getTask(id) {
  return state.tasks.find((task) => task.id === id) || null;
}

export function login(userId) {
  if (!getUser(userId)) return null;
  state.currentUserId = userId;
  save();
  return currentUser();
}

export function logout() {
  state.currentUserId = null;
  save();
}

export function register({ name, email, password }) {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanName.length < 2) throw new Error('请输入至少 2 个字符的姓名');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('请输入有效的邮箱地址');
  if (String(password || '').length < 6) throw new Error('密码至少需要 6 位');
  if (state.users.some((user) => user.email.toLowerCase() === cleanEmail)) throw new Error('该邮箱已注册，请直接登录');

  const palette = ['#2f80ed', '#e96178', '#8a7bf5', '#ef9f37', '#16b6a4'];
  const user = {
    id: `u${Date.now()}`,
    name: cleanName,
    initials: cleanName.slice(-1),
    role: 'member',
    title: '新加入成员',
    organization: '计算机与信息工程学院',
    studentId: '—',
    email: cleanEmail,
    phone: '—',
    color: palette[state.users.length % palette.length],
    score: 75,
    ratingCount: 1,
    bio: '通过测试版注册入口加入课题组，等待负责人分配第一个任务。',
    joinedAt: new Date().toISOString()
  };
  state.users.push(user);
  state.currentUserId = user.id;
  addActivity('create', user.id, `${user.name} 注册并加入了课题组`, null);
  addNotification({
    type: 'system',
    title: '欢迎加入 WorkManage 测试版',
    body: '你的初始评分为 75 分，可以创建任务；所有演示数据仅保存在当前浏览器。',
    route: '#/dashboard'
  });
  save();
  return user;
}

export function canCreateTask(user = currentUser()) {
  if (!user) return false;
  return user.role === 'owner' || Number(user.score) >= SCORE_THRESHOLD;
}

export function projectTasks(projectId) {
  return state.tasks.filter((task) => task.projectId === projectId);
}

export function projectProgress(projectId) {
  const tasks = projectTasks(projectId);
  if (!tasks.length) return 0;
  return Math.round(tasks.reduce((sum, task) => sum + Number(task.progress || 0), 0) / tasks.length);
}

export function projectStats(projectId) {
  const tasks = projectTasks(projectId);
  const done = tasks.filter((task) => task.status === 'done').length;
  const overdue = tasks.filter((task) => task.status !== 'done' && new Date(task.dueDate) < startOfDay()).length;
  return {
    total: tasks.length,
    done,
    active: tasks.filter((task) => task.status === 'doing' || task.status === 'review').length,
    overdue,
    progress: projectProgress(projectId)
  };
}

export function userTasks(userId) {
  return state.tasks.filter((task) => task.assigneeId === userId);
}

export function userStats(userId) {
  const tasks = userTasks(userId);
  const done = tasks.filter((task) => task.status === 'done').length;
  const active = tasks.filter((task) => task.status !== 'done').length;
  const avg = tasks.length
    ? Math.round(tasks.reduce((sum, task) => sum + Number(task.progress || 0), 0) / tasks.length)
    : 0;
  return { total: tasks.length, done, active, avg };
}

export function unreadCount() {
  return state.notifications.filter((item) => !item.read).length;
}

export function setSetting(key, value) {
  state.settings[key] = value;
  save();
}

function uid(prefix) {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

function addActivity(type, userId, text, taskId = null, projectId = null) {
  state.activities.unshift({
    id: uid('a'),
    type,
    userId,
    taskId,
    projectId,
    text,
    createdAt: new Date().toISOString()
  });
  state.activities = state.activities.slice(0, 80);
}

export function addNotification({ type = 'system', title, body, route = '#/dashboard', taskId = null, projectId = null, memberId = null }) {
  state.notifications.unshift({
    id: uid('n'),
    type,
    title,
    body,
    route,
    taskId,
    projectId,
    memberId,
    createdAt: new Date().toISOString(),
    read: false
  });
  state.notifications = state.notifications.slice(0, 40);
}

export function markRead(notificationId) {
  const item = state.notifications.find((notice) => notice.id === notificationId);
  if (item) {
    item.read = true;
    save();
  }
}

export function markAllRead() {
  state.notifications.forEach((item) => { item.read = true; });
  save();
}

export function addComment(taskId, text) {
  const task = getTask(taskId);
  const user = currentUser();
  if (!task || !user) return null;
  const clean = String(text || '').trim();
  if (!clean) return null;
  task.comments.push({
    id: uid('c'),
    userId: user.id,
    text: clean,
    createdAt: new Date().toISOString()
  });
  task.updatedAt = new Date().toISOString();
  addActivity('comment', user.id, `在「${task.title}」下添加了评论`, task.id, task.projectId);
  if (task.assigneeId !== user.id) {
    addNotification({
      type: 'comment',
      title: `${user.name} 评论了你负责的任务`,
      body: `「${task.title}」：${clean.slice(0, 72)}${clean.length > 72 ? '…' : ''}`,
      route: `#/tasks/${task.id}`,
      taskId: task.id
    });
  }
  save();
  return task;
}

export function toggleSubtask(taskId, subtaskId) {
  const task = getTask(taskId);
  if (!task) return null;
  const item = task.subtasks.find((subtask) => subtask.id === subtaskId);
  if (!item) return null;
  item.done = !item.done;

  if (task.subtasks.length) {
    const done = task.subtasks.filter((subtask) => subtask.done).length;
    task.progress = Math.round((done / task.subtasks.length) * 100);
    if (task.progress >= 100) task.status = 'done';
    else if (task.status === 'done') task.status = 'doing';
  }
  task.updatedAt = new Date().toISOString();
  addActivity('check', currentUser().id, `${item.done ? '完成了' : '重新打开了'}「${task.title}」的子任务`, task.id, task.projectId);
  save();
  return task;
}

export function setProgress(taskId, progress) {
  const task = getTask(taskId);
  if (!task) return null;
  const value = Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
  task.progress = value;
  if (value >= 100) task.status = 'done';
  else if (task.status === 'done') task.status = 'doing';
  task.updatedAt = new Date().toISOString();
  addActivity('progress', currentUser().id, `把「${task.title}」进度更新为 ${value}%`, task.id, task.projectId);
  save();
  return task;
}

export function setTaskStatus(taskId, status) {
  const task = getTask(taskId);
  if (!task || !['todo', 'doing', 'review', 'done'].includes(status)) return null;
  if (task.status === status) return task;
  const before = task.status;
  task.status = status;
  if (status === 'done') task.progress = 100;
  if (status === 'todo' && task.progress >= 100) task.progress = 0;
  if (status === 'doing' && task.progress >= 100) task.progress = 95;
  task.updatedAt = new Date().toISOString();
  const labels = { todo: '待开始', doing: '进行中', review: '待审核', done: '已完成' };
  addActivity('status', currentUser().id, `将「${task.title}」从${labels[before]}调整为${labels[status]}`, task.id, task.projectId);
  save();
  return task;
}

export function createTask(input) {
  const user = currentUser();
  if (!user) throw new Error('请先登录');
  if (!canCreateTask(user)) throw new Error('你的评分低于 60 分，暂时无法创建任务');
  const title = String(input.title || '').trim();
  if (title.length < 2) throw new Error('任务标题至少需要 2 个字符');
  const project = getProject(input.projectId);
  if (!project) throw new Error('请选择所属项目');
  const assignee = getUser(input.assigneeId);
  if (!assignee) throw new Error('请选择负责人');

  const now = new Date().toISOString();
  const task = {
    id: uid('t'),
    projectId: project.id,
    title,
    description: String(input.description || '').trim(),
    status: 'todo',
    priority: ['high', 'medium', 'low'].includes(input.priority) ? input.priority : 'medium',
    assigneeId: assignee.id,
    creatorId: user.id,
    startDate: input.startDate || now,
    dueDate: input.dueDate || now,
    progress: 0,
    tags: Array.isArray(input.tags) ? input.tags.filter(Boolean).slice(0, 4) : [],
    subtasks: [],
    comments: [],
    createdAt: now,
    updatedAt: now
  };
  state.tasks.unshift(task);
  addActivity('create', user.id, `创建了任务「${title}」`, task.id, task.projectId);
  if (assignee.id !== user.id) {
    addNotification({
      type: 'task',
      title: '你有一个新任务',
      body: `${user.name} 把「${title}」分配给了你，截止时间 ${new Date(task.dueDate).toLocaleDateString('zh-CN')}。`,
      route: `#/tasks/${task.id}`,
      taskId: task.id
    });
  }
  save();
  return task;
}

export function updateTask(taskId, patch) {
  const task = getTask(taskId);
  if (!task) return null;
  const before = { ...task };
  Object.assign(task, patch);
  task.updatedAt = new Date().toISOString();
  if (task.progress >= 100) task.status = 'done';
  addActivity('edit', currentUser().id, `更新了「${task.title}」的任务信息`, task.id, task.projectId);
  if (before.assigneeId !== task.assigneeId) {
    addNotification({
      type: 'task',
      title: '任务负责人已变更',
      body: `「${task.title}」现在由 ${getUser(task.assigneeId)?.name || '新成员'} 负责。`,
      route: `#/tasks/${task.id}`,
      taskId: task.id
    });
  }
  save();
  return task;
}

export function deleteTask(taskId) {
  const task = getTask(taskId);
  if (!task) return false;
  state.tasks = state.tasks.filter((item) => item.id !== taskId);
  state.notifications = state.notifications.filter((item) => item.taskId !== taskId);
  addActivity('delete', currentUser().id, `删除了任务「${task.title}」`, null, task.projectId);
  save();
  return true;
}

export function createProject(input) {
  const user = currentUser();
  if (!user) throw new Error('请先登录');
  const name = String(input.name || '').trim();
  if (name.length < 2) throw new Error('项目名称至少需要 2 个字符');
  const now = new Date();
  const code = input.code?.trim() || `NEW-${now.getFullYear()}-${String(state.projects.length + 1).padStart(3, '0')}`;
  const project = {
    id: uid('p'),
    name,
    code,
    description: String(input.description || '').trim() || '暂无项目简介。',
    color: input.color || PROJECT_COLORS[state.projects.length % PROJECT_COLORS.length],
    mark: name.slice(0, 1),
    status: 'active',
    ownerId: user.id,
    memberIds: [user.id],
    startDate: input.startDate || now.toISOString(),
    endDate: input.endDate || new Date(now.getTime() + 60 * 86400000).toISOString(),
    createdAt: now.toISOString(),
    tags: ['新建项目'],
    milestones: []
  };
  state.projects.unshift(project);
  addActivity('create', user.id, `创建了项目「${name}」`, null, project.id);
  save();
  return project;
}

export function rateMember(memberId, score, comment = '') {
  const from = currentUser();
  const target = getUser(memberId);
  if (!from || !target) throw new Error('成员不存在');
  if (from.id === target.id) throw new Error('不能给自己评分');
  const value = Math.max(0, Math.min(100, Math.round(Number(score))));
  if (!Number.isFinite(value)) throw new Error('请输入有效评分');
  const oldScore = Number(target.score);
  const newScore = Math.round((oldScore * target.ratingCount + value) / (target.ratingCount + 1));
  target.ratingCount += 1;
  target.score = newScore;
  state.ratings.unshift({
    id: uid('r'),
    fromUserId: from.id,
    toUserId: target.id,
    score: value,
    comment: String(comment || '').trim(),
    createdAt: new Date().toISOString()
  });
  addActivity('score', from.id, `给 ${target.name} 评分 ${value} 分，综合评分变为 ${newScore} 分`, null, null);
  addNotification({
    type: 'score',
    title: '成员评分已更新',
    body: `${from.name} 给 ${target.name} 评分 ${value} 分，综合评分 ${newScore} 分${newScore < SCORE_THRESHOLD ? '，已触发权限限制。' : '。'}`,
    route: `#/members/${target.id}`,
    memberId: target.id
  });
  save();
  return { user: target, oldScore, restored: oldScore < SCORE_THRESHOLD && newScore >= SCORE_THRESHOLD };
}

export function reopenTask(taskId) {
  const task = getTask(taskId);
  if (!task) return null;
  task.status = 'doing';
  task.progress = Math.min(task.progress, 90);
  task.updatedAt = new Date().toISOString();
  addActivity('status', currentUser().id, `重新打开了「${task.title}」`, task.id, task.projectId);
  save();
  return task;
}

export { SCORE_THRESHOLD };
