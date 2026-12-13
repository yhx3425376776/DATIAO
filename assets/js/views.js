import { icon } from './icons.js';
import {
  SCORE_THRESHOLD,
  STATUS_META,
  PRIORITY_META,
  dateInputValue,
  fromDateInput,
  PROJECT_COLORS
} from './data.js';
import {
  avatar,
  avatarStack,
  clamp,
  confirmDialog,
  daysUntil,
  dueMeta,
  emptyState,
  esc,
  formatDate,
  formatDateRange,
  formatToday,
  iconTile,
  initials,
  pageHead,
  priorityChip,
  progressBar,
  projectMark,
  ring,
  rgba,
  scoreClass,
  scoreRing,
  shade,
  sparkline,
  statusChip,
  timeAgo,
  timeGreeting,
  toast,
  trendChart
} from './ui.js';
import {
  getProject,
  getState,
  getTask,
  getUser,
  projectProgress,
  projectStats,
  projectTasks,
  unreadCount,
  userStats,
  userTasks
} from './store.js';

/* ==========================================================================
   Shared helpers
   ========================================================================== */

const NAV_ITEMS = [
  { key: 'dashboard', label: '工作台', icon: 'grid', href: '#/dashboard' },
  { key: 'tasks', label: '任务中心', icon: 'check-square', href: '#/tasks' },
  { key: 'projects', label: '项目空间', icon: 'folder', href: '#/projects' },
  { key: 'members', label: '课题组成员', icon: 'users', href: '#/members' },
  { key: 'messages', label: '消息通知', icon: 'bell', href: '#/messages' }
];

const PAGE_META = {
  dashboard: { title: '工作台', crumb: '工作台' },
  tasks: { title: '任务中心', crumb: '任务中心' },
  projects: { title: '项目空间', crumb: '项目空间' },
  'project-detail': { title: '项目详情', crumb: '项目空间' },
  members: { title: '课题组成员', crumb: '课题组成员' },
  messages: { title: '消息通知', crumb: '消息通知' },
  profile: { title: '个人中心', crumb: '个人中心' }
};

function brandMark() {
  return `<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>`;
}

function navBadge(count) {
  if (!count) return '';
  return `<span class="nav-badge">${count > 99 ? '99+' : count}</span>`;
}

function scoreColor(score) {
  if (Number(score) >= 80) return 'var(--teal)';
  if (Number(score) >= SCORE_THRESHOLD) return 'var(--amber)';
  return 'var(--rose)';
}

function statusDot(status) {
  return `<i class="status-dot ${status}"></i>`;
}

function canCreate(user) {
  return user && (user.role === 'owner' || Number(user.score) >= SCORE_THRESHOLD);
}

export function renderShell(user, route, content) {
  const activeKey = route.name === 'project-detail' ? 'projects' : route.name;
  const unread = unreadCount();
  const project = route.name === 'project-detail' ? getProject(route.id) : null;
  const pageMeta = PAGE_META[route.name] || PAGE_META.dashboard;
  const crumb = project
    ? '项目空间'
    : pageMeta.crumb === pageMeta.title ? 'WorkManage' : pageMeta.crumb;
  const crumbCurrent = project ? project.name : pageMeta.title;
  const currentHash = route.hash || '#/dashboard';

  const nav = NAV_ITEMS.map((item) => `
    <a class="nav-link ${activeKey === item.key ? 'active' : ''}" href="${item.href}" ${activeKey === item.key ? 'aria-current="page"' : ''}>
      ${icon(item.icon)}
      <span>${item.label}</span>
      ${item.key === 'messages' ? navBadge(unread) : ''}
    </a>`).join('');

  const mobileNav = NAV_ITEMS.map((item) => `
    <a class="mobile-nav-item ${activeKey === item.key ? 'active' : ''}" href="${item.href}">
      ${icon(item.icon)}
      <span>${item.label.replace('课题组成员', '成员').replace('消息通知', '消息').replace('项目空间', '项目')}</span>
      ${item.key === 'messages' ? navBadge(unread) : ''}
    </a>`).join('');

  return `
    <div class="app-shell">
      <aside class="sidebar" aria-label="主导航">
        <div class="sidebar-inner">
          <a class="brand" href="#/dashboard" aria-label="WorkManage 首页">
            ${brandMark()}
            <span class="brand-word"><strong>WorkManage</strong><span>Research OS</span></span>
          </a>

          <button class="workspace" data-action="about" title="关于测试版">
            <span class="workspace-avatar">智</span>
            <span class="workspace-copy"><small>当前课题组</small><strong>智能诊断课题组</strong></span>
            ${icon('chevron-down')}
          </button>

          <div class="nav-section">
            <div class="nav-label">Workspace</div>
            <nav class="nav">${nav}</nav>
          </div>

          <div class="sidebar-spacer"></div>

          <div class="sidebar-card">
            <div class="sidebar-card-label">${icon('sparkles', 'icon-sm')} BETA · 0.9</div>
            <p>这是可交互的测试版，数据仅保存在本地浏览器，可随时重置。</p>
            <a href="#/profile" data-action="about">查看测试说明 ${icon('arrow-up-right', 'icon-sm')}</a>
          </div>

          <a class="sidebar-user" href="#/profile" aria-label="打开个人中心">
            ${avatar(user, 'sm')}
            <span class="sidebar-user-copy"><strong>${esc(user.name)}</strong><span>${user.role === 'owner' ? '项目负责人' : esc(user.title)}</span></span>
            ${icon('settings', 'icon-sm')}
          </a>
        </div>
      </aside>

      <main class="app-main">
        <header class="topbar">
          <div class="topbar-crumb">
            <span>${esc(crumb)}</span>
            ${icon('chevron-right')}
            <strong>${esc(crumbCurrent)}</strong>
            <span class="topbar-date">${formatToday()}</span>
          </div>
          <div class="topbar-spacer"></div>
          <div class="topbar-actions">
            <button class="topbar-search" data-action="open-search" aria-label="全局搜索">
              ${icon('search', 'icon-sm')}
              <span>搜索任务、项目、成员…</span>
              <kbd>Ctrl K</kbd>
            </button>
            <a class="icon-btn" href="#/messages" aria-label="消息通知" title="消息通知">
              ${icon('bell')}
              ${unread ? '<span class="dot"></span>' : ''}
            </a>
            <a class="topbar-user" href="#/profile" aria-label="个人中心">
              ${avatar(user, 'sm')}
              <span class="topbar-user-copy"><strong>${esc(user.name)}</strong><span>${user.role === 'owner' ? '项目负责人' : '课题组成员'}</span></span>
            </a>
          </div>
        </header>

        <header class="mobile-bar">
          <a class="brand-mark" href="#/dashboard" aria-label="WorkManage 首页"><i></i><i></i><i></i></a>
          <strong>WorkManage</strong>
          <span class="spacer"></span>
          <button class="icon-btn" data-action="open-search" aria-label="全局搜索">${icon('search')}</button>
          <a class="icon-btn" href="#/messages" aria-label="消息通知">
            ${icon('bell')}
            ${unread ? '<span class="dot"></span>' : ''}
          </a>
          <a href="#/profile" aria-label="个人中心">${avatar(user, 'sm')}</a>
        </header>

        <div class="page" data-route="${route.name}" data-hash="${esc(currentHash)}">
          ${content}
        </div>
      </main>

      <nav class="mobile-bottom" aria-label="移动端导航">${mobileNav}</nav>
    </div>`;
}

/* ==========================================================================
   Login / registration
   ========================================================================== */

export function renderLogin({ mode = 'login', error = '', values = {} } = {}) {
  const demoUsers = ['u1', 'u2', 'u3'].map((id) => getUser(id)).filter(Boolean);
  const isRegister = mode === 'register';
  const email = values.email ?? (isRegister ? '' : 'mayuheng@sspu.edu.cn');
  const name = values.name ?? '';

  const demoAccounts = demoUsers.map((user) => `
    <button class="demo-account" data-action="demo-login" data-id="${user.id}">
      ${avatar(user)}
      <span class="demo-account-copy">
        <strong>${esc(user.name)} · ${user.role === 'owner' ? '项目负责人' : user.title}</strong>
        <span>${user.role === 'owner' ? '完整管理权限' : user.score < SCORE_THRESHOLD ? '体验评分不足时的权限限制' : '成员视角体验'}</span>
      </span>
      <span class="score ${scoreClass(user.score)}">${user.score}<small>评分</small></span>
      ${icon('arrow-right')}
    </button>`).join('');

  return `
    <div class="login-page">
      <section class="login-visual" aria-label="产品介绍">
        <div class="login-brand">
          ${brandMark()}
          <span class="brand-word"><strong>WorkManage</strong><span>Research collaboration OS</span></span>
        </div>

        <div class="login-copy">
          <span class="login-kicker"><i class="pulse"></i> 课题组项目进度同步 · 测试版</span>
          <h1>让每一次科研协作，<br><em>都有迹可循。</em></h1>
          <p>任务、进度、成员贡献与项目里程碑，收敛在同一个清晰的工作台。少一点反复询问，多一点专注于研究本身的时间。</p>
          <div class="login-features">
            <span>${icon('check')}实时进度同步</span>
            <span>${icon('check')}任务看板 / 甘特图</span>
            <span>${icon('check')}评分与权限联动</span>
          </div>
        </div>

        <div class="login-preview" aria-hidden="true">
          <div class="login-preview-head">
            <strong>多模态医疗影像辅助诊断</strong>
            <span class="status">进行中</span>
          </div>
          <div class="preview-row"><span class="preview-row-label">病灶分割基线训练</span><span class="preview-row-value">陈思远 · 42%</span><div class="preview-bar"><span style="width:42%"></span></div></div>
          <div class="preview-row"><span class="preview-row-label">标注平台前端交互联调</span><span class="preview-row-value">睢明宇 · 90%</span><div class="preview-bar"><span style="width:90%"></span></div></div>
          <div class="preview-row"><span class="preview-row-label">数据脱敏与合规审查</span><span class="preview-row-value">林晓 · 100%</span><div class="preview-bar"><span style="width:100%"></span></div></div>
        </div>

        <div class="login-foot">
          <span>${icon('shield', 'icon-sm')} 本地演示数据</span>
          <span>${icon('git-branch', 'icon-sm')} 源自 2024 大创项目</span>
          <span>v0.9 Beta</span>
        </div>
      </section>

      <section class="login-panel">
        <div class="login-panel-inner">
          <div class="login-mobile-brand">
            ${brandMark()}
            <span class="brand-word"><strong>WorkManage</strong><span>Research OS</span></span>
          </div>

          <div class="login-form-head">
            <div class="eyebrow">${isRegister ? 'Create account' : 'Welcome back'}</div>
            <h2>${isRegister ? '创建测试账号' : '登录你的课题组'}</h2>
            <p>${isRegister ? '注册后即可体验任务、项目与评分机制。' : '继续你的科研进度，所有演示数据保存在本地。'}</p>
          </div>

          ${error ? `<div class="form-error show" style="margin-bottom:14px">${icon('alert-circle')}<span>${esc(error)}</span></div>` : ''}

          <form class="login-form" data-form="${isRegister ? 'register' : 'login'}" novalidate>
            ${isRegister ? `
              <div class="field">
                <label for="reg-name">姓名</label>
                <input class="input" id="reg-name" name="name" autocomplete="name" placeholder="例如：王小明" value="${esc(name)}" required>
              </div>` : ''}
            <div class="field">
              <label for="login-email">邮箱</label>
              <input class="input" id="login-email" name="email" type="email" autocomplete="email" placeholder="name@sspu.edu.cn" value="${esc(email)}" required>
            </div>
            <div class="field">
              <label for="login-password">密码</label>
              <div class="password-wrap">
                <input class="input" id="login-password" name="password" type="password" autocomplete="${isRegister ? 'new-password' : 'current-password'}" placeholder="演示密码：workmanage" value="${isRegister ? '' : 'workmanage'}" required>
                <button class="password-toggle" type="button" data-action="toggle-password" aria-label="显示或隐藏密码">${icon('eye', 'icon-sm')}</button>
              </div>
            </div>
            ${isRegister ? `
              <div class="field">
                <label for="reg-password-confirm">确认密码</label>
                <input class="input" id="reg-password-confirm" name="confirm" type="password" autocomplete="new-password" placeholder="再次输入密码" required>
              </div>` : `
              <div class="login-row">
                <label class="check"><input type="checkbox" name="remember" checked> 记住我</label>
                <button class="link" type="button" data-action="forgot-password">忘记密码？</button>
              </div>`}
            <button class="btn btn-primary btn-lg btn-block login-submit" type="submit">
              ${isRegister ? '创建账号并进入' : '进入工作台'} ${icon('arrow-right')}
            </button>
          </form>

          <div class="login-switch">
            ${isRegister
              ? `已有账号？<button data-action="login-mode">返回登录</button>`
              : `还没有账号？<button data-action="register-mode">创建测试账号</button>`}
          </div>

          <div class="demo-divider">或使用演示身份直接体验</div>
          <div class="demo-accounts">${demoAccounts}</div>
          <div class="demo-note">${icon('lock')} 无需真实账号，数据仅保存在当前浏览器</div>

          <div class="login-legal">
            本页面为《基于小程序的课题组项目进度同步管理软件》交互测试版<br>
            上海第二工业大学 · 大学生创新创业训练计划 · 2024-xjkj-546
          </div>
        </div>
      </section>
    </div>`;
}

