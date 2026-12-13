import {
  SCORE_THRESHOLD,
  fromDateInput,
  PROJECT_COLORS
} from './data.js';
import {
  addComment,
  addNotification,
  canCreateTask,
  createProject,
  createTask,
  currentUser,
  deleteTask,
  getProject,
  getState,
  getTask,
  getUser,
  login,
  logout,
  markAllRead,
  markRead,
  rateMember,
  register,
  reopenTask,
  resetDemo,
  setProgress,
  setSetting,
  setTaskStatus,
  toggleSubtask,
  updateTask
} from './store.js';
import {
  confirmDialog,
  splitTags,
  toast
} from './ui.js';
import {
  renderAboutModal,
  renderAccountSwitcher,
  renderBlockedModal,
  renderDashboard,
  renderInviteModal,
  renderLogin,
  renderMemberModal,
  renderMembers,
  renderMessages,
  renderProfile,
  renderProjectDetail,
  renderProjectForm,
  renderProjects,
  renderSearchPalette,
  renderShell,
  renderTaskDrawer,
  renderTaskForm,
  renderTasks,
  searchResults
} from './views.js';

const app = document.getElementById('app');
const overlayRoot = document.getElementById('overlay-root');

const state = {
  login: { mode: 'login', error: '', values: {} },
  filters: {
    task: { q: '', project: 'all', assignee: 'all', priority: 'all' }
  },
  taskView: 'board',
  projectTab: 'overview',
  messageTab: 'all',
  overlay: null,
  paletteQuery: ''
};

let lastRouteName = null;
let lastProjectId = null;
let searchTimer = null;

/* ==========================================================================
   Routing
   ========================================================================== */

