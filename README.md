# WorkManage · 课题组项目进度同步管理

> 让每一次科研协作，都有迹可循。

WorkManage 是一个面向高校课题组的项目进度同步管理 Web 测试版：把**项目、任务、进度、成员评分与权限**收敛在同一个工作台里，用看板、甘特图和趋势图回答“课题现在推进到哪里了”。

本项目源自上海第二工业大学大学生创新创业训练计划项目《基于小程序的课题组项目进度同步管理软件》（项目编号 `2024-xjkj-546`），在原项目“任务分配、进度可视化、成员评分与黑白名单”的核心思路基础上，重构为可在浏览器中直接体验的响应式 Web 版本。

**在线体验：** [https://yhx3425376776.github.io/DATIAO/](https://yhx3425376776.github.io/DATIAO/)

![WorkManage 工作台](docs/screenshots/dashboard.png)

## 功能一览

- **工作台**：整体进度环、进行中/到期/逾期/团队评分指标、项目进度、今日聚焦、趋势图、团队贡献与最新动态。
- **任务中心**：待开始 / 进行中 / 待审核 / 已完成四列看板，支持拖拽改状态、列表视图、按项目/成员/优先级筛选、关键词搜索。
- **任务详情**：进度滑块、快捷进度、子任务勾选、评论、任务动态、编辑与删除。
- **项目空间**：项目概览、里程碑、任务状态分布、成员列表、项目甘特图（任务条 + 进度填充 + 今日线）。
- **成员管理**：综合评分、负责任务数、完成率、平均进度，支持组内评分并实时更新权限状态。
- **评分 × 权限联动**：成员综合评分低于 **60 分**时无法创建任务；评分恢复到 60 分及以上后权限自动恢复。
- **消息通知**：任务分配、评论、审核、评分与里程碑提醒，支持未读筛选和一键已读。
- **本地持久化**：所有演示数据保存在浏览器 `localStorage`，刷新不丢失，可在个人中心一键重置。
- **响应式**：桌面端侧边栏、移动端底部导航，任务抽屉在手机端自动变为底部面板。

## 演示身份

无需注册真实账号，登录页点击任意演示身份即可进入：

| 身份 | 角色 | 初始评分 | 建议体验 |
| --- | --- | --- | --- |
| 马雨恒 | 项目负责人 | 92 | 完整管理权限、创建/编辑项目与任务 |
| 睢明宇 | 前端与数据可视化 | 86 | 成员视角、任务更新与评论 |
| 刘志远 | 后端与数据库 | **58** | 评分低于 60 分，尝试新建任务会触发权限限制 |
| 陈思远 | 算法研究 | 74 | 普通成员视角 |
| 林晓 | 调研与文档 | 81 | 普通成员视角 |

**推荐体验路径：** 用「刘志远」登录 → 点击“新建任务” → 查看权限受限说明 → 切换到「马雨恒」→ 成员页打开刘志远档案 → 给出 85 分 → 评分恢复到 62 分 → 再切回刘志远，创建任务权限已恢复。

也可以用登录页的“创建测试账号”注册一个新成员，初始评分为 75 分。

## 界面预览

| 任务看板 | 项目甘特图 |
| --- | --- |
| ![任务看板](docs/screenshots/tasks.png) | ![项目甘特图](docs/screenshots/gantt.png) |

| 成员评分 | 任务详情 |
| --- | --- |
| ![成员评分](docs/screenshots/members.png) | ![任务详情](docs/screenshots/task-drawer.png) |

<p align="center">
  <img src="docs/screenshots/mobile-login.png" width="270" alt="移动端登录">
  <img src="docs/screenshots/mobile-dashboard.png" width="270" alt="移动端工作台">
  <img src="docs/screenshots/mobile-tasks.png" width="270" alt="移动端任务看板">
</p>

## 本地运行

项目是纯静态站点，无构建步骤、无第三方运行时依赖。

```bash
# Node.js 18+
npm run dev
# → http://127.0.0.1:5173
```

> Windows PowerShell 如果提示“禁止运行 npm.ps1”，把命令改成 `npm.cmd run dev` 即可。

也可以使用任意静态服务器：

```bash
python -m http.server 5173
```

> 不要直接双击 `index.html`：应用使用 ES Modules，`file://` 协议下浏览器会阻止模块加载。

## 后端（多用户 / 云同步）

仓库新增了一个可直接运行的参考后端 [`server/`](server/README.md)，用 Node.js 内置模块实现，零 npm 依赖：

- 邮箱 + 密码注册 / 登录，`scrypt` 密码哈希，HttpOnly 会话 Cookie
- 小程序 / API 客户端可使用 `X-WM-Client: api` + Bearer Token
- 项目、任务、子任务、评论、评分、通知的服务端 CRUD
- 服务端权限校验：低于 60 分禁止创建任务，非项目成员无法越权访问
- `GET /api/sync` 全量快照 + ETag `304`，`GET /api/events` SSE 变更通知
- SQLite WAL 持久化，演示数据与前端一致（5 个账号、3 个项目、17 个任务）
- Node 原生测试、Dockerfile 与部署说明

```bash
npm run server:seed   # 生成演示数据库
npm run server        # http://127.0.0.1:8787
npm run server:test   # 8 组 API 测试
```

演示账号密码统一为 `workmanage`，例如 `liuzhiyuan@sspu.edu.cn`（58 分，用来验证创建任务会被服务端拒绝）。

> GitHub Pages 仍然只托管静态前端；后端需要单独部署到 VPS / 容器 / 云托管。当前线上页面保持“本地演示模式”以避免依赖尚未部署的 API，`server/` 已可直接运行。完整架构、API、前端接入步骤和生产化清单见 **[server/README.md](server/README.md)**。

## 技术实现

- 原生 **HTML / CSS / JavaScript (ES Modules)**，无框架、无 CDN 依赖。
- 自绘 SVG 进度环、趋势图、甘特图与图标系统。
- 原生 drag & drop 任务看板；CSS 变量 + 媒体查询实现响应式。
- `localStorage` 数据持久化，单一数据层 `store.js` 负责领域操作与活动记录。
- 部署为 GitHub Pages 静态站点。

```
DATIAO/
├── index.html
├── assets/
│   ├── css/app.css          # 设计令牌、布局与组件
│   ├── js/
│   │   ├── app.js           # 路由、事件、交互编排
│   │   ├── views.js         # 页面与弹层视图
│   │   ├── store.js         # 领域操作与 localStorage
│   │   ├── data.js          # 演示数据与状态枚举
│   │   ├── ui.js            # 通用 UI 工具与 SVG 图表
│   │   └── icons.js         # 本地图标集
│   └── img/                 # Logo / favicon
├── server/                  # 可运行后端参考实现（Node 内置模块 + SQLite）
│   ├── src/                 # 认证、路由、领域逻辑、SSE、种子
│   ├── test/api.test.js     # 8 组 API 测试
│   ├── Dockerfile
│   └── README.md            # 后端架构 / API / 接入 / 生产化清单
├── docs/screenshots/        # README 截图
├── scripts/
│   ├── serve.mjs            # 零依赖本地服务器
│   └── deploy-github.mjs    # GitHub API 部署脚本
├── docker-compose.yml
└── package.json
```

## 部署到 GitHub Pages

仓库已包含一个只依赖 GitHub REST API 的部署脚本，**无需本地安装 git**。

```powershell
# 1. 创建一个 classic PAT，勾选 repo 权限
$env:GITHUB_TOKEN = "ghp_xxx"

# 2. 创建（或更新）DATIAO 仓库、提交静态文件并开启 Pages
npm run deploy
```

脚本会：

1. 通过 `GET /user` 识别账号；
2. 创建 `DATIAO` 公共仓库（已存在则复用）；
3. 以 Git Tree/Commit API 提交 `index.html`、`assets/`、`docs/` 等白名单文件；
4. 开启 GitHub Pages（`main` 分支根目录）并轮询首次构建；
5. 输出仓库地址与线上 URL。

默认仓库名 `DATIAO`，可通过 `GITHUB_REPO` 覆盖；分支默认 `main`。也支持 `node scripts/deploy-github.mjs --dry-run` 预览将要上传的文件。

> PAT 只从环境变量读取，不会写入项目文件。部署完成后建议在 GitHub 设置中撤销该 token。

## 数据与范围说明

这是**前端交互测试版**，不是生产系统：

- 没有后端、数据库或真实鉴权；登录密码校验仅作交互演示。
- 评分、消息、任务与项目数据均保存在当前浏览器，换设备/清缓存后不会同步。
- “邀请成员”与“忘记密码”只演示流程，不会真正发送邮件。
- “周报摘要”“紧凑模式”等偏好保存在本地。

后续若产品化，建议按以下顺序演进：接入真实鉴权与多人实时同步 → 服务端权限校验与审计日志 → 文件/实验数据存储 → 评分申诉与复评流程 → 移动端小程序 / PWA。

## 项目信息

- 项目名称：基于小程序的课题组项目进度同步管理软件
- 项目编号：2024-xjkj-546
- 学校：上海第二工业大学
- 项目负责人：马雨恒
- 团队成员：睢明宇、刘志远
- 指导教师：齐燕舞
- 测试版版本：v0.9 Beta

本项目为学习、竞赛与展示用途的测试版本。