/* ==========================================================================
   Dashboard
   ========================================================================== */

export function renderDashboard(user) {
  const state = getState();
  const allTasks = state.tasks;
  const projects = state.projects;
  const users = state.users;
  const activities = state.activities;

  const activeTasks = allTasks.filter((task) => task.status !== 'done');
  const inProgress = allTasks.filter((task) => task.status === 'doing' || task.status === 'review').length;
  const overdue = activeTasks.filter((task) => daysUntil(task.dueDate) < 0);
  const dueWeek = activeTasks.filter((task) => {
    const days = daysUntil(task.dueDate);
    return days >= 0 && days <= 7;
  });
  const overall = allTasks.length
    ? Math.round(allTasks.reduce((sum, task) => sum + task.progress, 0) / allTasks.length)
    : 0;
  const completed = allTasks.filter((task) => task.status === 'done').length;
  const avgScore = users.length ? Math.round(users.reduce((sum, item) => sum + item.score, 0) / users.length) : 0;
  const blocked = users.filter((item) => item.score < SCORE_THRESHOLD).length;
  const due48 = dueWeek.filter((task) => daysUntil(task.dueDate) <= 2).length;

  const sortedProjects = [...projects].sort((a, b) => projectProgress(b.id) - projectProgress(a.id));

  const projectRows = sortedProjects.map((project) => {
    const stats = projectStats(project.id);
    return `
      <a class="project-row" href="#/projects/${project.id}" data-action="open-project" data-id="${project.id}">
        ${projectMark(project)}
        <span class="project-row-main">
          <span class="project-row-title">
            <strong>${esc(project.name)}</strong>
            <span class="chip">${stats.active} 进行中</span>
          </span>
          <span class="project-row-meta">
            ${avatarStack(project.memberIds, 3)}
            <span>${stats.done}/${stats.total} 任务完成</span>
            ${stats.overdue ? `<span style="color:var(--rose)">${stats.overdue} 项逾期</span>` : ''}
          </span>
        </span>
        <span class="project-row-progress">
          <span class="progress-meta"><span>整体进度</span><strong>${stats.progress}%</strong></span>
          <span class="progress"><span style="width:${stats.progress}%;background:${project.color}"></span></span>
        </span>
        ${icon('chevron-right', 'icon-sm')}
      </a>`;
  }).join('');

  const focusTasks = [...activeTasks]
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 4);

  const focusItems = focusTasks.map((task) => {
    const due = dueMeta(task);
    const project = getProject(task.projectId);
    const assignee = getUser(task.assigneeId);
    return `
      <div class="focus-item">
        <button class="focus-check" data-action="quick-complete" data-id="${task.id}" aria-label="将 ${esc(task.title)} 标记完成">${icon('check')}</button>
        <span class="focus-main" data-action="open-task" data-id="${task.id}" role="button" tabindex="0">
          <strong>${esc(task.title)}</strong>
          <span class="meta">
            <span class="project-mark" style="width:14px;height:14px;border-radius:4px;font-size:7px;background:${project?.color || '#5468ff'}">${esc(project?.mark || '')}</span>
            <span>${esc(project?.name || '')}</span>
            <i class="dot"></i>
            <span>${esc(assignee?.name || '待分配')}</span>
          </span>
        </span>
        ${avatar(assignee, 'sm')}
        <span class="due ${due.tone}">${icon(due.icon)}${due.label}</span>
      </div>`;
  }).join('');

  const team = [...users]
    .sort((a, b) => b.score - a.score)
    .map((member) => {
      const stats = userStats(member.id);
      return `
        <div class="team-row">
          ${avatar(member)}
          <span class="team-main">
            <span class="team-main-top"><strong>${esc(member.name)}</strong><span>${stats.done}/${stats.total} 完成</span></span>
            ${progressBar(stats.avg, member.score < SCORE_THRESHOLD ? 'rose' : stats.avg >= 70 ? 'teal' : '')}
          </span>
          <span class="score ${scoreClass(member.score)}" style="font-size:11px;font-weight:700">${member.score}</span>
        </div>`;
    }).join('');

  const activityItems = activities.slice(0, 5).map((item) => {
    const actor = getUser(item.userId);
    const icons = { progress: 'trending-up', comment: 'message-circle', review: 'check-square', score: 'award', complete: 'check-circle', create: 'plus', edit: 'edit', status: 'refresh-cw', check: 'check', delete: 'trash' };
    return `
      <div class="activity-item">
        <span class="activity-dot">${icon(icons[item.type] || 'activity')}</span>
        <span class="activity-copy"><strong>${esc(actor?.name || '系统')}</strong> ${esc(item.text)}<time>${timeAgo(item.createdAt)}</time></span>
      </div>`;
  }).join('');

  const newThisWeek = allTasks.filter((task) => Date.now() - new Date(task.createdAt).getTime() < 7 * 86400000).length;
  const trendValues = [41, 46, 44, 52, 57, 55, 63, overall];
  const heroMessage = due48
    ? `今天有 <strong>${due48} 项任务</strong>临近截止，团队整体进度 <strong>${overall}%</strong>。`
    : `目前有 <strong>${inProgress} 项任务</strong>正在推进，团队整体进度 <strong>${overall}%</strong>。`;

  const content = `
    ${pageHead({
      eyebrow: 'Dashboard',
      title: '工作台',
      description: `把注意力放在今天最重要的事情上，其余的交给 WorkManage。`,

      actions: `<a class="btn btn-secondary" href="#/projects">${icon('folder')}项目空间</a>
        <button class="btn btn-primary" data-action="new-task">${icon('plus')}新建任务</button>`
    })}

    <section class="hero">
      <div class="hero-copy">
        <span class="hero-eyebrow"><i class="dot"></i>${formatToday()} · 智能诊断课题组</span>
        <h2>${timeGreeting()}，${esc(user.name)}<span class="thin">，今天也一起把研究向前推一点。</span></h2>
        <p>${heroMessage}</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="#/tasks">${icon('play')}查看今日任务</a>
          <button class="btn btn-ghost" data-action="new-task">${icon('plus')}快速新建</button>
        </div>
      </div>
      <div class="hero-visual">
        <div class="hero-orbit" aria-hidden="true"></div>
        <div class="hero-ring">${ring(overall, 138, 8, '#ffffff', '总体进度')}</div>
        <div class="hero-float">
          <strong>+${Math.max(3, newThisWeek)} 项</strong>
          <span>${icon('trending-up')} 本周新增任务</span>
        </div>
      </div>
    </section>

    <div class="kpi-grid" style="margin-top:16px;margin-bottom:18px">
      <div class="kpi">
        <div class="kpi-head"><span class="kpi-label">进行中任务</span><span class="kpi-icon">${icon('layers')}</span></div>
        <div class="kpi-value"><strong>${inProgress}</strong><span>项</span></div>
        <div class="kpi-foot"><span class="up">${icon('arrow-up')}${newThisWeek} 项</span> 本周新增</div>
        ${sparkline([4, 5, 5, 6, 8, 7, inProgress], '#5468ff')}
      </div>
      <div class="kpi">
        <div class="kpi-head"><span class="kpi-label">本周到期</span><span class="kpi-icon">${icon('calendar')}</span></div>
        <div class="kpi-value"><strong>${dueWeek.length}</strong><span>项</span></div>
        <div class="kpi-foot"><span class="warn">${icon('clock')}${due48} 项</span> 48 小时内截止</div>
        ${sparkline([2, 3, 2, 4, 3, 5, dueWeek.length], '#ef9f37')}
      </div>
      <div class="kpi">
        <div class="kpi-head"><span class="kpi-label">逾期任务</span><span class="kpi-icon">${icon('alert-triangle')}</span></div>
        <div class="kpi-value"><strong>${overdue.length}</strong><span>项</span></div>
        <div class="kpi-foot"><span class="${overdue.length ? 'down' : 'up'}">${icon(overdue.length ? 'alert-circle' : 'check-circle')}${overdue.length ? '需要关注' : '节奏良好'}</span></div>
        ${sparkline([3, 2, 2, 1, 2, 1, overdue.length], '#e96178')}
      </div>
      <div class="kpi">
        <div class="kpi-head"><span class="kpi-label">团队均分</span><span class="kpi-icon">${icon('award')}</span></div>
        <div class="kpi-value"><strong>${avgScore}</strong><span>/ 100</span></div>
        <div class="kpi-foot"><span class="${blocked ? 'down' : 'up'}">${icon(blocked ? 'lock' : 'shield')}${blocked ? `${blocked} 人低于权限线` : '全员权限正常'}</span></div>
        ${sparkline([72, 74, 73, 75, 77, 76, avgScore], '#16b6a4')}
      </div>
    </div>

    <div class="dashboard-grid">
      <div class="dashboard-stack">
        <section class="card">
          <div class="panel-head">
            <div><h3>项目进度</h3><p>按整体完成度排序</p></div>
            <a class="link" href="#/projects">全部项目 ${icon('arrow-right')}</a>
          </div>
          <div class="project-list">${projectRows}</div>
        </section>

        <section class="card">
          <div class="panel-head">
            <div><h3>进度趋势</h3><p>近 8 周团队平均完成度</p></div>
            <span class="chip chip-teal">${icon('trending-up', 'icon-sm')}持续上升</span>
          </div>
          <div class="chart-wrap">${trendChart(trendValues, ['第1周', '第2周', '第3周', '第4周', '第5周', '第6周', '第7周', '本周'])}</div>
          <div class="chart-foot">
            <span class="legend">团队平均进度</span>
            <span>数据来自全部 ${allTasks.length} 项任务</span>
            <span class="delta">${icon('arrow-up', 'icon-sm')}较上月 +${Math.max(6, overall - 41)}%</span>
          </div>
        </section>
      </div>

      <div class="dashboard-stack">
        <section class="card">
          <div class="panel-head">
            <div><h3>今日聚焦</h3><p>按截止时间排序 · ${focusTasks.length} 项</p></div>
            <a class="link" href="#/tasks">全部 ${icon('arrow-right')}</a>
          </div>
          <div class="focus-list">${focusItems || emptyState({ iconName: 'check-circle', title: '今天没有待办', text: '团队节奏很好，可以去项目空间看看下一步计划。' })}</div>
        </section>

        <section class="card">
          <div class="panel-head">
            <div><h3>团队贡献</h3><p>任务完成度与综合评分</p></div>
            <a class="link" href="#/members">成员 ${icon('arrow-right')}</a>
          </div>
          <div class="team-list">${team}</div>
        </section>

        <section class="card">
          <div class="panel-head">
            <div><h3>最近动态</h3><p>课题组内的最新变化</p></div>
          </div>
          <div class="activity">${activityItems}</div>
        </section>
      </div>
    </div>`;

  return { content, title: '工作台' };
}