function parseRoute() {
  const raw = (location.hash || '#/dashboard').replace(/^#/, '');
  const path = raw.replace(/^\//, '').split('?')[0];
  const parts = path.split('/').filter(Boolean);
  const hash = location.hash || '#/dashboard';

  if (!parts.length) return { name: 'dashboard', hash };
  if (parts[0] === 'tasks') return parts[1] ? { name: 'tasks', taskId: parts[1], hash } : { name: 'tasks', hash };
  if (parts[0] === 'projects') return parts[1] ? { name: 'project-detail', id: parts[1], hash } : { name: 'projects', hash };
  if (parts[0] === 'members') return parts[1] ? { name: 'members', memberId: parts[1], hash } : { name: 'members', hash };
  if (parts[0] === 'messages') return { name: 'messages', hash };
  if (parts[0] === 'profile') return { name: 'profile', hash };
  return { name: 'dashboard', hash: '#/dashboard' };
}

function navigate(hash, { replace = false } = {}) {
  if (location.hash === hash) {
    render();
    return;
  }
  if (replace) {
    history.replaceState(null, '', `${location.pathname}${location.search}${hash}`);
    render();
  } else {
    location.hash = hash;
  }
}

function renderPage(route, user) {
  if (route.name === 'tasks') {
    return renderTasks(user, state.filters.task, state.taskView);
  }
  if (route.name === 'projects') {
    return renderProjects(user);
  }
  if (route.name === 'project-detail') {
    return renderProjectDetail(getProject(route.id), user, state.projectTab);
  }
  if (route.name === 'members') {
    return renderMembers(user);
  }
  if (route.name === 'messages') {
    return renderMessages(user, state.messageTab);
  }
  if (route.name === 'profile') {
    return renderProfile(user);
  }
  return renderDashboard(user);
}

/* ==========================================================================
   Overlays
   ========================================================================== */

function overlayMarkup(route, user) {
  if (state.overlay) {
    switch (state.overlay.type) {
      case 'search':
        return renderSearchPalette();
      case 'task-form':
        return renderTaskForm({
          task: state.overlay.taskId ? getTask(state.overlay.taskId) : null,
          projects: getState().projects,
          users: getState().users,
          user,
          defaults: state.overlay.defaults || {}
        });
      case 'project-form':
        return renderProjectForm({ user, colors: PROJECT_COLORS });
      case 'account':
        return renderAccountSwitcher(user);
      case 'blocked':
        return renderBlockedModal(user);
      case 'about':
        return renderAboutModal();
      case 'invite':
        return renderInviteModal();
      default:
        return '';
    }
  }
  if (route.taskId) {
    const task = getTask(route.taskId);
    return task ? renderTaskDrawer(task, user) : '';
  }
  if (route.memberId) {
    const member = getUser(route.memberId);
    return member ? renderMemberModal(member, user) : '';
  }
  return '';
}

function renderOverlay(route = parseRoute(), user = currentUser()) {
  if (!user) {
    overlayRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    return;
  }
  const html = overlayMarkup(route, user);
  overlayRoot.innerHTML = html;
  document.body.classList.toggle('modal-open', Boolean(html));
  if (state.overlay?.type === 'search') {
    requestAnimationFrame(() => {
      const input = document.getElementById('palette-input');
      if (input) {
        input.value = state.paletteQuery;
        input.focus();
        input.select();
      }
    });
  }
}

function openOverlay(type, options = {}) {
  state.overlay = { type, ...options };
  renderOverlay();
}

function closeOverlay() {
  const route = parseRoute();
  if (state.overlay) {
    state.overlay = null;
    state.paletteQuery = '';
    renderOverlay();
    return;
  }
  if (route.taskId) {
    navigate('#/tasks');
    return;
  }
  if (route.memberId) {
    navigate('#/members');
    return;
  }
  renderOverlay();
}

function closeSpecificOverlay(type) {
  const route = parseRoute();
  if (state.overlay?.type === type) {
    closeOverlay();
    return;
  }
  if (type === 'task' && route.taskId) {
    navigate('#/tasks');
    return;
  }
  if (type === 'member' && route.memberId) {
    navigate('#/members');
    return;
  }
}

/* ==========================================================================
   Render
   ========================================================================== */

function render() {
  const user = currentUser();
  const route = parseRoute();

  document.body.classList.toggle('compact', Boolean(getState().settings.compact));

  if (!user) {
    state.overlay = null;
    overlayRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    app.innerHTML = renderLogin(state.login);
    document.title = '登录 · WorkManage';
    applyCompact();
    lastRouteName = null;
    return;
  }

  if (route.name === 'project-detail' && route.id !== lastProjectId) {
    state.projectTab = 'overview';
  }
  lastProjectId = route.name === 'project-detail' ? route.id : null;

  const view = renderPage(route, user);
  app.innerHTML = renderShell(user, route, view.content);
  document.title = `${view.title || '工作台'} · WorkManage`;
  renderOverlay(route, user);
  applyCompact();

  if (lastRouteName !== null && lastRouteName !== route.name) {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  lastRouteName = route.name;
}

function applyCompact() {
  document.body.classList.toggle('compact', Boolean(getState().settings.compact));
}

function rerenderPreservingScroll() {
  const drawer = document.querySelector('.drawer-body');
  const modal = document.querySelector('.modal-body');
  const drawerScroll = drawer?.scrollTop || 0;
  const modalScroll = modal?.scrollTop || 0;
  render();
  requestAnimationFrame(() => {
    const nextDrawer = document.querySelector('.drawer-body');
    const nextModal = document.querySelector('.modal-body');
    if (nextDrawer) nextDrawer.scrollTop = drawerScroll;
    if (nextModal) nextModal.scrollTop = modalScroll;
  });
}

/* ==========================================================================
   Actions
   ========================================================================== */

function requireUser() {
  const user = currentUser();
  if (!user) render();
  return user;
}

function handleOpenTask(id) {
  state.overlay = null;
  navigate(`#/tasks/${id}`);
}

function handleNewTask(defaults = {}) {
  const user = requireUser();
  if (!user) return;
  if (!canCreateTask(user)) {
    openOverlay('blocked');
    return;
  }
  openOverlay('task-form', { defaults });
}

async function handleDeleteTask(id) {
  const task = getTask(id);
  if (!task) return;
  const ok = await confirmDialog({
    title: '删除这个任务？',
    message: `「${task.title}」及其评论、动态将从演示数据中移除，此操作不可撤销。`,
    confirmText: '删除任务',
    danger: true,
    iconName: 'trash'
  });
  if (!ok) return;
  deleteTask(id);
  const route = parseRoute();
  if (route.taskId === id) {
    navigate('#/tasks');
  } else {
    render();
  }
  toast('任务已删除');
}

function handleRating(memberId) {
  const range = document.querySelector('[data-rating-range]');
  const comment = document.querySelector('[data-rating-comment]');
  if (!range) return;
  try {
    const result = rateMember(memberId, Number(range.value), comment?.value || '');
    if (result.restored) {
      toast(`${result.user.name} 的评分已恢复至 ${result.user.score} 分，创建任务权限已恢复`, 'success');
    } else {
      toast(`已提交评分，${result.user.name} 的综合评分为 ${result.user.score} 分`);
    }
    rerenderPreservingScroll();
  } catch (error) {
    toast(error.message, 'error');
  }
}

function handleMarkNotification(id) {
  const notice = getState().notifications.find((item) => item.id === id);
  if (!notice) return;
  markRead(id);
  const route = notice.route || '#/messages';
  state.overlay = null;
  if (location.hash === route) {
    render();
  } else {
    navigate(route);
  }
}

function togglePassword(button) {
  const input = button.closest('.password-wrap')?.querySelector('input');
  if (!input) return;
  const isPassword = input.type === 'password';
  input.type = isPassword ? 'text' : 'password';
  button.innerHTML = isPassword
    ? '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18"/><path d="M10.6 10.6a3 3 0 0 0 4.2 4.2"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1"/><path d="M6.3 6.3A17 17 0 0 0 2 12s3.5 7 10 7a10.8 10.8 0 0 0 4.4-.9"/></svg>'
    : '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
}

async function handleLogout() {
  const ok = await confirmDialog({
    title: '退出当前账号？',
    message: '本地演示数据会保留，下次仍可用任意演示身份登录。',
    confirmText: '退出登录',
    iconName: 'log-out'
  });
  if (!ok) return;
  logout();
  state.overlay = null;
  navigate('#/dashboard', { replace: true });
  render();
  toast('已退出登录', 'info');
}

async function handleReset() {
  const ok = await confirmDialog({
    title: '恢复初始演示数据？',
    message: '当前浏览器里新增或修改的任务、项目、评分与消息都会被清空，并自动退出登录。',
    confirmText: '恢复初始数据',
    danger: true,
    iconName: 'refresh-cw'
  });
  if (!ok) return;
  resetDemo();
  state.overlay = null;
  state.filters.task = { q: '', project: 'all', assignee: 'all', priority: 'all' };
  state.taskView = 'board';
  state.messageTab = 'all';
  navigate('#/dashboard', { replace: true });
  render();
  toast('演示数据已恢复初始状态');
}

function exportData() {
  const payload = JSON.stringify(getState(), null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `workmanage-demo-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('演示数据已导出');
}

/* ==========================================================================
   Event wiring
   ========================================================================== */

document.addEventListener('click', async (event) => {
  const overlay = event.target.closest('.overlay[data-overlay]');
  if (overlay && event.target === overlay) {
    closeSpecificOverlay(overlay.dataset.overlay);
    return;
  }

  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  const id = target.dataset.id;
  const user = currentUser();

  const isAnchor = target.tagName === 'A' && target.getAttribute('href');
  if (isAnchor && ['open-project', 'open-task', 'open-member', 'about'].includes(action)) {
    event.preventDefault();
  }

  switch (action) {
    case 'demo-login': {
      if (!login(id)) return;
      state.login = { mode: 'login', error: '', values: {} };
      history.replaceState(null, '', `${location.pathname}${location.hash || '#/dashboard'}`);
      render();
      toast(`已进入 ${getUser(id)?.name || ''} 的演示视角`);
      break;
    }
    case 'toggle-password':
      togglePassword(target);
      break;
    case 'forgot-password':
      toast('测试版无需找回密码，直接使用演示身份或密码 workmanage 登录。', 'info');
      break;
    case 'login-mode':
      state.login = { mode: 'login', error: '', values: {} };
      render();
      break;
    case 'register-mode':
      state.login = { mode: 'register', error: '', values: {} };
      render();
      break;
    case 'open-search':
      openOverlay('search');
      break;
    case 'close-overlay':
      closeOverlay();
      break;
    case 'new-task':
      handleNewTask({ projectId: target.dataset.project || '' });
      break;
    case 'new-project':
      openOverlay('project-form');
      break;
    case 'open-task':
      handleOpenTask(id);
      break;
    case 'open-project':
      state.overlay = null;
      state.projectTab = 'overview';
      navigate(`#/projects/${id}`);
      break;
    case 'open-member':
      state.overlay = null;
      navigate(`#/members/${id}`);
      break;
    case 'quick-complete': {
      const task = setProgress(id, 100);
      if (task) toast(`「${task.title}」已标记完成`);
      render();
      break;
    }
    case 'complete-task': {
      const task = setProgress(id, 100);
      if (task) toast(`「${task.title}」已标记完成`);
      rerenderPreservingScroll();
      break;
    }
    case 'reopen-task': {
      const task = reopenTask(id);
      if (task) toast(`「${task.title}」已重新打开`, 'info');
      rerenderPreservingScroll();
      break;
    }
    case 'delete-task':
      handleDeleteTask(id);
      break;
    case 'edit-task': {
      const task = getTask(id);
      if (task) openOverlay('task-form', { taskId: id });
      break;
    }
    case 'set-progress': {
      const task = setProgress(id, Number(target.dataset.value));
      if (task) toast(`进度已更新为 ${task.progress}%`);
      rerenderPreservingScroll();
      break;
    }
    case 'toggle-subtask': {
      const task = toggleSubtask(target.dataset.task, id);
      if (task) toast(task.progress >= 100 ? '所有子任务完成，任务已归档' : `任务进度已同步为 ${task.progress}%`);
      rerenderPreservingScroll();
      break;
    }
    case 'filter-priority':
      state.filters.task.priority = target.dataset.value;
      render();
      break;
    case 'task-view':
      state.taskView = target.dataset.value;
      render();
      break;
    case 'project-tab':
      state.projectTab = target.dataset.tab;
      render();
      break;
    case 'message-tab':
      state.messageTab = target.dataset.value;
      render();
      break;
    case 'mark-all-read':
      markAllRead();
      toast('全部消息已标记为已读');
      render();
      break;
    case 'open-notification':
      handleMarkNotification(id);
      break;
    case 'switch-account':
      openOverlay('account');
      break;
    case 'switch-user':
      if (!login(id)) return;
      state.overlay = null;
      navigate('#/dashboard');
      render();
      toast(`已切换为 ${getUser(id)?.name || ''}，评分 ${getUser(id)?.score} 分`);
      break;
    case 'submit-rating':
      handleRating(id);
      break;
    case 'rating-quick': {
      const range = document.querySelector('[data-rating-range]');
      const label = document.querySelector('[data-rating-value]');
      if (range) {
        range.value = target.dataset.value;
        range.style.setProperty('--range', `${target.dataset.value}%`);
      }
      if (label) label.textContent = target.dataset.value;
      break;
    }
    case 'go-members':
      state.overlay = null;
      navigate('#/members');
      break;
    case 'about':
      openOverlay('about');
      break;
    case 'invite-member':
      openOverlay('invite');
      break;
    case 'reset-demo':
      handleReset();
      break;
    case 'export-data':
      exportData();
      break;
    case 'logout':
      handleLogout();
      break;
    case 'palette-task':
      state.overlay = null;
      navigate(`#/tasks/${id}`);
      break;
    case 'palette-project':
      state.overlay = null;
      state.projectTab = 'overview';
      navigate(`#/projects/${id}`);
      break;
    case 'palette-member':
      state.overlay = null;
      navigate(`#/members/${id}`);
      break;
    case 'member-open-task':
      state.overlay = null;
      navigate(`#/tasks/${id}`);
      break;
    default:
      break;
  }
});

document.addEventListener('submit', (event) => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  const kind = form.dataset.form;
  const data = new FormData(form);
  const user = currentUser();

  if (kind === 'login') {
    const email = String(data.get('email') || '').trim().toLowerCase();
    const password = String(data.get('password') || '');
    const found = getState().users.find((member) => member.email.toLowerCase() === email);
    if (!found) {
      state.login = { mode: 'login', error: '测试版未找到该邮箱，请使用下方演示身份进入。', values: { email } };
      render();
      return;
    }
    if (password.length < 4) {
      state.login = { mode: 'login', error: '密码至少 4 位。演示密码为 workmanage。', values: { email } };
      render();
      return;
    }
    login(found.id);
    state.login = { mode: 'login', error: '', values: {} };
    history.replaceState(null, '', `${location.pathname}${location.hash || '#/dashboard'}`);
    render();
    toast(`欢迎回来，${found.name}`);
    return;
  }

  if (kind === 'register') {
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    const confirm = String(data.get('confirm') || '');
    if (password !== confirm) {
      state.login = { mode: 'register', error: '两次输入的密码不一致。', values: { name, email } };
      render();
      return;
    }
    try {
      const created = register({ name, email, password });
      state.login = { mode: 'login', error: '', values: {} };
      history.replaceState(null, '', `${location.pathname}${location.hash || '#/dashboard'}`);
      render();
      toast(`账号创建成功，欢迎 ${created.name}`);
    } catch (error) {
      state.login = { mode: 'register', error: error.message, values: { name, email } };
      render();
    }
    return;
  }

  if (kind === 'task') {
    const taskId = form.dataset.id;
    const payload = {
      title: String(data.get('title') || ''),
      description: String(data.get('description') || ''),
      projectId: String(data.get('projectId') || ''),
      assigneeId: String(data.get('assigneeId') || ''),
      startDate: fromDateInput(String(data.get('startDate') || ''), false) || new Date().toISOString(),
      dueDate: fromDateInput(String(data.get('dueDate') || ''), true) || new Date().toISOString(),
      priority: String(data.get('priority') || 'medium'),
      tags: splitTags(data.get('tags'))
    };
    try {
      if (taskId) {
        updateTask(taskId, payload);
        state.overlay = null;
        render();
        toast('任务信息已更新');
      } else {
        const created = createTask(payload);
        state.overlay = null;
        navigate(`#/tasks/${created.id}`);
        toast('任务已创建');
      }
    } catch (error) {
      toast(error.message, 'error');
    }
    return;
  }

  if (kind === 'project') {
    try {
      const project = createProject({
        name: String(data.get('name') || ''),
        code: String(data.get('code') || ''),
        description: String(data.get('description') || ''),
        color: String(data.get('color') || PROJECT_COLORS[0]),
        startDate: fromDateInput(String(data.get('startDate') || ''), false),
        endDate: fromDateInput(String(data.get('endDate') || ''), true)
      });
      state.overlay = null;
      state.projectTab = 'overview';
      navigate(`#/projects/${project.id}`);
      toast('项目已创建');
    } catch (error) {
      toast(error.message, 'error');
    }
    return;
  }

  if (kind === 'comment') {
    const taskId = form.dataset.id;
    const text = String(data.get('comment') || '');
    if (!addComment(taskId, text)) {
      toast('请输入评论内容', 'error');
      return;
    }
    rerenderPreservingScroll();
    toast('评论已发布');
    return;
  }

  if (kind === 'invite') {
    const email = String(data.get('email') || '').trim();
    if (!email) return;
    addNotification({
      type: 'system',
      title: '演示邀请已创建',
      body: `已模拟向 ${email} 发送课题组邀请；测试版不会真正发送邮件。`,
      route: '#/members'
    });
    state.overlay = null;
    renderOverlay();
    toast(`已模拟向 ${email} 发送邀请`);
    return;
  }

  if (kind === 'rating') {
    const memberId = form.dataset.id;
    handleRating(memberId);
    return;
  }

  if (!user) return;
});

document.addEventListener('input', (event) => {
  const search = event.target.closest('[data-filter="task-q"]');
  if (search) {
    state.filters.task.q = search.value;
    const cursor = search.selectionStart;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      render();
      const next = document.querySelector('[data-filter="task-q"]');
      if (next) {
        next.focus();
        next.setSelectionRange(cursor, cursor);
      }
    }, 180);
    return;
  }

  const progress = event.target.closest('[data-progress-range]');
  if (progress) {
    const value = Number(progress.value);
    progress.style.setProperty('--range', `${value}%`);
    const label = document.querySelector('[data-progress-value]');
    if (label) label.innerHTML = `${value}<small>%</small>`;
    return;
  }

  const rating = event.target.closest('[data-rating-range]');
  if (rating) {
    const value = Number(rating.value);
    rating.style.setProperty('--range', `${value}%`);
    const label = document.querySelector('[data-rating-value]');
    if (label) label.textContent = value;
    return;
  }

  const palette = event.target.closest('#palette-input');
  if (palette) {
    state.paletteQuery = palette.value;
    const body = document.getElementById('palette-body');
    if (body) body.innerHTML = searchResults(palette.value);
  }
});

