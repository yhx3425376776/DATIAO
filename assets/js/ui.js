import { icon } from './icons.js';
import { SCORE_THRESHOLD, STATUS_META, PRIORITY_META } from './data.js';
import { getUser } from './store.js';

const DAY = 86400000;
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number(value) || 0));
}

export function pad(value) {
  return String(value).padStart(2, '0');
}

export function parseDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

export function dayStart(value = new Date()) {
  const date = parseDate(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function daysUntil(value) {
  return Math.round((dayStart(value) - dayStart()) / DAY);
}

export function formatDate(value, { withYear = false, weekday = false } = {}) {
  if (!value) return '—';
  const date = parseDate(value);
  const base = `${withYear ? `${date.getFullYear()}年` : ''}${date.getMonth() + 1}月${date.getDate()}日`;
  return weekday ? `${base} ${WEEKDAYS[date.getDay()]}` : base;
}

export function formatDateRange(start, end) {
  if (!start || !end) return '—';
  const a = parseDate(start);
  const b = parseDate(end);
  if (a.getFullYear() === b.getFullYear()) {
    return `${a.getMonth() + 1}.${a.getDate()} – ${b.getMonth() + 1}.${b.getDate()}`;
  }
  return `${formatDate(a, { withYear: true })} – ${formatDate(b, { withYear: true })}`;
}

export function formatToday() {
  return formatDate(new Date(), { weekday: true });
}

export function timeGreeting() {
  const hour = new Date().getHours();
  if (hour < 6) return '夜深了';
  if (hour < 9) return '早上好';
  if (hour < 12) return '上午好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export function timeAgo(value) {
  if (!value) return '';
  const diff = Date.now() - parseDate(value).getTime();
  if (diff < 45000) return '刚刚';
  if (diff < 3600000) return `${Math.max(1, Math.round(diff / 60000))} 分钟前`;
  if (diff < DAY) return `${Math.round(diff / 3600000)} 小时前`;
  const days = Math.round(diff / DAY);
  if (days === 1) return '昨天';
  if (days < 30) return `${days} 天前`;
  return formatDate(value);
}

export function dueMeta(task) {
  if (task.status === 'done') return { label: '已完成', tone: 'ok', icon: 'check-circle' };
  const diff = daysUntil(task.dueDate);
  if (diff < 0) return { label: `逾期 ${Math.abs(diff)} 天`, tone: 'danger', icon: 'alert-triangle' };
  if (diff === 0) return { label: '今天截止', tone: 'danger', icon: 'clock' };
  if (diff === 1) return { label: '明天截止', tone: 'warn', icon: 'clock' };
  if (diff <= 7) return { label: `${diff} 天后截止`, tone: '', icon: 'calendar' };
  return { label: formatDate(task.dueDate), tone: '', icon: 'calendar' };
}

export function scoreTone(score) {
  if (Number(score) >= 80) return 'good';
  if (Number(score) >= SCORE_THRESHOLD) return 'mid';
  return 'bad';
}

export function scoreClass(score) {
  return `score-tone-${scoreTone(score)}`;
}

export function statusChip(status) {
  const meta = STATUS_META[status] || STATUS_META.todo;
  const cls = { mute: 'chip', muted: 'chip', brand: 'chip chip-brand', amber: 'chip chip-amber', teal: 'chip chip-teal', rose: 'chip chip-rose' }[meta.color] || 'chip';
  return `<span class="${cls}"><i class="dot"></i>${esc(meta.label)}</span>`;
}

export function priorityChip(priority, compact = false) {
  const meta = PRIORITY_META[priority] || PRIORITY_META.medium;
  if (compact) return `<span class="task-priority ${priority}">${meta.short}</span>`;
  const cls = { rose: 'chip chip-rose', amber: 'chip chip-amber', muted: 'chip' }[meta.color] || 'chip';
  return `<span class="${cls}">${icon('flag')}${esc(meta.label)}</span>`;
}

export function initials(name) {
  const clean = String(name || '').trim();
  if (!clean) return '?';
  return clean.slice(-1);
}

export function shade(hex, amount = -12) {
  const value = String(hex || '#5468ff').replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(value)) return hex || '#5468ff';
  const number = parseInt(value, 16);
  const r = clamp((number >> 16) + amount, 0, 255);
  const g = clamp(((number >> 8) & 0xff) + amount, 0, 255);
  const b = clamp((number & 0xff) + amount, 0, 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export function rgba(hex, alpha = 0.12) {
  const value = String(hex || '#5468ff').replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(value)) return `rgba(84,104,255,${alpha})`;
  const number = parseInt(value, 16);
  return `rgba(${number >> 16},${(number >> 8) & 0xff},${number & 0xff},${alpha})`;
}

export function avatar(user, size = '', extraClass = '') {
  if (typeof user === 'string') user = getUser(user);
  if (!user) return '';
  const color = user.color || '#5468ff';
  return `<span class="avatar ${size} ${extraClass}" style="background:linear-gradient(145deg, ${shade(color, 18)}, ${shade(color, -10)})" title="${esc(user.name)}" aria-label="${esc(user.name)}">${esc(user.initials || initials(user.name))}</span>`;
}

export function avatarStack(ids, max = 4, extraClass = '') {
  const list = (ids || []).slice(0, max);
  const rest = Math.max(0, (ids || []).length - list.length);
  return `<span class="avatar-stack ${extraClass}">${list.map((id) => avatar(id, 'sm')).join('')}${rest ? `<span class="avatar sm more">+${rest}</span>` : ''}</span>`;
}

export function ring(percent, size = 54, stroke = 5, color = 'var(--brand)', label = '', cls = '') {
  const value = clamp(percent, 0, 100);
  const radius = 50 - stroke / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - value / 100);
  const fontSize = Math.max(10, Math.round(size * 0.24));
  return `
    <div class="ring ${cls}" style="width:${size}px;height:${size}px">
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
        <circle class="track" cx="50" cy="50" r="${radius}" stroke-width="${stroke}"></circle>
        <circle class="value" cx="50" cy="50" r="${radius}" stroke-width="${stroke}"
          style="stroke:${color}" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
      </svg>
      <div class="ring-copy">
        <strong style="font-size:${fontSize}px">${value}<small style="font-size:${Math.max(7, Math.round(fontSize * 0.45))}px;font-weight:500">%</small></strong>
        ${label ? `<span>${esc(label)}</span>` : ''}
      </div>
    </div>`;
}

export function progressBar(percent, tone = '', cls = '') {
  const value = clamp(percent, 0, 100);
  return `<div class="progress ${cls}" role="progressbar" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100"><span class="${tone}" style="width:${value}%"></span></div>`;
}

export function scoreRing(score, size = 44, stroke = 4) {
  const value = clamp(score, 0, 100);
  const color = score >= 80 ? 'var(--teal)' : score >= SCORE_THRESHOLD ? 'var(--amber)' : 'var(--rose)';
  return ring(value, size, stroke, color, '');
}

export function projectMark(project, size = '') {
  return `<span class="project-mark ${size}" style="background:linear-gradient(145deg, ${shade(project.color, 16)}, ${shade(project.color, -18)});--pc:${project.color}">${esc(project.mark || project.name.slice(0, 1))}</span>`;
}

export function toast(message, type = 'success') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const name = type === 'error' ? 'alert-circle' : type === 'info' ? 'info' : 'check-circle';
  const node = document.createElement('div');
  node.className = `toast ${type}`;
  node.innerHTML = `${icon(name)}<span>${esc(message)}</span>`;
  root.appendChild(node);
  while (root.children.length > 3) root.firstElementChild.remove();
  setTimeout(() => {
    node.classList.add('out');
    setTimeout(() => node.remove(), 220);
  }, 3600);
}