/* ==========================================================================
   Task center
   ========================================================================== */

function taskCard(task) {
  const project = getProject(task.projectId);
  const assignee = getUser(task.assigneeId);
  const due = dueMeta(task);
  return `
    <article class="task-card" draggable="true" data-task-card data-task-id="${task.id}" data-action="open-task" data-id="${task.id}" tabindex="0" role="button" aria-label="打开任务 ${esc(task.title)}">
      <div class="task-card-top">
        <span class="task-project" style="--project-color:${project?.color || '#5468ff'}">${esc(project?.name || '未归属项目')}</span>
        ${priorityChip(task.priority, true)}
      </div>
      <h4>${esc(task.title)}</h4>
      <div>
        <div class="progress-meta"><span>进度</span><strong>${task.progress}%</strong></div>
        ${progressBar(task.progress, task.status === 'done' ? 'teal' : '')}
      </div>
      <div class="task-card-foot">
        ${avatar(assignee, 'sm')}
        <span class="task-meta">${icon('check-square')}${task.subtasks.filter((item) => item.done).length}/${task.subtasks.length}</span>
        ${task.comments.length ? `<span class="task-comments">${icon('message-circle')}${task.comments.length}</span>` : ''}
        <span class="due ${due.tone}">${icon(due.icon)}${due.label}</span>
      </div>
    </article>`;
}