document.addEventListener('change', (event) => {
  const select = event.target.closest('[data-filter]');
  if (select) {
    const key = select.dataset.filter;
    if (key === 'task-project') state.filters.task.project = select.value;
    if (key === 'task-assignee') state.filters.task.assignee = select.value;
    render();
    return;
  }

  const setting = event.target.closest('[data-setting]');
  if (setting) {
    setSetting(setting.dataset.setting, setting.checked);
    applyCompact();
    toast('偏好已保存');
    return;
  }

  const progress = event.target.closest('[data-progress-range]');
  if (progress) {
    const task = setProgress(progress.dataset.id, Number(progress.value));
    if (task) toast(`进度已更新为 ${task.progress}%`);
    rerenderPreservingScroll();
  }
});

/* ==========================================================================
   Drag & drop
   ========================================================================== */

document.addEventListener('dragstart', (event) => {
  const card = event.target.closest('[data-task-card]');
  if (!card) return;
  card.classList.add('dragging');
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', card.dataset.taskId);
});

document.addEventListener('dragend', (event) => {
  const card = event.target.closest('[data-task-card]');
  if (card) card.classList.remove('dragging');
  document.querySelectorAll('.kanban-col.drag-over').forEach((col) => col.classList.remove('drag-over'));
});

document.addEventListener('dragover', (event) => {
  const column = event.target.closest('.kanban-col');
  if (!column) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('.kanban-col.drag-over').forEach((col) => {
    if (col !== column) col.classList.remove('drag-over');
  });
  column.classList.add('drag-over');
});