export function confirmDialog({
  title = '确认操作',
  message = '',
  confirmText = '确认',
  cancelText = '取消',
  danger = false,
  iconName = 'alert-triangle'
} = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById('overlay-root');
    const wrap = document.createElement('div');
    wrap.className = 'overlay';
    wrap.innerHTML = `
      <div class="modal confirm" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <div class="modal-body">
          <div class="confirm-icon ${danger ? '' : 'brand'}">${icon(iconName)}</div>
          <h2 id="confirm-title">${esc(title)}</h2>
          <p>${esc(message)}</p>
        </div>
        <div class="modal-foot">
          <span class="spacer"></span>
          <button class="btn btn-secondary" data-cancel>${esc(cancelText)}</button>
          <button class="btn ${danger ? 'btn-primary' : 'btn-dark'}" data-confirm style="${danger ? 'background:var(--rose);box-shadow:none' : ''}">${esc(confirmText)}</button>
        </div>
      </div>`;
    root.appendChild(wrap);
    document.body.classList.add('modal-open');
    const finish = (value) => {
      wrap.classList.add('closing');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => {
        wrap.remove();
        if (!root.children.length) document.body.classList.remove('modal-open');
        resolve(value);
      }, 160);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') finish(false);
      if (event.key === 'Enter') finish(true);
    };
    wrap.querySelector('[data-confirm]').addEventListener('click', () => finish(true));
    wrap.querySelector('[data-cancel]').addEventListener('click', () => finish(false));
    wrap.addEventListener('mousedown', (event) => { if (event.target === wrap) finish(false); });
    document.addEventListener('keydown', onKey);
    setTimeout(() => wrap.querySelector('[data-confirm]')?.focus(), 30);
  });
}