function taskTable(tasks) {
  if (!tasks.length) {
    return emptyState({ iconName: 'inbox', title: '没有匹配的任务', text: '试试调整筛选条件，或新建一个任务。' });
  }
  return `
    <div class="table-wrap">
      <table class="task-table">
        <thead><tr><th>任务</th><th>项目</th><th>负责人</th><th>截止时间</th><th>进度</th><th>状态</th></tr></thead>
        <tbody>
          ${tasks.map((task) => {
            const project = getProject(task.projectId);
            const assignee = getUser(task.assigneeId);
            const due = dueMeta(task);
            return `<tr data-action="open-task" data-id="${task.id}" tabindex="0">
              <td><span class="table-title"><strong>${esc(task.title)}</strong><span>${task.tags.map((tag) => `#${esc(tag)}`).join(' ') || '无标签'}</span></span></td>
              <td><span class="task-project" style="--project-color:${project?.color || '#5468ff'}">${esc(project?.name || '—')}</span></td>
              <td><span class="table-person">${avatar(assignee, 'sm')}${esc(assignee?.name || '待分配')}</span></td>
              <td><span class="due ${due.tone}">${icon(due.icon)}${due.label}</span></td>
              <td><span class="table-progress">${progressBar(task.progress, task.status === 'done' ? 'teal' : '')}<span>${task.progress}%</span></span></td>
              <td>${statusChip(task.status)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

export function renderTasks(user, filters = {}, viewMode = 'board') {
  const state = getState();
  const projects = state.projects;
  const users = state.users;
  const query = String(filters.q || '').trim().toLowerCase();
  const projectFilter = filters.project || 'all';
  const assigneeFilter = filters.assignee || 'all';
  const priorityFilter = filters.priority || 'all';

  const filtered = state.tasks
    .filter((task) => {
      if (projectFilter !== 'all' && task.projectId !== projectFilter) return false;
      if (assigneeFilter !== 'all' && task.assigneeId !== assigneeFilter) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (query) {
        const project = getProject(task.projectId);
        const assignee = getUser(task.assigneeId);
        const haystack = `${task.title} ${task.description} ${task.tags.join(' ')} ${project?.name || ''} ${assignee?.name || ''}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const order = { doing: 0, review: 1, todo: 2, done: 3 };
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      return new Date(a.dueDate) - new Date(b.dueDate);
    });

  const statuses = ['todo', 'doing', 'review', 'done'];
  const columns = statuses.map((status) => {
    const list = filtered.filter((task) => task.status === status);
    return `
      <section class="kanban-col" data-drop-status="${status}" aria-label="${STATUS_META[status].label}">
        <div class="kanban-head">
          <span class="kanban-dot"></span>
          <strong>${STATUS_META[status].label}</strong>
          <span class="kanban-count">${list.length}</span>
          <button class="kanban-add" data-action="new-task" aria-label="在${STATUS_META[status].label}中新建任务">${icon('plus')}</button>
        </div>
        <div class="kanban-body">
          ${list.map(taskCard).join('') || '<div class="kanban-empty">拖拽任务到这里</div>'}
        </div>
      </section>`;
  }).join('');

  const filterCount = filtered.length;
  const total = state.tasks.length;
  const activeFilterCount = [projectFilter !== 'all', assigneeFilter !== 'all', priorityFilter !== 'all', Boolean(query)].filter(Boolean).length;

  const content = `
    ${pageHead({
      eyebrow: 'Task center',
      title: '任务中心',
      description: `共 ${total} 项任务${activeFilterCount ? `，当前筛选出 ${filterCount} 项` : '，拖动卡片即可更新状态'}。`,
      actions: `<button class="btn btn-secondary" data-action="open-search">${icon('search')}搜索</button>
        <button class="btn btn-primary" data-action="new-task">${icon(canCreate(user) ? 'plus' : 'lock')}新建任务</button>`
    })}

    ${!canCreate(user) ? `<div class="banner rose" style="margin-bottom:15px">${icon('lock')}<div><strong>创建任务权限已暂停</strong><p>你当前评分 ${user.score} 分，低于 ${SCORE_THRESHOLD} 分权限线。可以继续更新任务、评论和接受评分；当综合评分恢复到 ${SCORE_THRESHOLD} 分及以上时权限自动恢复。</p></div></div>` : ''}

    <div class="toolbar">
      <div class="toolbar-search">
        ${icon('search')}
        <input type="search" placeholder="搜索任务、标签或负责人…" value="${esc(filters.q || '')}" data-filter="task-q" aria-label="搜索任务">
      </div>
      <select class="select" data-filter="task-project" aria-label="按项目筛选">
        <option value="all">全部项目</option>
        ${projects.map((project) => `<option value="${project.id}" ${projectFilter === project.id ? 'selected' : ''}>${esc(project.name)}</option>`).join('')}
      </select>
      <select class="select" data-filter="task-assignee" aria-label="按负责人筛选">
        <option value="all">全部成员</option>
        ${users.map((member) => `<option value="${member.id}" ${assigneeFilter === member.id ? 'selected' : ''}>${esc(member.name)}</option>`).join('')}
      </select>
      ${['all', 'high', 'medium', 'low'].map((priority) => `
        <button class="filter-chip ${priorityFilter === priority ? 'active' : ''}" data-action="filter-priority" data-value="${priority}">
          ${priority === 'all' ? '全部优先级' : PRIORITY_META[priority].label}
        </button>`).join('')}
      <span class="toolbar-spacer"></span>
      <span class="toolbar-meta">${filterCount} / ${total} 项</span>
      <div class="view-toggle" role="group" aria-label="视图切换">
        <button class="${viewMode === 'board' ? 'active' : ''}" data-action="task-view" data-value="board" aria-label="看板视图" title="看板视图">${icon('columns')}</button>
        <button class="${viewMode === 'list' ? 'active' : ''}" data-action="task-view" data-value="list" aria-label="列表视图" title="列表视图">${icon('list')}</button>
      </div>
    </div>

    ${viewMode === 'board'
      ? `<div class="kanban">${columns}</div>`
      : `<div class="card" style="margin-top:15px">${taskTable(filtered)}</div>`}`;

  return { content, title: '任务中心' };
}

/* ==========================================================================
   Projects
   ========================================================================== */

export function renderProjects(user) {
  const state = getState();
  const projects = state.projects;
  const allStats = projects.map((project) => projectStats(project.id));
  const totalTasks = allStats.reduce((sum, item) => sum + item.total, 0);
  const avgProgress = projects.length
    ? Math.round(allStats.reduce((sum, item) => sum + item.progress, 0) / projects.length)
    : 0;

  const cards = projects.map((project) => {
    const stats = projectStats(project.id);
    const tasks = projectTasks(project.id);
    const end = daysUntil(project.endDate);
    return `
      <a class="card card-pad card-hover project-card" href="#/projects/${project.id}" data-action="open-project" data-id="${project.id}" style="--pc:${project.color}">
        <div class="project-card-top">
          ${projectMark(project)}
          <div class="project-card-title">
            <h3>${esc(project.name)}</h3>
            <span>${esc(project.code)}</span>
          </div>
          <span class="chip ${stats.overdue ? 'chip-rose' : 'chip-teal'}">${stats.overdue ? `${stats.overdue} 项风险` : '进展正常'}</span>
        </div>
        <p>${esc(project.description)}</p>
        <div class="progress-meta"><span>整体进度</span><strong>${stats.progress}%</strong></div>
        <div class="progress"><span style="width:${stats.progress}%;background:${project.color}"></span></div>
        <div class="project-card-stats">
          <span class="project-stat"><strong>${stats.total}</strong><span>任务</span></span>
          <span class="project-stat"><strong>${stats.done}</strong><span>已完成</span></span>
          <span class="project-stat"><strong>${stats.active}</strong><span>进行中</span></span>
          <span class="project-stat"><strong>${stats.overdue}</strong><span>逾期</span></span>
        </div>
        <div class="project-card-foot">
          ${avatarStack(project.memberIds, 4)}
          <span class="due ${end < 0 ? 'danger' : end <= 7 ? 'warn' : ''}">${icon('calendar')}${end < 0 ? `已超期 ${Math.abs(end)} 天` : `${end} 天后截止`}</span>
        </div>
      </a>`;
  }).join('');

  const content = `
    ${pageHead({
      eyebrow: 'Project space',
      title: '项目空间',
      description: '从课题全局看到每一条任务线，及时识别风险与瓶颈。',
      actions: `<button class="btn btn-secondary" data-action="open-search">${icon('search')}搜索项目</button>
        <button class="btn btn-primary" data-action="new-project">${icon('plus')}新建项目</button>`
    })}

    <section class="card" style="padding:18px 20px;margin-bottom:18px;display:flex;align-items:center;gap:26px;flex-wrap:wrap">
      <div style="display:flex;align-items:center;gap:12px;min-width:220px">
        <div class="icon-tile violet">${icon('layers')}</div>
        <div><div style="font-size:10px;color:var(--muted-2);letter-spacing:.06em;text-transform:uppercase">Active portfolio</div><strong style="font-family:var(--font-display);font-size:16px;letter-spacing:-.02em">${projects.length} 个在研项目</strong></div>
      </div>
      <div style="height:32px;width:1px;background:var(--line)"></div>
      <div><div style="font-size:10px;color:var(--muted-2)">全部任务</div><strong style="font-family:var(--font-display);font-size:17px">${totalTasks}</strong></div>
      <div><div style="font-size:10px;color:var(--muted-2)">平均进度</div><strong style="font-family:var(--font-display);font-size:17px">${avgProgress}%</strong></div>
      <div><div style="font-size:10px;color:var(--muted-2)">参与成员</div><strong style="font-family:var(--font-display);font-size:17px">${state.users.length}</strong></div>
      <span style="margin-left:auto" class="chip chip-brand">${icon('sparkles', 'icon-sm')}Beta 数据为演示用例</span>
    </section>

    <div class="project-grid">${cards || emptyState({ iconName: 'folder', title: '还没有项目', text: '创建第一个项目，把课题拆成可推进的任务。' })}</div>`;

  return { content, title: '项目空间' };
}

function gantt(project, tasks) {
  if (!tasks.length) {
    return emptyState({ iconName: 'bar-chart', title: '暂无任务可展示', text: '为项目添加任务后，这里会自动生成甘特图。' });
  }
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const starts = tasks.map((task) => new Date(task.startDate).getTime());
  const ends = tasks.map((task) => new Date(task.dueDate).getTime());
  const minTime = Math.min(projectStart.getTime(), ...starts);
  const maxTime = Math.max(projectEnd.getTime(), ...ends);

  const startOfWeek = (value) => {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    const day = (date.getDay() + 6) % 7;
    date.setDate(date.getDate() - day);
    return date;
  };
  const rangeStart = startOfWeek(minTime);
  let rangeEnd = startOfWeek(maxTime);
  rangeEnd = new Date(rangeEnd.getTime() + 7 * 86400000);
  const totalDays = Math.max(14, Math.round((rangeEnd - rangeStart) / 86400000));
  const weeks = Math.ceil(totalDays / 7);
  const dayPercent = 100 / totalDays;

  const weekLabels = Array.from({ length: weeks }, (_, index) => {
    const date = new Date(rangeStart.getTime() + index * 7 * 86400000);
    return `${date.getMonth() + 1}.${date.getDate()}`;
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayOffset = ((today - rangeStart) / 86400000) * dayPercent;
  const todayLine = todayOffset >= 0 && todayOffset <= 100
    ? `<div class="gantt-today" style="left:calc(var(--gantt-label, 210px) + (100% - var(--gantt-label, 210px)) * ${todayOffset / 100})"></div>`
    : '';

  const rows = [...tasks]
    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
    .map((task) => {
      const start = Math.max(0, ((new Date(task.startDate).getTime() - rangeStart.getTime()) / 86400000) * dayPercent);
      const end = Math.max(start + 2, ((new Date(task.dueDate).getTime() + 86400000 - rangeStart.getTime()) / 86400000) * dayPercent);
      const width = Math.min(100 - start, end - start);
      const label = width > 13 ? `${task.progress}%` : '';
      return `
        <div class="gantt-row">
          <div class="gantt-label"><i class="project-dot" style="background:${task.status === 'done' ? 'var(--teal)' : project.color}"></i><span title="${esc(task.title)}">${esc(task.title)}</span></div>
          <div class="gantt-track">
            <div class="gantt-bar" data-action="open-task" data-id="${task.id}" style="left:${start}%;width:${width}%;--pc:${task.status === 'done' ? 'var(--teal)' : project.color};background:${rgba(task.status === 'done' ? '#16b6a4' : project.color, 0.15)}" title="${esc(task.title)} · ${task.progress}%">
              <i style="width:${task.progress}%"></i>
              ${label ? `<em>${label}</em>` : ''}
            </div>
          </div>
        </div>`;
    }).join('');

  return `
    <div class="gantt">
      <div class="gantt-inner" style="--gantt-label:210px">
        <div class="gantt-head">
          <div class="gantt-head-label">任务 / 周期</div>
          <div class="gantt-weeks" style="grid-template-columns:repeat(${weeks}, 1fr)">
            ${weekLabels.map((label, index) => `<div class="gantt-week">${index === 0 ? `${label} 起` : label}</div>`).join('')}
          </div>
        </div>
        <div class="gantt-body" style="position:relative">
          ${todayLine}
          ${rows}
        </div>
      </div>
      <div class="gantt-legend">
        <span><i style="background:${project.color}"></i>进行中</span>
        <span><i class="done"></i>已完成</span>
        <span><i class="today"></i>今天</span>
        <span style="margin-left:auto">共 ${tasks.length} 项任务 · ${weeks} 周视图</span>
      </div>
    </div>`;
}

function projectOverview(project, stats) {
  const tasks = projectTasks(project.id);
  const members = project.memberIds.map(getUser).filter(Boolean);
  const owner = getUser(project.ownerId);
  const statusCounts = ['todo', 'doing', 'review', 'done'].map((status) => ({
    status,
    count: tasks.filter((task) => task.status === status).length
  }));

  const milestones = project.milestones.map((milestone) => {
    const done = milestone.status === 'done';
    const current = milestone.status === 'current';
    return `
      <div class="milestone ${done ? 'done' : ''} ${current ? 'current' : ''}">
        <span class="milestone-dot">${done ? icon('check') : ''}</span>
        <span class="milestone-copy"><strong>${esc(milestone.title)}</strong><span>${done ? '已完成' : current ? '当前阶段' : '待推进'}</span></span>
        <span class="due ${done ? 'ok' : current ? 'warn' : ''}">${formatDate(milestone.date)}</span>
      </div>`;
  }).join('');

  return `
    <div class="info-grid" style="margin-bottom:16px">
      <div class="info-cell"><span>全部任务</span><strong>${stats.total}</strong><small>含已完成</small></div>
      <div class="info-cell"><span>已完成</span><strong>${stats.done}</strong><small>${stats.total ? Math.round((stats.done / stats.total) * 100) : 0}% 完成率</small></div>
      <div class="info-cell"><span>进行中</span><strong>${stats.active}</strong><small>含待审核</small></div>
      <div class="info-cell"><span>逾期风险</span><strong style="color:${stats.overdue ? 'var(--rose)' : 'var(--teal)'}">${stats.overdue}</strong><small>${stats.overdue ? '需要负责人关注' : '当前无逾期'}</small></div>
    </div>

    <div class="project-layout">
      <div class="dashboard-stack">
        <section class="card card-pad">
          <div class="section-head"><h2>里程碑</h2><span class="chip">${project.milestones.filter((item) => item.status === 'done').length}/${project.milestones.length} 已完成</span></div>
          <div class="milestones">${milestones || emptyState({ iconName: 'flag', title: '暂无里程碑', text: '可以在项目推进中逐步补充关键节点。' })}</div>
        </section>

        <section class="card card-pad">
          <div class="section-head"><h2>任务状态分布</h2><span class="link" data-action="project-tab" data-tab="tasks">查看全部 ${icon('arrow-right')}</span></div>
          <div style="display:flex;flex-direction:column;gap:13px">
            ${statusCounts.map(({ status, count }) => {
              const percent = stats.total ? Math.round((count / stats.total) * 100) : 0;
              const tone = status === 'done' ? 'teal' : status === 'review' ? 'amber' : status === 'doing' ? '' : 'violet';
              return `<div>
                <div class="progress-meta"><span>${STATUS_META[status].label}</span><strong>${count} 项 · ${percent}%</strong></div>
                ${progressBar(percent, tone)}
              </div>`;
            }).join('')}
          </div>
        </section>
      </div>

      <div class="dashboard-stack">
        <section class="card card-pad">
          <div class="section-head"><h2>项目成员</h2><span class="chip">${members.length} 人</span></div>
          <div class="member-mini-list">
            ${members.map((member) => `
              <div class="member-mini" data-action="open-member" data-id="${member.id}" role="button" tabindex="0">
                ${avatar(member)}
                <span class="member-mini-copy"><strong>${esc(member.name)} ${member.id === project.ownerId ? '<span class="chip chip-violet" style="height:17px;font-size:8px">负责人</span>' : ''}</strong><span>${esc(member.title)}</span></span>
                <span class="score ${scoreClass(member.score)}">${member.score}</span>
              </div>`).join('')}
          </div>
        </section>

        <section class="card card-pad">
          <div class="section-head"><h2>项目信息</h2></div>
          <div class="profile-info" style="margin-top:0;border-top:0">
            <div class="profile-info-row">${icon('hash')}<span>项目编号</span><strong style="font-family:var(--mono);font-size:10.5px">${esc(project.code)}</strong></div>
            <div class="profile-info-row">${icon('user')}<span>负责人</span><strong>${esc(owner?.name || '—')}</strong></div>
            <div class="profile-info-row">${icon('calendar')}<span>项目周期</span><strong>${formatDateRange(project.startDate, project.endDate)}</strong></div>
            <div class="profile-info-row">${icon('flag')}<span>项目标签</span><strong>${project.tags.map((tag) => `<span class="chip" style="margin-right:4px">${esc(tag)}</span>`).join('')}</strong></div>
          </div>
          <p style="margin-top:14px;color:var(--muted);font-size:10.5px;line-height:1.7">${esc(project.description)}</p>
        </section>
      </div>
    </div>`;
}

export function renderProjectDetail(project, user, tab = 'overview') {
  if (!project) {
    return {
      content: `${pageHead({ eyebrow: 'Projects', title: '项目不存在', description: '该项目可能已被删除。', actions: '<a class="btn btn-secondary" href="#/projects">返回项目空间</a>' })}${emptyState({ iconName: 'folder', title: '找不到这个项目', text: '返回项目空间，选择一个正在推进的课题。' })}`,
      title: '项目不存在'
    };
  }
  const stats = projectStats(project.id);
  const tasks = projectTasks(project.id);
  const owner = getUser(project.ownerId);
  const endDays = daysUntil(project.endDate);

  let tabContent = '';
  if (tab === 'tasks') {
    tabContent = `<div class="card">${taskTable([...tasks].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)))}</div>`;
  } else if (tab === 'gantt') {
    tabContent = `<section class="card card-pad"><div class="section-head"><h2>项目甘特图</h2><p>任务条长度表示起止时间，内层深色为当前进度。</p><span class="link" data-action="new-task" data-project="${project.id}">${icon('plus')}添加任务</span></div>${gantt(project, tasks)}</section>`;
  } else if (tab === 'members') {
    tabContent = `<div class="member-grid">${project.memberIds.map(getUser).filter(Boolean).map((member) => {
      const mstats = userStats(member.id);
      return `<article class="card card-pad card-hover member-card" data-action="open-member" data-id="${member.id}" role="button" tabindex="0" style="--mc:${member.color}">
        <div class="member-card-top">
          ${avatar(member, 'lg')}
          <div class="member-card-copy"><h3>${esc(member.name)} ${member.role === 'owner' ? '<span class="status-pill owner">负责人</span>' : ''}</h3><p>${esc(member.title)}</p></div>
          ${scoreRing(member.score, 44)}
        </div>
        <div class="member-stats">
          <div class="member-stat"><strong>${mstats.total}</strong><span>负责任务</span></div>
          <div class="member-stat"><strong>${mstats.done}</strong><span>已完成</span></div>
          <div class="member-stat"><strong>${mstats.avg}%</strong><span>平均进度</span></div>
        </div>
        <div class="member-card-foot"><span class="status-pill ${member.score < SCORE_THRESHOLD ? 'bad' : 'ok'}">${member.score < SCORE_THRESHOLD ? '权限受限' : '权限正常'}</span><span class="link">查看评分 ${icon('arrow-right')}</span></div>
      </article>`;
    }).join('')}</div>`;
  } else {
    tabContent = projectOverview(project, stats);
  }

  const content = `
    <section class="project-hero" style="--pc:${project.color}">
      <div class="project-hero-main">
        <div class="crumbs"><a href="#/projects">项目空间</a>${icon('chevron-right')}<span>${esc(project.code)}</span></div>
        <h1>${esc(project.name)}</h1>
        <p>${esc(project.description)}</p>
        <div class="project-hero-meta">
          <span class="chip bright">${icon('user', 'icon-sm')}${esc(owner?.name || '—')} 负责</span>
          <span class="chip">${icon('calendar', 'icon-sm')}${formatDateRange(project.startDate, project.endDate)}</span>
          <span class="chip">${icon('layers', 'icon-sm')}${stats.total} 项任务</span>
          ${endDays >= 0 ? `<span class="chip">${icon('clock', 'icon-sm')}${endDays} 天后截止</span>` : `<span class="chip">${icon('alert-triangle', 'icon-sm')}已超期 ${Math.abs(endDays)} 天</span>`}
        </div>
      </div>
      <div class="project-hero-side">
        ${avatarStack(project.memberIds, 5)}
        <div class="project-hero-ring">${ring(stats.progress, 110, 7, '#ffffff', '整体进度')}</div>
      </div>
    </section>

    <div class="tabs" role="tablist">
      ${[
        ['overview', '概览', ''],
        ['tasks', '任务', tasks.length],
        ['gantt', '甘特图', ''],
        ['members', '成员', project.memberIds.length]
      ].map(([key, label, count]) => `<button class="tab ${tab === key ? 'active' : ''}" data-action="project-tab" data-tab="${key}" role="tab" aria-selected="${tab === key}">${label}${count !== '' ? `<span class="count">${count}</span>` : ''}</button>`).join('')}
      <span style="margin-left:auto;display:flex;gap:8px;padding-bottom:6px">
        <button class="btn btn-secondary btn-sm" data-action="new-task" data-project="${project.id}">${icon('plus')}添加任务</button>
      </span>
    </div>

    ${tabContent}`;

  return { content, title: project.name };
}

/* ==========================================================================
   Members
   ========================================================================== */

export function renderMembers(user) {
  const state = getState();
  const members = state.users;
  const blocked = members.filter((member) => member.score < SCORE_THRESHOLD);
  const avg = Math.round(members.reduce((sum, member) => sum + member.score, 0) / (members.length || 1));

  const cards = members.map((member) => {
    const stats = userStats(member.id);
    const isLow = member.score < SCORE_THRESHOLD;
    return `
      <article class="card card-pad card-hover member-card" data-action="open-member" data-id="${member.id}" role="button" tabindex="0" style="--mc:${member.color}">
        <div class="member-card-top">
          ${avatar(member, 'lg')}
          <div class="member-card-copy">
            <h3>${esc(member.name)} ${member.role === 'owner' ? '<span class="status-pill owner">负责人</span>' : ''}</h3>
            <p>${esc(member.title)}</p>
          </div>
          <span class="member-card-score">${scoreRing(member.score, 44)}</span>
        </div>
        <div class="member-stats">
          <div class="member-stat"><strong>${stats.total}</strong><span>负责任务</span></div>
          <div class="member-stat"><strong>${stats.done}</strong><span>已完成</span></div>
          <div class="member-stat"><strong>${stats.avg}%</strong><span>平均进度</span></div>
        </div>
        <div class="member-card-foot">
          <span class="status-pill ${isLow ? 'bad' : 'ok'}">${isLow ? '低于权限线' : member.score >= 80 ? '表现优秀' : '权限正常'}</span>
          <span class="link">评分详情 ${icon('arrow-right')}</span>
        </div>
      </article>`;
  }).join('');

  const content = `
    ${pageHead({
      eyebrow: 'Members',
      title: '课题组成员',
      description: '用透明的评分与权限规则，让贡献被看见，也让协作更可持续。',
      actions: `<button class="btn btn-secondary" data-action="invite-member">${icon('user-plus')}邀请成员</button>
        <button class="btn btn-primary" data-action="open-search">${icon('search')}查找成员</button>`
    })}

    <div class="score-rule">
      <span class="score-rule-icon">${icon('award')}</span>
      <div class="score-rule-copy">
        <strong>评分与创建任务权限联动</strong>
        <p>成员综合评分低于 ${SCORE_THRESHOLD} 分时，将暂停创建任务权限；评分恢复后权限自动恢复。当前团队均分 <b>${avg}</b> 分，${blocked.length ? `<b style="color:var(--rose)">${blocked.map((item) => esc(item.name)).join('、')}</b> 低于权限线。` : '全员权限正常。'}</p>
      </div>
      <div class="score-scale">
        <div class="score-scale-bar"></div>
        <div class="score-scale-labels"><span>0</span><span>60 权限线</span><span>100</span></div>
      </div>
    </div>

    ${blocked.length ? `<div class="banner rose" style="margin-bottom:16px">${icon('shield-off')}<div><strong>${blocked.length} 位成员暂不可创建任务</strong><p>${blocked.map((item) => `${esc(item.name)}（${item.score} 分）`).join('、')}。完成一次组内评分或负责人复评后，综合评分达到 ${SCORE_THRESHOLD} 分即可恢复。</p></div></div>` : ''}

    <div class="member-grid">${cards}</div>

    <div class="card card-pad" style="margin-top:16px">
      <div class="section-head"><h2>评分机制说明</h2><span class="chip chip-brand">Beta</span></div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">
        <div>${iconTile('target', 'teal')}<strong style="display:block;margin-top:9px;font-size:12px">质量与权限关联</strong><p style="margin-top:3px;color:var(--muted);font-size:10.5px;line-height:1.7">评分低于 60 分时限制创建任务，避免低质量任务稀释团队注意力。</p></div>
        <div>${iconTile('trending-up')}<strong style="display:block;margin-top:9px;font-size:12px">持续激励进步</strong><p style="margin-top:3px;color:var(--muted);font-size:10.5px;line-height:1.7">阶段评分与任务完成情况共同决定综合分，恢复权限只需一次可信交付。</p></div>
        <div>${iconTile('shield', 'violet')}<strong style="display:block;margin-top:9px;font-size:12px">可追溯的评价</strong><p style="margin-top:3px;color:var(--muted);font-size:10.5px;line-height:1.7">每条评分保留评价人与时间，负责人可据此发起复评，减少主观争议。</p></div>
      </div>
    </div>`;

  return { content, title: '课题组成员' };
}

/* ==========================================================================
   Messages
   ========================================================================== */

const NOTIFICATION_META = {
  comment: { icon: 'message-circle', tone: '' },
  deadline: { icon: 'clock', tone: 'amber' },
  score: { icon: 'award', tone: 'violet' },
  review: { icon: 'check-square', tone: 'teal' },
  system: { icon: 'sparkles', tone: '' },
  milestone: { icon: 'flag', tone: 'teal' },
  task: { icon: 'briefcase', tone: '' }
};

function notificationItem(item) {
  const meta = NOTIFICATION_META[item.type] || NOTIFICATION_META.system;
  return `
    <article class="message-item ${item.read ? '' : 'unread'}" data-action="open-notification" data-id="${item.id}" role="button" tabindex="0">
      <span class="message-icon ${meta.tone}">${icon(meta.icon)}</span>
      <span class="message-main">
        <span class="message-main-top"><strong>${esc(item.title)}</strong>${item.read ? '' : '<i class="dot"></i>'}<time>${timeAgo(item.createdAt)}</time></span>
        <p>${esc(item.body)}</p>
        <span class="msg-action">${item.type === 'score' ? '查看成员评分' : item.type === 'deadline' ? '打开任务中心' : '查看详情'} ${icon('arrow-right')}</span>
      </span>
      ${item.read ? '' : '<i class="unread-dot"></i>'}
    </article>`;
}

export function renderMessages(user, tab = 'all') {
  const state = getState();
  const unread = state.notifications.filter((item) => !item.read);
  const list = tab === 'unread' ? unread : state.notifications;
  const today = list.filter((item) => Date.now() - new Date(item.createdAt).getTime() < 86400000);
  const earlier = list.filter((item) => Date.now() - new Date(item.createdAt).getTime() >= 86400000);

  const content = `
    ${pageHead({
      eyebrow: 'Inbox',
      title: '消息通知',
      description: unread.length ? `你有 ${unread.length} 条未读消息，及时同步能让协作更顺畅。` : '所有消息都已读完，保持这个节奏。',
      actions: `<button class="btn btn-secondary" data-action="mark-all-read" ${unread.length ? '' : 'disabled'}>${icon('check-square')}全部已读</button>
        <button class="btn btn-primary" data-action="new-task">${icon('plus')}新建任务</button>`
    })}

    <div class="message-toolbar">
      <div class="segmented" role="tablist">
        <button class="${tab === 'all' ? 'active' : ''}" data-action="message-tab" data-value="all" role="tab">全部 <span style="color:var(--muted-2)">${state.notifications.length}</span></button>
        <button class="${tab === 'unread' ? 'active' : ''}" data-action="message-tab" data-value="unread" role="tab">未读 <span style="color:var(--rose)">${unread.length}</span></button>
      </div>
      <span style="margin-left:auto;color:var(--muted-2);font-size:10px">通知会保留在本地浏览器中</span>
    </div>

    ${list.length ? `
      <div class="card message-list">
        ${today.length ? `<div style="padding:12px 20px 6px;color:var(--muted-2);font-size:9px;letter-spacing:.09em;text-transform:uppercase">今天</div>${today.map(notificationItem).join('')}` : ''}
        ${earlier.length ? `<div style="padding:12px 20px 6px;color:var(--muted-2);font-size:9px;letter-spacing:.09em;text-transform:uppercase;border-top:${today.length ? '1px solid var(--line)' : '0'}">更早</div>${earlier.map(notificationItem).join('')}` : ''}
      </div>` : `<div class="card">${emptyState({ iconName: 'check-circle', title: tab === 'unread' ? '没有未读消息' : '消息箱是空的', text: tab === 'unread' ? '所有消息都已处理完毕。' : '新的任务分配、评论和评分会出现在这里。' })}</div>`}`;

  return { content, title: '消息通知' };
}

/* ==========================================================================
   Profile
   ========================================================================== */

export function renderProfile(user) {
  const state = getState();
  const stats = userStats(user.id);
  const active = userTasks(user.id).filter((task) => task.status !== 'done');
  const isLow = user.score < SCORE_THRESHOLD;

  const content = `
    ${pageHead({
      eyebrow: 'Account',
      title: '个人中心',
      description: '管理你的演示身份、通知偏好与本地数据。',
      actions: `<button class="btn btn-secondary" data-action="switch-account">${icon('users')}切换演示身份</button>
        <button class="btn btn-primary" data-action="new-task">${icon(canCreate(user) ? 'plus' : 'lock')}新建任务</button>`
    })}

    <div class="profile-layout">
      <section class="card profile-card">
        <div class="profile-card-inner">
          <div class="profile-avatar-row">
            ${avatar(user, 'xxl')}
            <div class="profile-avatar-copy">
              <h2>${esc(user.name)} ${user.role === 'owner' ? '<span class="status-pill owner">负责人</span>' : ''}</h2>
              <p>${esc(user.title)} · ${esc(user.organization)}</p>
            </div>
          </div>
          <div class="profile-tags">
            <span class="chip chip-brand">${icon('award', 'icon-sm')}综合评分 ${user.score}</span>
            <span class="status-pill ${isLow ? 'bad' : 'ok'}">${isLow ? '创建任务权限受限' : '创建任务权限正常'}</span>
            <span class="chip">${icon('hash', 'icon-sm')}${esc(user.studentId)}</span>
          </div>
          <p class="profile-bio">${esc(user.bio)}</p>

          <div class="profile-info">
            <div class="profile-info-row">${icon('mail')}<span>邮箱</span><strong>${esc(user.email)}</strong></div>
            <div class="profile-info-row">${icon('smartphone')}<span>电话</span><strong>${esc(user.phone)}</strong></div>
            <div class="profile-info-row">${icon('briefcase')}<span>角色</span><strong>${user.role === 'owner' ? '项目负责人' : '课题组成员'}</strong></div>
            <div class="profile-info-row">${icon('calendar')}<span>加入时间</span><strong>${formatDate(user.joinedAt, { withYear: true })}</strong></div>
          </div>

          <div class="profile-stat-grid">
            <div class="profile-stat"><strong>${stats.total}</strong><span>负责任务</span></div>
            <div class="profile-stat"><strong>${stats.done}</strong><span>已完成</span></div>
            <div class="profile-stat"><strong>${stats.avg}%</strong><span>平均进度</span></div>
          </div>
        </div>
      </section>

      <div class="dashboard-stack">
        <section class="card card-pad">
          <div class="section-head"><h2>我的进行中任务</h2><a class="link" href="#/tasks">全部任务 ${icon('arrow-right')}</a></div>
          ${active.length ? `<div class="member-tasks">${active.slice(0, 5).map((task) => {
            const project = getProject(task.projectId);
            return `<div class="member-task" data-action="open-task" data-id="${task.id}" role="button" tabindex="0">
              ${statusDot(task.status)}
              <span>${esc(task.title)}</span>
              <span class="chip" style="height:20px;font-size:9px">${esc(project?.name || '')}</span>
              <time>${dueMeta(task).label}</time>
            </div>`;
          }).join('')}</div>` : emptyState({ iconName: 'check-circle', title: '没有进行中的任务', text: '可以到任务中心接取新的工作。' })}
        </section>

        <section class="card card-pad">
          <div class="section-head"><h2>偏好与通知</h2></div>
          <div class="settings-list">
            <div class="setting-row">
              ${iconTile('inbox')}
              <div class="setting-copy"><strong>每周进度摘要</strong><span>每周一生成团队进度与风险摘要</span></div>
              <label class="check"><input type="checkbox" data-setting="weeklyDigest" ${state.settings.weeklyDigest ? 'checked' : ''}><span style="font-size:10px">开启</span></label>
            </div>
            <div class="setting-row">
              ${iconTile('layout', 'violet')}
              <div class="setting-copy"><strong>紧凑模式</strong><span>减少卡片留白，适合小屏幕浏览</span></div>
              <label class="check"><input type="checkbox" data-setting="compact" ${state.settings.compact ? 'checked' : ''}><span style="font-size:10px">开启</span></label>
            </div>
            <div class="setting-row">
              ${iconTile('database', 'teal')}
              <div class="setting-copy"><strong>导出演示数据</strong><span>下载当前浏览器中的 JSON 数据副本</span></div>
              <button class="btn btn-secondary btn-sm" data-action="export-data">${icon('download')}导出</button>
            </div>
            <div class="setting-row">
              ${iconTile('rotate-ccw', 'amber')}
              <div class="setting-copy"><strong>关于测试版</strong><span>版本 0.9 Beta · 2024 大创项目</span></div>
              <button class="btn btn-secondary btn-sm" data-action="about">${icon('info')}说明</button>
            </div>
          </div>
          <div class="danger-zone">
            <strong>重置演示数据</strong>
            <p>清空本地修改，恢复初始任务、项目与评分。此操作不可撤销。</p>
            <button class="btn btn-danger btn-sm" data-action="reset-demo">${icon('refresh-cw')}恢复初始数据</button>
          </div>
        </section>

        <section class="card card-pad" style="display:flex;align-items:center;gap:12px">
          ${iconTile('log-out', 'rose')}
          <div class="setting-copy"><strong>退出当前账号</strong><span>退出后仍可随时用演示身份重新登录</span></div>
          <button class="btn btn-secondary btn-sm" data-action="logout">${icon('log-out')}退出</button>
        </section>
      </div>
    </div>`;

  return { content, title: '个人中心' };
}

/* ==========================================================================
   Task drawer & forms
   ========================================================================== */

export function renderTaskDrawer(task, user) {
  if (!task) return '';
  const state = getState();
  const project = getProject(task.projectId);
  const assignee = getUser(task.assigneeId);
  const creator = getUser(task.creatorId);
  const due = dueMeta(task);
  const projectActivities = state.activities.filter((item) => item.taskId === task.id).slice(0, 4);
  const canEdit = canCreate(user) || task.creatorId === user.id;

  return `
    <div class="overlay drawer-overlay" data-overlay="task">
      <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <header class="drawer-head">
          <div class="drawer-head-copy">
            <div class="drawer-tags">
              <span class="task-project" style="--project-color:${project?.color || '#5468ff'}">${esc(project?.name || '未归属项目')}</span>
              <span class="chip">${esc(project?.code || '')}</span>
              ${statusChip(task.status)}
            </div>
            <h2 id="drawer-title">${esc(task.title)}</h2>
          </div>
          <button class="modal-close" data-action="close-overlay" aria-label="关闭任务详情">${icon('x')}</button>
        </header>

        <div class="drawer-body">
          <section class="drawer-section">
            <div class="drawer-section-label">${icon('file-text')}任务说明</div>
            <p class="drawer-desc">${esc(task.description || '暂无任务说明。')}</p>
          </section>

          <section class="drawer-section">
            <div class="drawer-section-label">${icon('target')}进度更新 <span class="subtask-count">${task.progress}%</span></div>
            <div class="drawer-progress-panel">
              <div class="drawer-progress-top">
                <span class="drawer-progress-value" data-progress-value>${task.progress}<small>%</small></span>
                <span class="drawer-progress-note">${due.tone === 'danger' ? `<span style="color:var(--rose)">${due.label}</span>` : due.label}<br>拖动滑块即可同步</span>
              </div>
              <input class="range" type="range" min="0" max="100" step="5" value="${task.progress}" style="--range:${task.progress}%" data-progress-range data-id="${task.id}" aria-label="任务进度">
              <div class="quick-progress">
                ${[0, 25, 50, 75, 100].map((value) => `<button type="button" data-action="set-progress" data-id="${task.id}" data-value="${value}">${value === 100 ? '完成' : `${value}%`}</button>`).join('')}
              </div>
            </div>
          </section>

          ${task.subtasks.length ? `
            <section class="drawer-section">
              <div class="drawer-section-label">${icon('check-square')}子任务 <span class="subtask-count">${task.subtasks.filter((item) => item.done).length}/${task.subtasks.length}</span></div>
              <div class="subtasks">
                ${task.subtasks.map((item) => `
                  <div class="subtask ${item.done ? 'done' : ''}">
                    <button class="subtask-check ${item.done ? 'done' : ''}" data-action="toggle-subtask" data-task="${task.id}" data-id="${item.id}" aria-label="${item.done ? '取消完成' : '完成'}：${esc(item.title)}">${icon('check')}</button>
                    <span class="subtask-text">${esc(item.title)}</span>
                  </div>`).join('')}
              </div>
            </section>` : ''}

          <section class="drawer-section">
            <div class="drawer-section-label">${icon('info')}任务信息</div>
            <div class="drawer-meta-grid">
              <div class="drawer-meta-item"><label>负责人</label><span class="value">${avatar(assignee, 'sm')}${esc(assignee?.name || '待分配')}</span></div>
              <div class="drawer-meta-item"><label>创建人</label><span class="value">${esc(creator?.name || '—')}</span></div>
              <div class="drawer-meta-item"><label>截止时间</label><span class="value ${due.tone}" style="color:${due.tone === 'danger' ? 'var(--rose)' : due.tone === 'warn' ? 'var(--amber)' : 'var(--ink-2)'}">${icon(due.icon)}${formatDate(task.dueDate, { withYear: true })} · ${due.label}</span></div>
              <div class="drawer-meta-item"><label>优先级</label><span class="value">${priorityChip(task.priority)}</span></div>
              <div class="drawer-meta-item"><label>开始时间</label><span class="value">${formatDate(task.startDate, { withYear: true })}</span></div>
              <div class="drawer-meta-item"><label>最近更新</label><span class="value">${timeAgo(task.updatedAt)}</span></div>
            </div>
            ${task.tags.length ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:13px">${task.tags.map((tag) => `<span class="chip">#${esc(tag)}</span>`).join('')}</div>` : ''}
          </section>

          <section class="drawer-section">
            <div class="drawer-section-label">${icon('message-circle')}讨论 <span class="subtask-count">${task.comments.length}</span></div>
            <div class="comments">
              ${task.comments.length ? task.comments.map((comment) => {
                const author = getUser(comment.userId);
                return `<div class="comment">
                  ${avatar(author, 'sm')}
                  <div class="comment-main"><div class="comment-head"><strong>${esc(author?.name || '成员')}</strong><time>${timeAgo(comment.createdAt)}</time></div><p>${esc(comment.text)}</p></div>
                </div>`;
              }).join('') : '<div style="color:var(--muted-2);font-size:10.5px">还没有讨论，补充一条上下文吧。</div>'}
            </div>
            <form class="comment-form" data-form="comment" data-id="${task.id}">
              <textarea class="textarea" name="comment" placeholder="补充进展、问题或 @ 成员…" aria-label="添加评论" required></textarea>
              <button class="btn btn-primary" type="submit" aria-label="发送评论">${icon('send')}</button>
            </form>
          </section>

          ${projectActivities.length ? `
            <section class="drawer-section">
              <div class="drawer-section-label">${icon('activity')}任务动态</div>
              <div class="activity-list">
                ${projectActivities.map((item) => {
                  const actor = getUser(item.userId);
                  return `<div class="timeline-item"><i class="dot"></i><span><strong>${esc(actor?.name || '系统')}</strong> ${esc(item.text)} <time>${timeAgo(item.createdAt)}</time></span></div>`;
                }).join('')}
              </div>
            </section>` : ''}
        </div>

        <footer class="modal-foot">
          <button class="btn btn-ghost btn-sm" data-action="delete-task" data-id="${task.id}" style="color:var(--rose)">${icon('trash')}删除</button>
          <span class="spacer"></span>
          ${task.status === 'done'
            ? `<button class="btn btn-secondary" data-action="reopen-task" data-id="${task.id}">${icon('rotate-ccw')}重新打开</button>`
            : `<button class="btn btn-secondary" data-action="complete-task" data-id="${task.id}">${icon('check')}标记完成</button>`}
          <button class="btn btn-primary" data-action="edit-task" data-id="${task.id}" ${canEdit ? '' : 'disabled'}>${icon('edit')}编辑任务</button>
        </footer>
      </aside>
    </div>`;
}

export function renderTaskForm({ task = null, projects, users, user, defaults = {} } = {}) {
  const isEdit = Boolean(task);
  const projectId = task?.projectId || defaults.projectId || projects[0]?.id || '';
  const assigneeId = task?.assigneeId || user?.id || users[0]?.id || '';
  const priority = task?.priority || 'medium';
  const startDate = dateInputValue(task?.startDate || new Date());
  const dueDate = dateInputValue(task?.dueDate || new Date(Date.now() + 7 * 86400000));
  const title = task?.title || '';
  const description = task?.description || '';
  const tags = task?.tags?.join('，') || '';

  return `
    <div class="overlay" data-overlay="task-form">
      <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="task-form-title">
        <header class="modal-head">
          <div class="modal-head-copy">
            <h2 id="task-form-title">${isEdit ? '编辑任务' : '新建任务'}</h2>
            <p>${isEdit ? '调整任务信息后，变更会同步到项目进度。' : '把下一步拆清楚，团队就知道该往哪里用力。'}</p>
          </div>
          <button class="modal-close" data-action="close-overlay" aria-label="关闭">${icon('x')}</button>
        </header>
        <form data-form="task" data-id="${task?.id || ''}">
          <div class="modal-body">
            <div class="form-grid">
              <div class="field span-2">
                <label for="task-title">任务标题 <span class="req">*</span></label>
                <input class="input" id="task-title" name="title" value="${esc(title)}" placeholder="例如：完成第一批影像标注一致性检查" required autofocus>
              </div>
              <div class="field span-2">
                <label for="task-desc">任务说明</label>
                <textarea class="textarea" id="task-desc" name="description" placeholder="补充交付标准、依赖或注意事项…">${esc(description)}</textarea>
              </div>
              <div class="field">
                <label for="task-project">所属项目 <span class="req">*</span></label>
                <select class="select" id="task-project" name="projectId" required>
                  ${projects.map((project) => `<option value="${project.id}" ${projectId === project.id ? 'selected' : ''}>${esc(project.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="task-assignee">负责人 <span class="req">*</span></label>
                <select class="select" id="task-assignee" name="assigneeId" required>
                  ${users.map((member) => `<option value="${member.id}" ${assigneeId === member.id ? 'selected' : ''}>${esc(member.name)} · ${esc(member.title)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="task-start">开始时间</label>
                <input class="input" id="task-start" name="startDate" type="date" value="${startDate}">
              </div>
              <div class="field">
                <label for="task-due">截止时间 <span class="req">*</span></label>
                <input class="input" id="task-due" name="dueDate" type="date" value="${dueDate}" required>
              </div>
              <div class="field">
                <label for="task-priority">优先级</label>
                <select class="select" id="task-priority" name="priority">
                  ${Object.entries(PRIORITY_META).map(([key, meta]) => `<option value="${key}" ${priority === key ? 'selected' : ''}>${esc(meta.label)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="task-tags">标签</label>
                <input class="input" id="task-tags" name="tags" value="${esc(tags)}" placeholder="用逗号分隔，最多 4 个">
              </div>
            </div>
            <div class="banner teal" style="margin-top:16px">${icon('info')}<div><strong>小提示</strong><p>任务创建后默认为「待开始」，可在任务看板中拖动卡片更新状态；进度达到 100% 会自动归档为已完成。</p></div></div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" type="button" data-action="close-overlay">取消</button>
            <span class="spacer"></span>
            <button class="btn btn-primary" type="submit">${icon('check')}${isEdit ? '保存修改' : '创建任务'}</button>
          </div>
        </form>
      </div>
    </div>`;
}

export function renderProjectForm({ user, colors } = {}) {
  const today = dateInputValue(new Date());
  const end = dateInputValue(new Date(Date.now() + 60 * 86400000));
  const palette = colors || PROJECT_COLORS;
  return `
    <div class="overlay" data-overlay="project-form">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="project-form-title">
        <header class="modal-head">
          <div class="modal-head-copy">
            <h2 id="project-form-title">新建项目</h2>
            <p>为课题建立一个清晰的目标与时间边界。</p>
          </div>
          <button class="modal-close" data-action="close-overlay" aria-label="关闭">${icon('x')}</button>
        </header>
        <form data-form="project">
          <div class="modal-body">
            <div class="form-grid">
              <div class="field span-2">
                <label for="project-name">项目名称 <span class="req">*</span></label>
                <input class="input" id="project-name" name="name" placeholder="例如：面向医疗影像的智能辅助诊断" required autofocus>
              </div>
              <div class="field">
                <label for="project-code">项目编号</label>
                <input class="input" id="project-code" name="code" placeholder="自动生成">
              </div>
              <div class="field">
                <label>项目色</label>
                <div class="swatches">
                  ${palette.map((color, index) => `<label class="swatch" style="--sw:${color}"><input type="radio" name="color" value="${color}" ${index === 0 ? 'checked' : ''}><i></i></label>`).join('')}
                </div>
              </div>
              <div class="field span-2">
                <label for="project-desc">项目简介</label>
                <textarea class="textarea" id="project-desc" name="description" placeholder="这个课题要解决什么问题？本阶段的交付目标是什么？"></textarea>
              </div>
              <div class="field">
                <label for="project-start">开始时间</label>
                <input class="input" id="project-start" name="startDate" type="date" value="${today}">
              </div>
              <div class="field">
                <label for="project-end">计划结束</label>
                <input class="input" id="project-end" name="endDate" type="date" value="${end}">
              </div>
            </div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" type="button" data-action="close-overlay">取消</button>
            <span class="spacer"></span>
            <button class="btn btn-primary" type="submit">${icon('plus')}创建项目</button>
          </div>
        </form>
      </div>
    </div>`;
}

/* ==========================================================================
   Member modal, account switcher, blocked, about
   ========================================================================== */

export function renderMemberModal(member, viewer) {
  if (!member) return '';
  const state = getState();
  const stats = userStats(member.id);
  const tasks = userTasks(member.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);
  const history = state.ratings.filter((item) => item.toUserId === member.id).slice(0, 4);
  const isSelf = viewer.id === member.id;
  const isLow = member.score < SCORE_THRESHOLD;

  return `
    <div class="overlay" data-overlay="member">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="member-title">
        <header class="modal-head">
          <div class="member-modal-head" style="flex:1;min-width:0">
            ${avatar(member, 'xl')}
            <div class="member-modal-copy">
              <h2 id="member-title">${esc(member.name)}</h2>
              <p>${esc(member.title)} · ${esc(member.organization)}</p>
              <div class="profile-tags" style="margin-top:6px">
                ${member.role === 'owner' ? '<span class="status-pill owner">项目负责人</span>' : '<span class="chip">课题组成员</span>'}
                <span class="status-pill ${isLow ? 'bad' : 'ok'}">${isLow ? '创建任务权限受限' : '权限正常'}</span>
              </div>
            </div>
          </div>
          <button class="modal-close" data-action="close-overlay" aria-label="关闭">${icon('x')}</button>
        </header>
        <div class="modal-body">
          <div class="member-score-hero">
            ${scoreRing(member.score, 72, 6)}
            <div class="member-score-copy">
              <strong>综合评分 ${member.score} / 100</strong>
              <p>${isLow ? `低于 ${SCORE_THRESHOLD} 分权限线，已暂停创建任务权限。完成一次组内评分并达到 ${SCORE_THRESHOLD} 分后自动恢复。` : `高于 ${SCORE_THRESHOLD} 分权限线，可以正常创建和分配任务。`} 共 ${member.ratingCount} 次评分记录。</p>
            </div>
          </div>

          <div class="info-grid" style="margin:14px 0">
            <div class="info-cell"><span>负责任务</span><strong>${stats.total}</strong></div>
            <div class="info-cell"><span>已完成</span><strong>${stats.done}</strong></div>
            <div class="info-cell"><span>进行中</span><strong>${stats.active}</strong></div>
            <div class="info-cell"><span>平均进度</span><strong>${stats.avg}%</strong></div>
          </div>

          <p class="profile-bio" style="margin:0 0 14px">${esc(member.bio)}</p>

          ${isSelf ? `
            <div class="banner">${icon('info')}<div><strong>这是你自己的档案</strong><p>不能给自己评分。你可以查看他人给你的评价，或切换演示身份体验评分流程。</p></div></div>` : `
            <div class="rating-box">
              <div class="rating-box-head">${icon('award')}<strong>为 ${esc(member.name)} 评分</strong><span>组内互评 · 计入综合分</span></div>
              <div class="rating-row">
                <span class="rating-value" data-rating-value>80</span>
                <input class="range" type="range" min="0" max="100" step="1" value="80" style="--range:80%" data-rating-range aria-label="评分">
              </div>
              <div class="rating-quick">
                ${[60, 75, 85, 95].map((value) => `<button type="button" data-action="rating-quick" data-value="${value}">${value} 分</button>`).join('')}
                <span style="margin-left:auto;color:var(--muted-2);font-size:9px">低于 60 分会触发权限限制</span>
              </div>
              <div class="field" style="margin-top:10px">
                <input class="input" data-rating-comment placeholder="补充一句评价（可选）" maxlength="80">
              </div>
              <button class="btn btn-primary btn-sm" style="margin-top:9px;width:100%" data-action="submit-rating" data-id="${member.id}">${icon('star')}提交评分</button>
            </div>`}

          ${history.length ? `
            <div class="drawer-section" style="margin-top:16px">
              <div class="drawer-section-label">${icon('activity')}最近评分</div>
              <div class="activity-list">
                ${history.map((item) => {
                  const from = getUser(item.fromUserId);
                  return `<div class="timeline-item"><i class="dot" style="background:${item.score < SCORE_THRESHOLD ? 'var(--rose)' : 'var(--teal)'}"></i><span><strong>${esc(from?.name || '成员')}</strong> 给出 ${item.score} 分${item.comment ? `：${esc(item.comment)}` : ''} <time>${timeAgo(item.createdAt)}</time></span></div>`;
                }).join('')}
              </div>
            </div>` : ''}

          <div class="drawer-section">
            <div class="drawer-section-label">${icon('check-square')}负责任务</div>
            ${tasks.length ? `<div class="member-tasks">${tasks.map((task) => `
              <div class="member-task" data-action="member-open-task" data-id="${task.id}" role="button" tabindex="0">
                ${statusDot(task.status)}<span>${esc(task.title)}</span><time>${task.progress}%</time>
              </div>`).join('')}</div>` : `<div style="color:var(--muted-2);font-size:10.5px">暂无负责任务。</div>`}
          </div>
        </div>
        <div class="modal-foot">
          <span style="font-size:10px;color:var(--muted-2)">${isSelf ? '当前身份 · 不能给自己评分' : '评分提交后会立即更新综合分与权限状态'}</span>
          <span class="spacer"></span>
          <button class="btn btn-secondary" data-action="close-overlay">关闭</button>
        </div>
      </div>
    </div>`;
}

export function renderAccountSwitcher(user) {
  const state = getState();
  return `
    <div class="overlay" data-overlay="account">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="account-title">
        <header class="modal-head">
          <div class="modal-head-copy"><h2 id="account-title">切换演示身份</h2><p>不同评分会触发不同的任务创建权限。</p></div>
          <button class="modal-close" data-action="close-overlay" aria-label="关闭">${icon('x')}</button>
        </header>
        <div class="modal-body">
          <div class="demo-accounts">
            ${state.users.map((member) => `
              <button class="demo-account" data-action="switch-user" data-id="${member.id}" ${member.id === user.id ? 'disabled style="opacity:.65;cursor:default"' : ''}>
                ${avatar(member)}
                <span class="demo-account-copy"><strong>${esc(member.name)} · ${member.role === 'owner' ? '项目负责人' : member.title}</strong><span>${member.score < SCORE_THRESHOLD ? `评分 ${member.score}，将体验创建权限限制` : `评分 ${member.score}，权限正常`}</span></span>
                <span class="score ${scoreClass(member.score)}">${member.score}<small>评分</small></span>
                ${member.id === user.id ? icon('check') : icon('arrow-right')}
              </button>`).join('')}
          </div>
          <div class="banner" style="margin-top:14px">${icon('info')}<div><strong>测试建议</strong><p>先用「马雨恒」体验负责人视角，再切换到「刘志远」体验评分低于 60 分时无法创建任务的限制。</p></div></div>
        </div>
        <div class="modal-foot"><button class="btn btn-secondary" data-action="close-overlay">取消</button></div>
      </div>
    </div>`;
}

export function renderBlockedModal(user) {
  const gap = Math.max(0, SCORE_THRESHOLD - Number(user.score));
  return `
    <div class="overlay" data-overlay="blocked">
      <div class="modal confirm" role="dialog" aria-modal="true" aria-labelledby="blocked-title">
        <div class="modal-body">
          <div class="confirm-icon">${icon('lock')}</div>
          <h2 id="blocked-title">创建任务权限已暂停</h2>
          <p>你当前的综合评分为 <strong style="color:var(--rose)">${user.score} 分</strong>，低于 ${SCORE_THRESHOLD} 分权限线。还差 ${gap} 分即可恢复创建任务权限。</p>
          <div style="margin-top:16px;padding:13px;border-radius:11px;background:var(--surface-2);border:1px solid var(--line)">
            <div class="progress-meta"><span>综合评分</span><strong>${user.score} / 100</strong></div>
            <div style="position:relative">
              <div class="score-scale-bar" style="opacity:1"></div>
              <div style="position:absolute;left:${user.score}%;top:-4px;width:2px;height:14px;background:var(--ink);border-radius:2px"></div>
            </div>
            <div style="display:flex;justify-content:space-between;margin-top:5px;color:var(--muted-2);font-size:8.5px"><span>0</span><span style="color:var(--ink-2);font-weight:600">60 权限线</span><span>100</span></div>
          </div>
          <div style="margin-top:15px;display:flex;flex-direction:column;gap:8px;color:var(--muted);font-size:11px;line-height:1.7">
            <span style="display:flex;gap:7px">${icon('check-circle', 'icon-sm')}你仍然可以更新任务进度、参与讨论和接受评分。</span>
            <span style="display:flex;gap:7px">${icon('users', 'icon-sm')}邀请负责人或组内成员为你完成一次评分。</span>
            <span style="display:flex;gap:7px">${icon('trending-up', 'icon-sm')}综合评分达到 60 分后，权限会自动恢复。</span>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-secondary" data-action="close-overlay">知道了</button>
          <span class="spacer"></span>
          <button class="btn btn-primary" data-action="go-members">${icon('users')}查看成员评分</button>
        </div>
      </div>
    </div>`;
}

export function renderAboutModal() {
  return `
    <div class="overlay" data-overlay="about">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="about-title">
        <header class="modal-head">
          <div class="modal-head-copy"><h2 id="about-title">关于 WorkManage 测试版</h2><p>课题组项目进度同步管理 · v0.9 Beta</p></div>
          <button class="modal-close" data-action="close-overlay" aria-label="关闭">${icon('x')}</button>
        </header>
        <div class="modal-body">
          <div class="banner teal">${icon('sparkles')}<div><strong>这是一个可交互的前端测试版</strong><p>所有任务、项目、成员与评分数据都由浏览器本地生成和保存，不会上传到服务器。刷新或关闭页面不会丢失，重置后会恢复初始演示数据。</p></div></div>
          <div class="drawer-section" style="margin-top:4px">
            <div class="drawer-section-label">${icon('book-open')}项目来源</div>
            <p class="profile-bio" style="margin-top:0">本项目源自上海第二工业大学大学生创新创业训练计划项目《基于小程序的课题组项目进度同步管理软件》（项目编号 2024-xjkj-546），在原项目“任务分配、进度可视化、成员评分与黑白名单”思路基础上，重构为适合桌面与移动端访问的 Web 测试版。</p>
          </div>
          <div class="drawer-section">
            <div class="drawer-section-label">${icon('zap')}已实现的核心能力</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px 14px;font-size:10.5px;color:var(--muted);line-height:1.6">
              <span>${icon('check-circle', 'icon-sm')} 任务看板与拖拽改状态</span>
              <span>${icon('check-circle', 'icon-sm')} 进度条、趋势图与甘特图</span>
              <span>${icon('check-circle', 'icon-sm')} 评分低于 60 分权限限制</span>
              <span>${icon('check-circle', 'icon-sm')} 评论、动态与消息通知</span>
              <span>${icon('check-circle', 'icon-sm')} 项目、成员与里程碑管理</span>
              <span>${icon('check-circle', 'icon-sm')} 移动端响应式布局</span>
            </div>
          </div>
          <div class="drawer-section">
            <div class="drawer-section-label">${icon('database')}技术说明</div>
            <p class="profile-bio" style="margin-top:0">纯静态 HTML / CSS / JavaScript，无后端依赖；使用 localStorage 持久化演示数据。图表与图标均本地实现，不依赖外部 CDN，方便部署在 GitHub Pages。</p>
          </div>
        </div>
        <div class="modal-foot">
          <span style="color:var(--muted-2);font-size:9.5px">上海第二工业大学 · 2024 大创项目</span>
          <span class="spacer"></span>
          <button class="btn btn-primary" data-action="close-overlay">开始体验</button>
        </div>
      </div>
    </div>`;
}

export function renderInviteModal() {
  return `
    <div class="overlay" data-overlay="invite">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="invite-title">
        <header class="modal-head">
          <div class="modal-head-copy"><h2 id="invite-title">邀请课题组成员</h2><p>测试版会模拟发送邀请，不会真正发送邮件。</p></div>
          <button class="modal-close" data-action="close-overlay" aria-label="关闭">${icon('x')}</button>
        </header>
        <form data-form="invite">
          <div class="modal-body">
            <div class="field">
              <label for="invite-email">成员邮箱 <span class="req">*</span></label>
              <input class="input" id="invite-email" name="email" type="email" placeholder="name@sspu.edu.cn" required autofocus>
            </div>
            <div class="field" style="margin-top:13px">
              <label for="invite-role">邀请角色</label>
              <select class="select" id="invite-role" name="role"><option value="member">课题组成员</option><option value="viewer">只读观察员</option></select>
            </div>
            <div class="banner teal" style="margin-top:14px">${icon('mail')}<div><strong>邮箱邀请</strong><p>正式版会通过邮件发送加入链接；测试版仅演示交互流程，邀请记录保存在本地。</p></div></div>
          </div>
          <div class="modal-foot">
            <button class="btn btn-secondary" type="button" data-action="close-overlay">取消</button>
            <span class="spacer"></span>
            <button class="btn btn-primary" type="submit">${icon('send')}发送演示邀请</button>
          </div>
        </form>
      </div>
    </div>`;
}

/* ==========================================================================
   Command palette / global search
   ========================================================================== */

export function renderSearchPalette() {
  return `
    <div class="overlay palette-overlay" data-overlay="search">
      <div class="palette" role="dialog" aria-modal="true" aria-label="全局搜索">
        <div class="palette-head">
          ${icon('search')}
          <input id="palette-input" type="text" placeholder="搜索任务、项目或成员…" autocomplete="off" aria-label="搜索关键词">
          <kbd>ESC</kbd>
        </div>
        <div class="palette-body" id="palette-body">${searchResults('')}</div>
        <div class="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> 浏览</span><span><kbd>Enter</kbd> 打开</span><span style="margin-left:auto">WorkManage 快速跳转</span></div>
      </div>
    </div>`;
}

export function searchResults(query) {
  const state = getState();
  const q = String(query || '').trim().toLowerCase();
  const tasks = state.tasks
    .filter((task) => !q || `${task.title} ${task.description} ${task.tags.join(' ')}`.toLowerCase().includes(q))
    .slice(0, q ? 5 : 3);
  const projects = state.projects
    .filter((project) => !q || `${project.name} ${project.code} ${project.description}`.toLowerCase().includes(q))
    .slice(0, q ? 3 : 2);
  const members = state.users
    .filter((member) => !q || `${member.name} ${member.title} ${member.email}`.toLowerCase().includes(q))
    .slice(0, q ? 3 : 2);

  if (!tasks.length && !projects.length && !members.length) {
    return `<div class="palette-empty">没有找到与「${esc(query)}」相关的内容<br><span style="font-size:10px">试试任务标题、项目名称或成员姓名</span></div>`;
  }

  const group = (label, items) => items.length ? `<div class="palette-group-label">${label}</div>${items.join('')}` : '';

  return `
    ${group('任务', tasks.map((task) => {
      const project = getProject(task.projectId);
      return `<div class="palette-item" data-action="palette-task" data-id="${task.id}" role="button" tabindex="0">
        <span class="icon-tile" style="color:${project?.color || 'var(--brand)'};background:${rgba(project?.color || '#5468ff', 0.1)}">${icon('check-square')}</span>
        <span class="palette-item-copy"><strong>${esc(task.title)}</strong><span>${esc(project?.name || '')} · ${STATUS_META[task.status].label} · ${task.progress}%</span></span>
        ${icon('corner-down-left')}
      </div>`;
    }))}
    ${group('项目', projects.map((project) => {
      const stats = projectStats(project.id);
      return `<div class="palette-item" data-action="palette-project" data-id="${project.id}" role="button" tabindex="0">
        <span class="icon-tile" style="color:${project.color};background:${rgba(project.color, 0.1)}">${icon('folder')}</span>
        <span class="palette-item-copy"><strong>${esc(project.name)}</strong><span>${esc(project.code)} · ${stats.progress}% · ${stats.total} 项任务</span></span>
        ${icon('corner-down-left')}
      </div>`;
    }))}
    ${group('成员', members.map((member) => `
      <div class="palette-item" data-action="palette-member" data-id="${member.id}" role="button" tabindex="0">
        ${avatar(member)}
        <span class="palette-item-copy"><strong>${esc(member.name)}</strong><span>${esc(member.title)} · 评分 ${member.score}</span></span>
        ${icon('corner-down-left')}
      </div>`))}
    ${!q ? '<div style="padding:8px 10px;color:var(--muted-2);font-size:9px">输入关键词可搜索全部任务、项目与成员</div>' : ''}`;
}
