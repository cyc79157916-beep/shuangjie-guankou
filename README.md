# 《双节·关口》互动警示教育游戏

一款面向“中秋 + 国庆”双节场景的廉洁警示教育互动叙事 Web 应用。参与者将扮演基层中层干部李明远，在双节前后的人情往来与围猎试探中经历 **5 个章节、36 个抉择点**，走向 **6 种不同结局**，并结合风险曲线、因果链回溯、党纪法规对照与多周目机制完成沉浸式警示教育。

---

## 核心特性

- **五章沉浸剧情与多重结局**：节前 → 中秋 → 空档 → 国庆 → 节后共 5 章，6 种结局（从“平安度过”到“留置逮捕”），含阶段小结、因果链回溯与党纪法规对照。
- **多周目探索机制**：
  - **二周目**：解锁暗线视角（章末组织视角/家属视角隐藏片段与关键选择提示）。
  - **三周目**：解锁 NPC 内心戏，呈现对话表象背后的真实意图。
- **成就与统计体系**：内置 **23 个成就**、断点续玩、辅助模式（多次失败后可开启风险等级提示）以及个人记录与部门排名统计。
- **全场景视听与移动端适配**：支持微信与移动端横竖屏自适应，配备分角色配音、章节环境音与氛围配乐。
- **三层运行与部署形态**：
  - **自托管模式（默认）**：单 Node.js 服务同域托管前端静态资源与 `/api` 接口，默认使用 Node 内置 SQLite（零原生依赖），可选切换 MySQL 8.0+。
  - **离线试玩包**：支持 `vite-plugin-singlefile` 单文件构建，可在无后端环境下以 `file://` 本地试玩。
  - **云托管模式**：支持在托管域名下通过云端传输层同步玩家进度与成就。

---

## 技术栈

| 层级 | 技术选型 |
|---|---|
| 前端 | React 18、TypeScript、Vite 5、React Router（HashRouter）、Lucide Icons |
| 后端 | Node.js (≥ 22.5)、Express 4、TypeScript（`tsx`） |
| 数据库 | 双驱动适配：SQLite（内置 `node:sqlite`，默认）/ MySQL 8.0+（`mysql2`） |
| 测试 | Vitest（单元 + 集成 + 覆盖率门禁）、Playwright（端到端双视口测试） |

---

## 快速开始

### 环境要求

- **Node.js ≥ 22.5**（后端默认使用内置 `node:sqlite`）

### 安装与开发运行

```bash
# 1. 安装依赖
npm ci

# 2. 启动后端 API（默认端口 3001，首次启动自动执行 database/init.sql 建表）
npm run api:dev

# 3. 另开终端启动前端开发服务器（自动将 /api 代理至 3001）
npm run dev
```

### 生产构建与启动

```bash
# 一键构建前端并启动同域生产服务（访问 http://localhost:3001/）
npm run start:prod

# 或分步执行
npm run build
npm run api:start

# 构建离线单文件试玩包（输出至 dist-offline/）
npm run build:offline
```

---

## 常用脚本与测试

```bash
npm run typecheck        # 前端 TypeScript 类型检查
npm run api:typecheck    # 后端 TypeScript 类型检查
npm test                 # 运行 Vitest 单元测试与集成测试
npm run test:coverage    # 运行测试并校验覆盖率门禁
npm run api:smoke        # 后端 SQLite 冒烟测试（独立测试库）
npm run api:smoke:mysql  # 后端 MySQL 冒烟测试
npm run test:e2e         # Playwright 端到端测试
```

---

## 环境变量说明

### 服务运行与数据库

| 变量名 | 默认值 | 说明 |
|---|---|---|
| `PORT` | `3001` | 后端服务监听端口 |
| `DB_DRIVER` | `sqlite` | 数据库驱动：`sqlite` 或 `mysql` |
| `DB_PATH` | `database/shuangjie.db` | SQLite 数据库文件路径 |
| `MYSQL_HOST` / `MYSQL_PORT` | `127.0.0.1` / `3306` | MySQL 地址与端口 |
| `MYSQL_USER` / `MYSQL_PASSWORD` | `root` / 空 | MySQL 登录凭据 |
| `MYSQL_DATABASE` | `shuangjie` | MySQL 数据库名（可运行 `npm run setup:mysql` 初始化） |

### 素材与二维码生成脚本（按需使用）

| 变量名 | 说明 |
|---|---|
| `DEPLOY_URL` | 生成活动入口二维码时的线上访问地址（`npm run qrcode`） |
| `IMAGE_API_KEY` | 运行 `scripts/gen-*.mjs` 图像/海报生成脚本所需的 API Key |
| `OPENAI_API_KEY` | 运行 `scripts/gen-ai-assets.mjs` 所需的 Chat Completions API Key |
| `MINIMAX_API_KEY` | 运行 `scripts/generate-minimax-voice-assets.mjs` 语音合成脚本所需的 API Key |

---

## 目录结构

```text
.
├── src/                # 前端应用（核心引擎 core、表现层 presentation、页面 pages、状态与传输 hooks/utils）
├── api/                # Express 后端服务（路由 routes、双驱动数据库适配 database/db.ts、冒烟测试）
├── content/            # 剧情剧本、章节配置、结局与音频清单
├── public/             # 运行期静态资源（压缩 WebP 场景图、角色配音、环境音与宣传页）
├── database/           # SQLite / MySQL 建表与种子脚本（init.sql、init.mysql.sql）
├── tests/              # 单元测试、集成测试与 Playwright E2E 测试
├── scripts/            # 素材压缩、二维码、音频/海报生成与验收脚本
├── design/             # UI 视觉规范与界面预览样稿
├── docs/               # 架构设计文档、使用说明与部署 Runbook
└── release/            # 活动入口二维码资源
```

> 注：原始未压缩美术源图（`assets-src/`）、离线 zip 分发包与运行期数据库文件均未纳入版本库，克隆后执行 `npm ci && npm run start:prod` 即可完整运行。

---

## 相关文档

- [使用文档](docs/release/使用文档.md)
- [部署 Runbook](docs/release/deployment-runbook.md)
- [后端 API 文档](api/README.md)
- [MySQL 双驱动测试报告](docs/release/系统测试报告-mysql.md)
