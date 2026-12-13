# WorkManage API · 后端参考实现

这是 WorkManage 的可运行后端参考实现，目标是让当前静态测试版具备：

1. **邮箱 + 密码注册 / 登录**
2. **基于会话的用户鉴权**（浏览器 Cookie，或小程序 / API 客户端的 Bearer Token）
3. **项目、任务、评论、评分、通知的数据同步**
4. **服务端权限校验**（评分低于 60 分不能创建任务，不能越权访问别人的项目）
5. **实时变更通知**（SSE）与 **ETag 快照轮询**

实现刻意只使用 Node.js 内置模块：`node:http`、`node:sqlite`、`node:crypto`，不依赖 npm 包。它适合作为测试版、课程项目或单机部署的起点，而不是最终的生产架构。生产化建议见下文。

> 需要 **Node.js 22.5+**（`node:sqlite`）。当前验证环境为 Node.js 24。

---

## 1. 快速开始

```bash
# 1. 生成演示数据库（5 个账号、3 个项目、17 个任务）
npm run server:seed

# 2. 启动 API
npm run server
# → http://127.0.0.1:8787

# 3. 另一个终端运行静态前端
npm run dev
# → http://127.0.0.1:5173
```

> Windows PowerShell 若提示禁止运行 `npm.ps1`，请使用 `npm.cmd run server:seed`、`npm.cmd run server` 等写法。

健康检查：

```bash
curl http://127.0.0.1:8787/api/health
```

### 演示账号

数据库种子与静态前端使用同一套演示数据，所有账号密码都是 `workmanage`：

| 邮箱 | 角色 | 评分 | 说明 |
| --- | --- | --- | --- |
| `mayuheng@sspu.edu.cn` | 负责人 | 92 | 完整权限 |
| `suimingyu@sspu.edu.cn` | 成员 | 86 | 正常成员 |
| `liuzhiyuan@sspu.edu.cn` | 成员 | **58** | 创建任务会被服务端拒绝 |
| `chensiyuan@sspu.edu.cn` | 成员 | 74 | 正常成员 |
| `linxiao@sspu.edu.cn` | 成员 | 81 | 正常成员 |

重置演示库：

```bash
npm run server:seed   # 脚本带 --reset
```

---

## 2. 架构

```text
┌─────────────────────────────┐
│  Web (GitHub Pages)         │
│  小程序 / 其它客户端         │
└──────────────┬──────────────┘
               │ HTTPS + Cookie / Bearer
┌──────────────▼──────────────┐
│  Node.js API                │
│  ├─ CORS / Origin 校验       │
│  ├─ Session 认证             │
│  ├─ 业务规则 / 权限           │
│  ├─ SSE 变更通知             │
│  └─ ETag 快照               │
└──────────────┬──────────────┘
               │
┌──────────────▼──────────────┐
│  SQLite (WAL)               │
│  users / projects / tasks   │
│  comments / ratings / ...   │
└─────────────────────────────┘
```

选 SQLite 是为了让参考实现**零配置、可直接运行**。如果要多实例部署、并发写入或更高可用性，应换 PostgreSQL，见“生产化清单”。

### 目录

```text
server/
├── src/
│   ├── index.js          # 启动入口
│   ├── server.js         # HTTP server、CORS、错误处理
│   ├── routes.js         # API 路由与权限入口
│   ├── domain.js         # 业务规则、快照、评分
│   ├── auth.js           # scrypt 密码哈希、会话 Cookie
│   ├── serializers.js    # DB → API JSON
│   ├── validate.js       # 入参校验
│   ├── http.js           # 路由匹配、JSON、错误类型
│   ├── rate-limit.js     # 进程内限流
│   ├── event-bus.js      # SSE 订阅
│   ├── db.js             # SQLite 连接 / 事务
│   ├── config.js         # 环境变量
│   ├── schema.sql        # 建表语句
│   └── seed.js           # 演示数据导入
├── test/api.test.js      # Node 原生测试
├── .env.example
├── Dockerfile
└── docker-compose.yml
```

---

## 3. 数据模型

