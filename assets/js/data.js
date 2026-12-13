/**
 * Demo domain data for WorkManage.
 * All timestamps are generated relative to "today" so the prototype always
 * looks alive, even when it is opened months after the original project.
 */

export const SCORE_THRESHOLD = 60;
export const DATA_VERSION = 3;
export const STORAGE_KEY = 'workmanage.demo.v3';

export const STATUS_META = {
  todo: { label: '待开始', color: 'muted' },
  doing: { label: '进行中', color: 'brand' },
  review: { label: '待审核', color: 'amber' },
  done: { label: '已完成', color: 'teal' }
};

export const PRIORITY_META = {
  high: { label: '高优先级', short: '高', color: 'rose' },
  medium: { label: '中优先级', short: '中', color: 'amber' },
  low: { label: '低优先级', short: '低', color: 'muted' }
};

export const PROJECT_COLORS = ['#5468ff', '#16b6a4', '#ef9f37', '#8a7bf5', '#e96178', '#2f80ed'];

const DAY = 86400000;

export function startOfDay(value = new Date()) {
  const d = new Date(value);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** ISO timestamp n days from today, at a specific local hour. */
export function stamp(dayOffset = 0, hour = 18, minute = 0) {
  const d = startOfDay();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function hoursAgo(hours = 1) {
  return new Date(Date.now() - hours * 3600000).toISOString();
}

export function daysAgo(days = 1) {
  return stamp(-days, 10);
}

export function dateInputValue(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

export function fromDateInput(value, endOfDay = true) {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return null;
  const date = new Date(y, m - 1, d, endOfDay ? 18 : 9, 0, 0, 0);
  return date.toISOString();
}

function comment(id, userId, text, createdAt) {
  return { id, userId, text, createdAt };
}

function subtask(id, title, done = false) {
  return { id, title, done };
}

export function seedData() {
  const users = [
    {
      id: 'u1',
      name: '马雨恒',
      initials: '马',
      role: 'owner',
      title: '项目负责人',
      organization: '计算机与信息工程学院',
      studentId: '20221113156',
      email: 'mayuheng@sspu.edu.cn',
      phone: '191****9353',
      color: '#5468ff',
      score: 92,
      ratingCount: 8,
      bio: '负责课题组整体进度、里程碑与对外沟通，关注科研协作流程的数字化。',
      joinedAt: stamp(-320, 9)
    },
    {
      id: 'u2',
      name: '睢明宇',
      initials: '睢',
      role: 'member',
      title: '前端与数据可视化',
      organization: '计算机与信息工程学院',
      studentId: '20221113146',
      email: 'suimingyu@sspu.edu.cn',
      phone: '158****3523',
      color: '#16b6a4',
      score: 86,
      ratingCount: 7,
      bio: '负责 WorkManage 前端交互、任务看板与甘特图组件，喜欢把复杂进度讲清楚。',
      joinedAt: stamp(-300, 9)
    },
    {
      id: 'u3',
      name: '刘志远',
      initials: '刘',
      role: 'member',
      title: '后端与数据库',
      organization: '计算机与信息工程学院',
      studentId: '20221113159',
      email: 'liuzhiyuan@sspu.edu.cn',
      phone: '159****5280',
      color: '#e96178',
      score: 58,
      ratingCount: 6,
      bio: '负责接口与数据库设计，关注交付节奏、接口质量与数据一致性。',
      joinedAt: stamp(-300, 9)
    },
    {
      id: 'u4',
      name: '陈思远',
      initials: '陈',
      role: 'member',
      title: '算法研究',
      organization: '数理与统计学院',
      studentId: '20221113204',
      email: 'chensiyuan@sspu.edu.cn',
      phone: '137****6621',
      color: '#ef9f37',
      score: 74,
      ratingCount: 5,
      bio: '负责医学影像分割与分类基线实验，正在推进可解释性分析。',
      joinedAt: stamp(-260, 9)
    },
    {
      id: 'u5',
      name: '林晓',
      initials: '林',
      role: 'member',
      title: '调研与文档',
      organization: '计算机与信息工程学院',
      studentId: '20221113218',
      email: 'linxiao@sspu.edu.cn',
      phone: '136****2048',
      color: '#8a7bf5',
      score: 81,
      ratingCount: 6,
      bio: '负责用户访谈、数据合规材料与结题文档，擅长把过程沉淀成可复用的方法。',
      joinedAt: stamp(-250, 9)
    }
  ];

  const projects = [
    {
      id: 'p1',
      name: '多模态医疗影像辅助诊断',
      code: 'KY-2024-017',
      description: '面向肺部 CT 与病理切片的多模态辅助诊断研究，构建可解释的病灶分割与分类基线，完成阶段性实验报告。',
      color: '#5468ff',
      mark: '医',
      status: 'active',
      ownerId: 'u1',
      memberIds: ['u1', 'u2', 'u3', 'u4', 'u5'],
      startDate: stamp(-60, 9),
      endDate: stamp(45, 18),
      createdAt: stamp(-60, 9),
      tags: ['校级重点', '医工交叉'],
      milestones: [
        { id: 'm1', title: '数据治理与标注规范', date: stamp(-18, 18), status: 'done' },
        { id: 'm2', title: '病灶分割基线达标', date: stamp(10, 18), status: 'current' },
        { id: 'm3', title: '阶段性论文初稿', date: stamp(28, 18), status: 'upcoming' },
        { id: 'm4', title: '项目结题验收', date: stamp(45, 18), status: 'upcoming' }
      ]
    },
    {
      id: 'p2',
      name: '课题组协作平台 Beta',
      code: 'DEV-2024-006',
      description: 'WorkManage 2.0 的 Beta 迭代：任务看板、评分权限、进度可视化与消息中心，先在本课题组内部试用。',
      color: '#16b6a4',
      mark: '协',
      status: 'active',
      ownerId: 'u1',
      memberIds: ['u1', 'u2', 'u3', 'u5'],
      startDate: stamp(-35, 9),
      endDate: stamp(25, 18),
      createdAt: stamp(-35, 9),
      tags: ['产品迭代', 'Beta 内测'],
      milestones: [
        { id: 'm1', title: '需求访谈与复盘', date: stamp(-20, 18), status: 'done' },
        { id: 'm2', title: 'Beta 内测发布', date: stamp(7, 18), status: 'current' },
        { id: 'm3', title: '正式版发布', date: stamp(25, 18), status: 'upcoming' }
      ]
    },
    {
      id: 'p3',
      name: '城市绿地植被分布调查',
      code: 'KY-2024-021',
      description: '结合遥感影像与样地调查，分析城市绿地植被覆盖与空间分布特征，形成可复用的调研与可视化流程。',
      color: '#ef9f37',
      mark: '绿',
      status: 'active',
      ownerId: 'u4',
      memberIds: ['u1', 'u2', 'u4', 'u5'],
      startDate: stamp(-90, 9),
      endDate: stamp(60, 18),
      createdAt: stamp(-90, 9),
      tags: ['交叉学科', '实地调研'],
      milestones: [
        { id: 'm1', title: '样地调查与数据回收', date: stamp(-30, 18), status: 'done' },
        { id: 'm2', title: '遥感分类实验', date: stamp(18, 18), status: 'current' },
        { id: 'm3', title: '调查报告定稿', date: stamp(55, 18), status: 'upcoming' }
      ]
    }
  ];

  const tasks = [
    {
      id: 't1',
      projectId: 'p1',
      title: '医学影像数据清洗与标注规范',
      description: '完成第一批 1,200 例肺部 CT 的去重、脱敏与标注一致性检查，并输出可供标注平台复用的规范文档。\n\n验收标准：抽样一致率 ≥ 95%，异常样本全部登记。',
      status: 'doing',
      priority: 'high',
      assigneeId: 'u4',
      creatorId: 'u1',
      startDate: stamp(-18, 9),
      dueDate: stamp(2, 18),
      progress: 65,
      tags: ['数据治理', '标注'],
      subtasks: [
        subtask('s1', '完成 1,200 例影像去重与脱敏', true),
        subtask('s2', '抽检 200 例标注一致性', true),
        subtask('s3', '输出标注规范 v1.2', false),
        subtask('s4', '与标注平台完成字段对齐', false)
      ],
      comments: [
        comment('c1', 'u1', '辛苦，规范文档里把「结节」和「磨玻璃影」的边界写清楚，标注同学容易混。', hoursAgo(26)),
        comment('c2', 'u4', '收到。今天补一轮抽检，明天下午前把 v1.2 发群里。', hoursAgo(23)),
        comment('c3', 'u5', '合规材料里也需要这份规范，方便的话同步我一份。', hoursAgo(4))
      ],
      createdAt: stamp(-18, 9),
      updatedAt: hoursAgo(2)
    },
    {
      id: 't2',
      projectId: 'p1',
      title: '病灶分割模型基线训练',
      description: '基于 nnU-Net 完成肺部病灶分割基线训练，记录 Dice、HD95 与推理耗时，为后续多模态融合提供对照。',
      status: 'doing',
      priority: 'high',
      assigneeId: 'u4',
      creatorId: 'u1',
      startDate: stamp(-10, 9),
      dueDate: stamp(5, 18),
      progress: 42,
      tags: ['模型训练', '基线'],
      subtasks: [
        subtask('s1', '完成数据划分与预处理', true),
        subtask('s2', '跑通 nnU-Net 五折训练', false),
        subtask('s3', '整理 Dice / HD95 对比表', false)
      ],
      comments: [
        comment('c1', 'u1', '这次先把单模态基线跑稳，多模态融合放到下一阶段，不要同时开太多实验。', hoursAgo(30)),
        comment('c2', 'u4', '目前第 2 折 Dice 0.842，比上周高 3 个点。显存有点紧，晚上排队跑。', hoursAgo(9)),
        comment('c3', 'u2', '结果表结构发我，我接到可视化页面上。', hoursAgo(5))
      ],
      createdAt: stamp(-10, 9),
      updatedAt: hoursAgo(1)
    },
    {
      id: 't3',
      projectId: 'p1',
      title: '标注平台前端交互联调',
      description: '完成任务列表、标注画布与进度保存的前端联调，修复切换样本时未保存导致的进度丢失问题。',
      status: 'review',
      priority: 'medium',
      assigneeId: 'u2',
      creatorId: 'u1',
      startDate: stamp(-12, 9),
      dueDate: stamp(1, 18),
      progress: 90,
      tags: ['前端', '联调'],
      subtasks: [
        subtask('s1', '接入任务列表接口', true),
        subtask('s2', '修复画布切换丢失进度', true),
        subtask('s3', '补充空状态与错误提示', true)
      ],
      comments: [
        comment('c1', 'u2', '本地已经跑通，等后端把批量保存接口发到测试环境就能提交审核。', hoursAgo(7)),
        comment('c2', 'u3', '接口今天傍晚发测试环境，字段和文档保持一致。', hoursAgo(6))
      ],
      createdAt: stamp(-12, 9),
      updatedAt: hoursAgo(3)
    },
    {
      id: 't4',
      projectId: 'p1',
      title: '医学数据脱敏与合规审查',
      description: '核对数据采集知情同意、脱敏字段与访问权限，形成合规审查记录，提交学院备案。',
      status: 'done',
      priority: 'high',
      assigneeId: 'u5',
      creatorId: 'u1',
      startDate: stamp(-25, 9),
      dueDate: stamp(-2, 18),
      progress: 100,
      tags: ['合规', '文档'],
      subtasks: [
        subtask('s1', '核对知情同意模板', true),
        subtask('s2', '完成字段级脱敏检查', true),
        subtask('s3', '提交学院备案', true)
      ],
      comments: [
        comment('c1', 'u1', '这份材料后面结题还要用，归档路径发我一下。', hoursAgo(30)),
        comment('c2', 'u5', '已放到课题组共享盘的「03-合规」目录。', hoursAgo(26))
      ],
      createdAt: stamp(-25, 9),
      updatedAt: hoursAgo(22)
    },
    {
      id: 't5',
      projectId: 'p1',
      title: '阶段性实验报告撰写',
      description: '汇总数据治理、基线模型与前端联调的阶段性结果，形成 8–10 页的实验报告，供组会讨论。',
      status: 'todo',
      priority: 'medium',
      assigneeId: 'u1',
      creatorId: 'u1',
      startDate: stamp(-1, 9),
      dueDate: stamp(7, 18),
      progress: 10,
      tags: ['写作', '组会'],
      subtasks: [
        subtask('s1', '整理实验图表与指标', false),
        subtask('s2', '撰写结果与讨论', false),
        subtask('s3', '组会前完成内部评审', false)
      ],
      comments: [
        comment('c1', 'u5', '文献综述部分我可以先起一版，周四前给你。', hoursAgo(16))
      ],
      createdAt: stamp(-2, 9),
      updatedAt: hoursAgo(16)
    },
    {
      id: 't6',
      projectId: 'p1',
      title: '推理服务接口压力测试',
      description: '对分割推理服务进行并发压测，记录 P95 延迟、错误率与显存占用，输出可复现的压测脚本。',
      status: 'doing',
      priority: 'high',
      assigneeId: 'u3',
      creatorId: 'u1',
      startDate: stamp(-8, 9),
      dueDate: stamp(-1, 18),
      progress: 35,
      tags: ['后端', '性能'],
      subtasks: [
        subtask('s1', '搭建压测环境', true),
        subtask('s2', '完成 50 并发基线测试', false),
        subtask('s3', '输出压测报告与优化建议', false)
      ],
      comments: [
        comment('c1', 'u1', '这项已经逾期一天了，今天先给我一个当前数据，不要等全部跑完。', hoursAgo(18)),
        comment('c2', 'u3', '环境昨晚才打通，今天中午前先发 20 并发的初步结果。', hoursAgo(12))
      ],
      createdAt: stamp(-8, 9),
      updatedAt: hoursAgo(12)
    },
    {
      id: 't7',
      projectId: 'p1',
      title: '可解释性热力图模块',
      description: '为分类模型增加 Grad-CAM 热力图输出，支持前端在病例详情页叠加显示。',
      status: 'todo',
      priority: 'low',
      assigneeId: 'u2',
      creatorId: 'u4',
      startDate: stamp(3, 9),
      dueDate: stamp(16, 18),
      progress: 0,
      tags: ['可视化', '可解释性'],
      subtasks: [
        subtask('s1', '确定热力图接口格式', false),
        subtask('s2', '前端叠加与图层切换', false)
      ],
      comments: [],
      createdAt: stamp(-3, 9),
      updatedAt: stamp(-3, 9)
    },
    {
      id: 't8',
      projectId: 'p2',
      title: '任务看板拖拽体验优化',
      description: '优化任务卡片在四个状态列之间的拖拽反馈，补齐移动端长按拖拽与状态回退提示。',
      status: 'doing',
      priority: 'medium',
      assigneeId: 'u2',
      creatorId: 'u1',
      startDate: stamp(-6, 9),
      dueDate: stamp(3, 18),
      progress: 60,
      tags: ['交互', '看板'],
      subtasks: [
        subtask('s1', '桌面端拖拽占位与高亮', true),
        subtask('s2', '移动端长按拖拽', true),
        subtask('s3', '失败回滚与提示', false)
      ],
      comments: [
        comment('c1', 'u1', '拖到「已完成」时最好弹一个轻提示，避免误操作。', hoursAgo(20)),
        comment('c2', 'u2', '好，我加一个 5 秒内可撤销的 toast。', hoursAgo(19))
      ],
      createdAt: stamp(-6, 9),
      updatedAt: hoursAgo(19)
    },
    {
      id: 't9',
      projectId: 'p2',
      title: '评分权限规则接口开发',
      description: '实现成员评分低于 60 分时禁止创建任务的权限校验，并提供负责人复评恢复权限的接口。',
      status: 'todo',
      priority: 'high',
      assigneeId: 'u3',
      creatorId: 'u1',
      startDate: stamp(0, 9),
      dueDate: stamp(4, 18),
      progress: 0,
      tags: ['后端', '权限'],
      subtasks: [
        subtask('s1', '设计评分与权限数据表', false),
        subtask('s2', '实现创建任务权限校验', false),
        subtask('s3', '补充接口测试用例', false)
      ],
      comments: [
        comment('c1', 'u1', '这条是 Beta 的核心差异化功能，接口文档今天先对齐。', hoursAgo(8))
      ],
      createdAt: hoursAgo(8),
      updatedAt: hoursAgo(8)
    },
    {
      id: 't10',
      projectId: 'p2',
      title: '用户访谈与需求复盘',
      description: '访谈 3 个课题组，复盘上一版使用反馈，输出 Beta 需求优先级列表。',
      status: 'done',
      priority: 'low',
      assigneeId: 'u5',
      creatorId: 'u1',
      startDate: stamp(-20, 9),
      dueDate: stamp(-4, 18),
      progress: 100,
      tags: ['调研', '需求'],
      subtasks: [
        subtask('s1', '完成 3 组访谈', true),
        subtask('s2', '整理需求优先级', true)
      ],
      comments: [
        comment('c1', 'u5', '访谈记录已整理，最高频的三个诉求是：进度透明、少填表、成员贡献可追溯。', hoursAgo(52))
      ],
      createdAt: stamp(-20, 9),
      updatedAt: hoursAgo(50)
    },
    {
      id: 't11',
      projectId: 'p2',
      title: 'Beta 版本回归测试',
      description: '覆盖登录、任务创建、评分权限、消息通知与数据重置五条主链路，输出回归清单。',
      status: 'todo',
      priority: 'high',
      assigneeId: 'u1',
      creatorId: 'u1',
      startDate: stamp(2, 9),
      dueDate: stamp(6, 18),
      progress: 0,
      tags: ['测试', '发布'],
      subtasks: [
        subtask('s1', '编写回归用例清单', false),
        subtask('s2', '完成桌面端回归', false),
        subtask('s3', '完成移动端回归', false)
      ],
      comments: [],
      createdAt: stamp(-1, 9),
      updatedAt: stamp(-1, 9)
    },
    {
      id: 't12',
      projectId: 'p2',
      title: '甘特图组件开发',
      description: '实现按周展开的项目甘特图，支持任务条、进度填充与今日参考线。',
      status: 'review',
      priority: 'medium',
      assigneeId: 'u2',
      creatorId: 'u1',
      startDate: stamp(-9, 9),
      dueDate: stamp(0, 18),
      progress: 85,
      tags: ['组件', '可视化'],
      subtasks: [
        subtask('s1', '时间轴与周刻度', true),
        subtask('s2', '任务条与进度填充', true),
        subtask('s3', '响应式横向滚动', true)
      ],
      comments: [
        comment('c1', 'u2', '组件已经合并到 Beta 分支，今天补一下移动端截图。', hoursAgo(5)),
        comment('c2', 'u1', '收到，我下班前验收。', hoursAgo(4))
      ],
      createdAt: stamp(-9, 9),
      updatedAt: hoursAgo(4)
    },
    {
      id: 't13',
      projectId: 'p2',
      title: '消息中心已读同步',
      description: '实现消息已读状态在多端同步，支持一键全部已读与未读筛选。',
      status: 'todo',
      priority: 'low',
      assigneeId: 'u3',
      creatorId: 'u2',
      startDate: stamp(1, 9),
      dueDate: stamp(9, 18),
      progress: 0,
      tags: ['后端', '消息'],
      subtasks: [
        subtask('s1', '已读状态接口', false),
        subtask('s2', '前端未读计数联动', false)
      ],
      comments: [],
      createdAt: stamp(-2, 9),
      updatedAt: stamp(-2, 9)
    },
    {
      id: 't14',
      projectId: 'p3',
      title: '样地植被数据整理',
      description: '整理 24 个样地的乔木、灌木与草本覆盖数据，统一物种名录并完成缺失值检查。',
      status: 'doing',
      priority: 'low',
      assigneeId: 'u5',
      creatorId: 'u4',
      startDate: stamp(-15, 9),
      dueDate: stamp(8, 18),
      progress: 72,
      tags: ['数据整理', '样地'],
      subtasks: [
        subtask('s1', '统一物种名录', true),
        subtask('s2', '缺失值与异常值检查', true),
        subtask('s3', '输出分析用宽表', false)
      ],
      comments: [
        comment('c1', 'u4', '宽表里保留样地编号和经纬度，后面做空间插值要用。', hoursAgo(28))
      ],
      createdAt: stamp(-15, 9),
      updatedAt: hoursAgo(24)
    },
    {
      id: 't15',
      projectId: 'p3',
      title: '遥感影像分类实验',
      description: '使用随机森林与轻量 CNN 对研究区遥感影像进行分类，比较总体精度与 Kappa 系数。',
      status: 'todo',
      priority: 'medium',
      assigneeId: 'u4',
      creatorId: 'u4',
      startDate: stamp(2, 9),
      dueDate: stamp(12, 18),
      progress: 0,
      tags: ['遥感', '模型'],
      subtasks: [
        subtask('s1', '完成影像预处理', false),
        subtask('s2', '训练两组分类器', false),
        subtask('s3', '输出精度对比', false)
      ],
      comments: [],
      createdAt: stamp(-4, 9),
      updatedAt: stamp(-4, 9)
    },
    {
      id: 't16',
      projectId: 'p3',
      title: '调研问卷设计与预调研',
      description: '围绕城市绿地使用频率与满意度设计问卷，完成 30 份预调研并修订题项。',
      status: 'done',
      priority: 'low',
      assigneeId: 'u5',
      creatorId: 'u4',
      startDate: stamp(-30, 9),
      dueDate: stamp(-6, 18),
      progress: 100,
      tags: ['问卷', '调研'],
      subtasks: [
        subtask('s1', '完成问卷初稿', true),
        subtask('s2', '预调研 30 份', true),
        subtask('s3', '修订并定稿', true)
      ],
      comments: [
        comment('c1', 'u4', '预调研数据看起来不错，第二部分的题项可以再收敛一点。', hoursAgo(80))
      ],
      createdAt: stamp(-30, 9),
      updatedAt: hoursAgo(76)
    },
    {
      id: 't17',
      projectId: 'p3',
      title: '空间分布可视化',
      description: '将样地数据与分类结果叠加到地图上，输出可用于报告的静态图与交互页面。',
      status: 'todo',
      priority: 'low',
      assigneeId: 'u2',
      creatorId: 'u4',
      startDate: stamp(8, 9),
      dueDate: stamp(20, 18),
      progress: 0,
      tags: ['地图', '可视化'],
      subtasks: [
        subtask('s1', '确定底图与图层结构', false),
        subtask('s2', '实现样地交互弹窗', false)
      ],
      comments: [],
      createdAt: stamp(-3, 9),
      updatedAt: stamp(-3, 9)
    }
  ];

  const notifications = [
    {
      id: 'n1',
      type: 'comment',
      title: '陈思远 在任务中提到了你',
      body: '「病灶分割模型基线训练」：目前第 2 折 Dice 0.842，比上周高 3 个点，结果表已更新。',
      createdAt: hoursAgo(0.4),
      read: false,
      taskId: 't2',
      route: '#/tasks/t2'
    },
    {
      id: 'n2',
      type: 'deadline',
      title: '2 项任务将在 48 小时内截止',
      body: '「医学影像数据清洗与标注规范」和「标注平台前端交互联调」即将到期，建议今天同步一次进展。',
      createdAt: hoursAgo(2),
      read: false,
      route: '#/tasks'
    },
    {
      id: 'n3',
      type: 'score',
      title: '成员评分周报已生成',
      body: '刘志远当前 58 分，低于 60 分权限线，已暂停创建任务权限；负责人可在成员页发起复评。',
      createdAt: hoursAgo(5),
      read: false,
      memberId: 'u3',
      route: '#/members/u3'
    },
    {
      id: 'n4',
      type: 'review',
      title: '睢明宇 提交了任务审核',
      body: '「甘特图组件开发」进度 85%，等待负责人确认后归档。',
      createdAt: hoursAgo(9),
      read: true,
      taskId: 't12',
      route: '#/tasks/t12'
    },
    {
      id: 'n5',
      type: 'system',
      title: 'WorkManage Beta 已就绪',
      body: '这是本地演示版本，所有数据仅保存在当前浏览器；可随时在「个人中心」重置。',
      createdAt: daysAgo(2),
      read: true,
      route: '#/profile'
    },
    {
      id: 'n6',
      type: 'milestone',
      title: '项目里程碑已更新',
      body: '「多模态医疗影像辅助诊断」进入病灶分割基线阶段，下一节点为阶段性论文初稿。',
      createdAt: daysAgo(1),
      read: true,
      projectId: 'p1',
      route: '#/projects/p1'
    }
  ];

  const activities = [
    { id: 'a1', type: 'progress', userId: 'u4', taskId: 't1', text: '把「医学影像数据清洗与标注规范」进度更新为 65%', createdAt: hoursAgo(2) },
    { id: 'a2', type: 'comment', userId: 'u1', taskId: 't2', text: '在「病灶分割模型基线训练」下补充了实验节奏说明', createdAt: hoursAgo(4) },
    { id: 'a3', type: 'review', userId: 'u2', taskId: 't12', text: '提交了「甘特图组件开发」等待审核', createdAt: hoursAgo(5) },
    { id: 'a4', type: 'score', userId: 'u3', taskId: null, text: '成员评分更新：刘志远 58 分，触发创建任务权限限制', createdAt: hoursAgo(7) },
    { id: 'a5', type: 'complete', userId: 'u5', taskId: 't4', text: '完成了「医学数据脱敏与合规审查」', createdAt: daysAgo(1) },
    { id: 'a6', type: 'create', userId: 'u1', taskId: 't11', text: '创建了任务「Beta 版本回归测试」', createdAt: daysAgo(2) }
  ];

  const ratings = [
    { id: 'r1', fromUserId: 'u1', toUserId: 'u2', score: 88, comment: '交付稳定，主动补位。', createdAt: daysAgo(12) },
    { id: 'r2', fromUserId: 'u2', toUserId: 'u3', score: 55, comment: '接口交付有延迟，沟通需要更及时。', createdAt: daysAgo(9) },
    { id: 'r3', fromUserId: 'u1', toUserId: 'u3', score: 58, comment: '能力没问题，最近节奏需要调整。', createdAt: daysAgo(7) },
    { id: 'r4', fromUserId: 'u4', toUserId: 'u5', score: 84, comment: '文档和合规材料很扎实。', createdAt: daysAgo(6) }
  ];

  return {
    version: DATA_VERSION,
    seededAt: new Date().toISOString(),
    currentUserId: null,
    users,
    projects,
    tasks,
    notifications,
    activities,
    ratings,
    settings: {
      compact: false,
      weeklyDigest: true
    }
  };
}