export function trendChart(values, labels) {
  const width = 620;
  const height = 210;
  const padding = { top: 24, right: 26, bottom: 28, left: 32 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;
  const min = 20;
  const max = 100;
  const points = values.map((value, index) => {
    const x = padding.left + (chartW * index) / Math.max(1, values.length - 1);
    const y = padding.top + chartH * (1 - (value - min) / (max - min));
    return { x, y, value };
  });

  const linePath = points.reduce((path, point, i) => {
    if (i === 0) return `M ${point.x} ${point.y}`;
    const prev = points[i - 1];
    const cx = (prev.x + point.x) / 2;
    return `${path} C ${cx} ${prev.y}, ${cx} ${point.y}, ${point.x} ${point.y}`;
  }, '');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padding.top + chartH} L ${points[0].x} ${padding.top + chartH} Z`;

  const gridLines = [0, 1, 2, 3].map((i) => {
    const y = padding.top + (chartH * i) / 3;
    const label = Math.round(max - ((max - min) * i) / 3);
    return `<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}"></line>
      <text class="chart-axis" x="${padding.left - 10}" y="${y + 3}" text-anchor="end">${label}</text>`;
  }).join('');

  const labelNodes = labels.map((label, i) => {
    const x = padding.left + (chartW * i) / Math.max(1, labels.length - 1);
    return `<text class="chart-axis" x="${x}" y="${height - 6}" text-anchor="middle">${esc(label)}</text>`;
  }).join('');

  const last = points[points.length - 1];
  return `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="近八周团队进度趋势">
      <defs>
        <linearGradient id="trendArea" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#5468ff" stop-opacity="0.22"></stop>
          <stop offset="100%" stop-color="#5468ff" stop-opacity="0"></stop>
        </linearGradient>
      </defs>
      <g class="chart-grid">${gridLines}</g>
      <path class="chart-area" d="${areaPath}"></path>
      <path class="chart-line" d="${linePath}"></path>
      ${points.map((point, i) => i === points.length - 1
        ? `<circle class="chart-dot last" cx="${point.x}" cy="${point.y}" r="4.5"></circle>`
        : `<circle class="chart-dot" cx="${point.x}" cy="${point.y}" r="3"></circle>`).join('')}
      <g>
        <rect x="${last.x - 24}" y="${last.y - 31}" width="48" height="20" rx="6" fill="#16203a"></rect>
        <text class="chart-tag" x="${last.x}" y="${last.y - 17}" text-anchor="middle" fill="#fff">${last.value}%</text>
      </g>
      ${labelNodes}
    </svg>`;
}

export function sparkline(values, color = '#5468ff') {
  const width = 96;
  const height = 40;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => {
    const x = (width * index) / Math.max(1, values.length - 1);
    const y = 6 + (height - 12) * (1 - (value - min) / span);
    return `${x},${y}`;
  }).join(' ');
  return `<svg class="kpi-spark" viewBox="0 0 ${width} ${height}" aria-hidden="true">
    <polyline points="${points}" fill="none" stroke="${color}" stroke-width="1.5" opacity="0.45"></polyline>
  </svg>`;
}

export function emptyState({ iconName = 'inbox', title = '暂无内容', text = '', action = '' } = {}) {
  return `<div class="empty"><div class="empty-icon">${icon(iconName)}</div><strong>${esc(title)}</strong>${text ? `<p>${esc(text)}</p>` : ''}${action}</div>`;
}

export function pageHead({ eyebrow = '', title, description = '', actions = '' }) {
  return `<header class="page-head">
    <div class="page-head-copy">
      ${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ''}
      <h1>${esc(title)}</h1>
      ${description ? `<p>${description}</p>` : ''}
    </div>
    ${actions ? `<div class="page-head-actions">${actions}</div>` : ''}
  </header>`;
}

export function iconTile(name, tone = '') {
  return `<span class="icon-tile ${tone}">${icon(name)}</span>`;
}

export function lockCreateButton(label = '新建任务', attrs = '') {
  return `<button class="btn btn-primary" data-action="new-task" ${attrs}>${icon('plus')}${esc(label)}</button>`;
}

export function splitTags(value) {
  return String(value || '')
    .split(/[,，\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 4);
}