| 表 | 作用 |
| --- | --- |
| `users` | 账号、scrypt 密码哈希、姓名/学院/评分 |
| `sessions` | 会话 token 的 SHA-256 哈希、过期时间 |
| `projects` | 课题项目，含负责人、起止时间、标签 |
| `project_members` | 项目成员与角色（owner / member） |
| `tasks` | 任务、负责人、状态、优先级、进度、截止时间 |
| `subtasks` | 子任务 |
| `comments` | 任务评论 |
| `milestones` | 项目里程碑 |
| `notifications` | 每个用户自己的消息 |
| `activities` | 项目动态 |
| `ratings` | 评分记录（写入时同步更新用户综合分） |

所有时间使用 ISO-8601 UTC 字符串。项目、任务等支持 `deleted_at` 软删除；当前同步接口直接返回“未删除快照”，客户端应**整体替换**而不是把自己本地的旧任务合并回来。

---

## 4. 认证设计

### 浏览器：HttpOnly Session Cookie

- 密码使用 `scrypt`（N=16384, r=8, p=1）+ 随机盐，不保存明文。
- 登录生成 256-bit 随机会话 token；数据库只保存 `SHA-256(token)`。
- Cookie：`wm_session`，`HttpOnly`，`Path=/`，30 天。
- 本地 HTTP：`SameSite=Lax`。
- 跨站 HTTPS（如 GitHub Pages → API 域名）：设置 `COOKIE_SECURE=true`，自动切换为 `SameSite=None; Secure`。

### 小程序 / 原生客户端：Bearer Token

请求头加 `X-WM-Client: api` 登录或注册，响应会额外返回：

```json
{
  "user": { "...": "..." },
  "token": "…",
  "expiresAt": "2027-01-12T…"
}
```

后续请求携带：

```http
Authorization: Bearer <token>
```

### CSRF / CORS

- API 只允许 `CORS_ORIGINS` 白名单中的 Origin。
- 带 `Origin` 的请求如果不是白名单来源，直接 `403`。
- 跨站 Cookie 模式额外要求 `Secure`，且接口只接受 `application/json`。
- 生产环境仍建议再加一层 CSRF token 或双提交 Cookie；参考实现依靠 Origin 校验 + SameSite 控制风险。

---

## 5. API 一览

所有路径以 `/api` 开头。除健康检查、注册、登录外，都需要会话。

### 认证

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/health` | 健康检查 |
| `POST` | `/auth/register` | 注册并自动创建“我的第一个课题” |
| `POST` | `/auth/login` | 登录，设置 Cookie |
| `POST` | `/auth/logout` | 退出并删除会话 |
| `GET` | `/auth/me` | 当前用户 + 项目角色 |
| `PATCH` | `/me` | 修改姓名、职位、简介、学院、电话 |

### 同步

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/bootstrap` | 当前用户的全量可用状态 |
| `GET` | `/sync` | 同一份快照，支持 `If-None-Match` → `304` |
| `GET` | `/events` | SSE，服务端数据变化时推送事件 |

快照结构：

```json
{
  "user": {},
  "users": [],
  "projects": [{ "members": [], "milestones": [] }],
  "tasks": [{ "subtasks": [], "comments": [] }],
  "notifications": [],
  "activities": [],
  "ratings": [],
  "serverTime": "2026-12-13T…"
}
```

轮询示例：

```js
let etag = null;

async function sync() {
  const res = await fetch(`${API}/api/sync`, {
    credentials: 'include',
    headers: etag ? { 'If-None-Match': etag } : {}
  });
  if (res.status === 304) return;
  if (!res.ok) throw new Error('sync failed');
  etag = res.headers.get('ETag');
  const state = await res.json();
  replaceLocalState(state); // 关键：整体替换
}
```

实时通知：

```js
const events = new EventSource(`${API}/api/events`, { withCredentials: true });
events.addEventListener('change', () => sync());
```

事件只是“有变化”的提示，不携带权威数据；客户端收到后调用 `/sync`，避免 SSE 断线导致状态不一致。

### 项目与任务