document.addEventListener('dragleave', (event) => {
  const column = event.target.closest('.kanban-col');
  if (!column) return;
  if (!column.contains(event.relatedTarget)) column.classList.remove('drag-over');
});

document.addEventListener('drop', (event) => {
  const column = event.target.closest('.kanban-col[data-drop-status]');
  if (!column) return;
  event.preventDefault();
  column.classList.remove('drag-over');
  const taskId = event.dataTransfer.getData('text/plain');
  const status = column.dataset.dropStatus;
  const task = getTask(taskId);
  if (!task || task.status === status) return;
  const updated = setTaskStatus(taskId, status);
  if (updated) {
    const label = { todo: '待开始', doing: '进行中', review: '待审核', done: '已完成' }[status];
    toast(`「${task.title}」已移动到${label}`);
  }
  render();
});

/* ==========================================================================
   Keyboard
   ========================================================================== */

document.addEventListener('keydown', (event) => {
  const paletteOpen = Boolean(document.getElementById('palette-input'));

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (currentUser()) {
      if (!paletteOpen) openOverlay('search');
    }
    return;
  }

  if (paletteOpen) {
    if (event.key === 'Escape') {
      event.preventDefault();
      state.overlay = null;
      state.paletteQuery = '';
      renderOverlay();
      return;
    }
    const items = [...document.querySelectorAll('.palette-item')];
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!items.length) return;
      const currentIndex = items.findIndex((item) => item.classList.contains('active'));
      let nextIndex = event.key === 'ArrowDown'
        ? (currentIndex + 1) % items.length
        : (currentIndex - 1 + items.length) % items.length;
      if (currentIndex === -1) nextIndex = 0;
      items.forEach((item) => item.classList.remove('active'));
      items[nextIndex].classList.add('active');
      items[nextIndex].scrollIntoView({ block: 'nearest' });
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const active = document.querySelector('.palette-item.active') || items[0];
      if (active) active.click();
      return;
    }
  }

  if (event.key === 'Escape' && !document.querySelector('.confirm')) {
    if (state.overlay || document.querySelector('.overlay')) {
      event.preventDefault();
      closeOverlay();
    }
  }

  if ((event.key === 'Enter' || event.key === ' ') && !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(event.target.tagName)) {
    const actionable = event.target.closest('[data-action]');
    if (actionable) {
      event.preventDefault();
      actionable.click();
    }
  }
});

/* ==========================================================================
   Boot
   ========================================================================== */

function boot() {
  const params = new URLSearchParams(location.search);
  if (!currentUser() && params.get('demo') === '1') {
    login('u1');
    params.delete('demo');
    const query = params.toString();
    history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash || '#/dashboard'}`);
  }
  if (!location.hash) {
    history.replaceState(null, '', `${location.pathname}${location.search}#/dashboard`);
  }
  render();
}

window.addEventListener('hashchange', () => {
  state.overlay = null;
  state.paletteQuery = '';
  render();
});

boot();