| 方法 | 路径 | 权限 |
| --- | --- | --- |
| `GET` | `/projects` | 当前用户是成员 |
| `POST` | `/projects` | 登录用户 |
| `PATCH` | `/projects/:id` | 项目负责人 |
| `DELETE` | `/projects/:id` | 项目负责人（软删除） |
| `POST` | `/projects/:id/members` | 项目负责人；按已注册邮箱邀请 |
| `POST` | `/projects/:id/tasks` | 项目成员；评分 ≥60 或负责人 |
| `PATCH` | `/tasks/:id` | 项目成员 |
| `DELETE` | `/tasks/:id` | 任务创建人或项目负责人 |
| `POST` | `/tasks/:id/comments` | 项目成员 |
| `POST` | `/tasks/:id/subtasks` | 项目成员 |
| `PATCH` | `/tasks/:id/subtasks/:subtaskId` | 项目成员；自动重算任务进度 |

### 评分与通知

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/members/:id/ratings` | `{ score, comment?, projectId? }`，24 小时内同一对用户只能评一次 |
| `POST` | `/notifications/:id/read` | 标记单条已读 |
| `POST` | `/notifications/read-all` | 全部已读 |

评分会在一个事务里插入评分记录、更新目标用户综合分与评分次数、写项目动态、写通知。前端不能直接修改综合分。

### 示例

```bash
# 登录并保存 Cookie
curl -i -c cookies.txt \
  -H 'Content-Type: application/json' \
  -H 'Origin: http://127.0.0.1:5173' \
  -d '{"email":"mayuheng@sspu.edu.cn","password":"workmanage"}' \
  http://127.0.0.1:8787/api/auth/login

# 拉取快照
curl -b cookies.txt http://127.0.0.1:8787/api/bootstrap

# 新建任务
curl -b cookies.txt \
  -H 'Content-Type: application/json' \
  -H 'Origin: http://127.0.0.1:5173' \
  -d '{"title":"联调登录接口","projectId":"p1","assigneeId":"u2","dueDate":"2026-12-20T10:00:00.000Z"}' \
  http://127.0.0.1:8787/api/projects/p1/tasks
```

---

## 6. 前端如何接

当前 `DATIAO` 前端仍是纯本地演示模式（`localStorage`）。接入后端时，建议分三步，而不是直接把所有 `store.js` 改成异步：

### 第一步：加 API 客户端

新增 `assets/js/api-client.js`：

```js
const API = window.WM_API_BASE || 'http://127.0.0.1:8787';

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(API + path, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || '请求失败');
  return data;
}

export const api = {
  register: (body) => request('/api/auth/register', { method: 'POST', body }),
  login: (body) => request('/api/auth/login', { method: 'POST', body }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  me: () => request('/api/auth/me'),
  sync: () => request('/api/sync'),
  createTask: (projectId, body) => request(`/api/projects/${projectId}/tasks`, { method: 'POST', body }),
  updateTask: (id, body) => request(`/api/tasks/${id}`, { method: 'PATCH', body }),
  deleteTask: (id) => request(`/api/tasks/${id}`, { method: 'DELETE' }),
  addComment: (id, text) => request(`/api/tasks/${id}/comments`, { method: 'POST', body: { text } }),
  rate: (id, body) => request(`/api/members/${id}/ratings`, { method: 'POST', body })
};
```

在 `index.html` 里配置 API 地址：

```html
<script>window.WM_API_BASE = 'https://api.example.com';</script>
```

如果 Web 前端部署在 GitHub Pages、API 在另一个域名，需要：

```env
CORS_ORIGINS=https://yhx3425376776.github.io
COOKIE_SECURE=true
```

并确保 API 使用 HTTPS。

### 第二步：把登录/注册改为异步

`store.js` 的 `login()`、`register()` 改为先调用 API，成功后把返回的 `user` 和 `/api/sync` 快照写入本地状态。页面刷新时调用 `/api/auth/me` 判断会话。

### 第三步：把写操作接到 API

| 本地函数 | 后端接口 |
| --- | --- |
| `createTask` | `POST /api/projects/:id/tasks` |
| `updateTask` | `PATCH /api/tasks/:id` |
| `deleteTask` | `DELETE /api/tasks/:id` |
| `setProgress` | `PATCH /api/tasks/:id { progress }` |
| `setTaskStatus` | `PATCH /api/tasks/:id { status }` |
| `toggleSubtask` | `PATCH /api/tasks/:id/subtasks/:sid { done }` |
| `addComment` | `POST /api/tasks/:id/comments` |
| `rateMember` | `POST /api/members/:id/ratings` |
| `markRead` / `markAllRead` | 对应 notifications 接口 |

写成功后用响应更新本地对象；收到 SSE `change` 时调用 `/sync` 并整体替换快照。

> 当前测试版仍可保留“本地演示模式”：当 `WM_API_BASE` 为空时不发网络请求；配置后切到云端模式。这样 GitHub Pages 上的演示不会因为 API 未启动而白屏。

---

## 7. 安全与生产化清单

参考实现已经包含：scrypt 密码哈希、会话 token 只存哈希、HttpOnly Cookie、Origin/CORS 限制、服务端权限校验、评分规则、请求体大小限制、登录/注册/评分限流、软删除、SSE 心跳。

正式上线前至少还要：

- [ ] **HTTPS + 反向代理**（Caddy / Nginx），并设置 `COOKIE_SECURE=true`、`TRUST_PROXY=1`。
- [ ] **PostgreSQL** 替代 SQLite，使用连接池与事务；多实例部署时 SQLite 文件锁不合适。
- [ ] **Redis** 做限流和会话/事件总线（当前限流和 SSE 都是单进程内存）。
- [ ] **邮箱验证 + 找回密码 + 修改密码**，以及可选的两步验证。
- [ ] **CSRF token**（尤其是 `SameSite=None` 跨站 Cookie 场景）。
- [ ] **审计日志**：登录、邀请、删除、评分、权限变更。
- [ ] **备份**：SQLite 使用 WAL + 定时快照；Postgres 使用托管备份。
- [ ] **可观测性**：结构化日志、错误追踪、健康检查、慢查询。
- [ ] **内容安全**：用户简介/评论做长度限制与输出转义（前端已转义，服务端也建议统一策略）。
- [ ] **隐私**：成员邮箱/电话只对必要角色可见；提供导出与注销账号。
- [ ] **邀请链接**：当前按已注册邮箱邀请；正式版应使用一次性邀请 token。

### 部署选择

| 方案 | 适合 | 注意 |
| --- | --- | --- |
| 本机 / 实验室服务器 | 课程演示、内网使用 | 需要固定 IP / 内网穿透；SQLite 可用 |
| VPS + Docker + Caddy | 最可控，国内访问较稳定 | 持久化 `server/data` 卷；配置 HTTPS |
| Railway / Render / Fly.io | 快速上线 | 免费层通常没有持久磁盘，SQLite 会丢；需要外挂 Postgres/Volume |
| 微信云托管 / 腾讯云 | 小程序生态 | 与小程序登录、对象存储结合更顺 |

GitHub Pages 只能托管静态文件，**不能运行这个 Node 服务**。当前项目仓库可以同时放前端与后端源码，但 API 需要单独部署。

---

## 8. 测试

```bash
npm run server:test
```

当前测试覆盖：

- 健康检查
- 注册、自动创建首个项目、Cookie 会话、退出
- Bearer Token 模式
- 任务创建 / 进度 / 评论 / 删除
- `/api/sync` ETag 304
- 低于 60 分服务端拒绝创建任务
- 邀请成员后共享项目
- 评分加权更新 + 24 小时重复评分拦截
- CORS 白名单

测试使用 `:memory:` SQLite，不会改动本地演示库。

---

## 9. 已知限制

- 同步接口返回全量快照，不是增量补丁；数据量大时应改成 `since` 游标 + tombstone。
- 冲突策略是“最后写入获胜”，没有 `revision` / `If-Match` 乐观锁。
- 没有邮件服务、密码找回、邮箱验证、账号注销。
- 没有文件上传、实验数据存储、全文搜索。
- SSE 是单进程内存广播；多实例需要 Redis Pub/Sub。
- 评分 24 小时限制基于服务端时间；没有申诉/复评工作流。

这些不是“不能用”的问题，而是从测试版走向真实多人产品时需要逐项补齐的边界。
