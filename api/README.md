# 《双节·关口》后端 API

Node.js + Express + TypeScript + SQLite（Node 内置 `node:sqlite`，零原生依赖）。

## 快速开始

```bash
npm install            # 安装依赖（express 已在根 package.json 中）
npm run api:dev        # 开发模式（tsx watch，默认端口 3001）
npm run api:start      # 启动服务
npm run api:typecheck  # API 代码类型检查
```

环境变量：

| 变量 | 默认值 | 说明 |
|---|---|---|
| `PORT` | `3001` | 服务端口 |
| `DB_PATH` | `database/shuangjie.db` | SQLite 数据库文件路径 |

首次启动自动执行 `database/init.sql` 完成建表与章节种子数据（幂等）。

测试：

```bash
./node_modules/.bin/tsx api/smoke-test.ts   # 冒烟测试（15 项，独立测试库，不污染正式数据）
```

## 统一响应格式

成功：

```json
{ "success": true, "data": { } }
```

失败：

```json
{ "success": false, "error": { "code": "BAD_REQUEST", "message": "参数说明" } }
```

错误码：`BAD_REQUEST`(400) / `NOT_FOUND`(404) / `INTERNAL_ERROR`(500)。

---

## 1. 用户管理

### POST /api/users/login

用户登录。按「部门 + 姓名」查找，不存在则自动注册（同部门同名唯一）。

**请求体**

```json
{ "department": "党建工作部", "name": "张三" }
```

**响应 200**

```json
{
  "success": true,
  "data": { "id": 1, "department": "党建工作部", "name": "张三", "created_at": "2026-09-08 10:00:00" }
}
```

错误：`400` department/name 缺失或为空。

### GET /api/users/:id

获取用户信息。

**响应 200**：`data` 为用户对象（字段同上）。
错误：`400` id 非法；`404` 用户不存在。

---

## 2. 章节管理

### GET /api/chapters

获取章节列表（仅启用章节，按 sort_order 排序）。

**响应 200**

```json
{
  "success": true,
  "data": [
    { "id": 1, "title": "第一章·节前·萌芽", "description": "...", "sort_order": 1, "is_active": 1 }
  ]
}
```

### GET /api/chapters/progress/:userId

获取用户在全部章节上的进度（未开始的章节为 `locked`、分数 0）。

**响应 200**

```json
{
  "success": true,
  "data": [
    {
      "chapter_id": 1, "title": "第一章·节前·萌芽", "sort_order": 1,
      "status": "completed", "score": 85, "ending_id": "A", "completed_at": "..."
    }
  ]
}
```

错误：`400` userId 非法；`404` 用户不存在。

### POST /api/chapters/progress

更新用户章节进度。同一 `(userId, chapterId)` 仅保留一条记录，重复提交为更新（幂等）；未传字段保留旧值。`status` 为 `completed` 时自动写入 `completed_at`。

**请求体**

```json
{
  "userId": 1,
  "chapterId": 2,
  "status": "completed",
  "score": 85,
  "endingId": "A",
  "choices": [{ "nodeId": "n1", "optionId": "o2" }],
  "playDuration": 320
}
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `userId` | 是 | 正整数 |
| `chapterId` | 是 | 正整数 |
| `status` | 否 | `locked` / `unlocked` / `in_progress` / `completed` |
| `score` | 否 | 0-100 整数 |
| `endingId` | 否 | 结局标识 |
| `choices` | 否 | 选择记录，序列化为 JSON 存储 |
| `playDuration` | 否 | 游玩时长（秒），非负整数 |

**响应 200**：`data` 为完整进度记录。
错误：`400` 参数缺失/非法；`404` 用户或章节不存在。

---

## 3. 统计查询

### GET /api/stats/user/:userId

单个用户统计（基于 `user_stats` 视图）。

**响应 200**

```json
{
  "success": true,
  "data": {
    "department": "党建工作部", "name": "张三",
    "total_plays": 3, "total_score": 240, "avg_score": 80, "completed_chapters": 2
  }
}
```

错误：`400` userId 非法；`404` 用户不存在。

### GET /api/stats/department

部门排名（按总分降序，同分按完成章节数降序）。

**响应 200**

```json
{
  "success": true,
  "data": [
    {
      "department": "党建工作部", "user_count": 5,
      "total_score": 1200, "avg_score": 80.0, "completed_chapters": 12, "rank": 1
    }
  ]
}
```

### GET /api/stats/all

全局统计总览。

**响应 200**

```json
{
  "success": true,
  "data": {
    "total_users": 10,
    "total_departments": 3,
    "total_plays": 25,
    "avg_score": 76.5,
    "completed_count": 15,
    "completion_rate": 30.0,
    "chapters": [
      { "chapter_id": 1, "title": "第一章·节前·萌芽", "plays": 10, "completed": 8, "avg_score": 80.2 }
    ]
  }
}
```

`completion_rate` = 已完成进度数 ÷（用户数 × 启用章节数）× 100，保留 1 位小数。

---

## 目录结构

```
api/
├── server.ts                 # 服务入口
├── app.ts                    # Express 应用工厂（中间件/路由装配）
├── smoke-test.ts             # 冒烟测试（15 项）
├── tsconfig.json             # API 专用 TS 配置
├── database/
│   └── db.ts                 # SQLite 连接（单例，自动执行 init.sql）
├── middleware/
│   └── errorHandler.ts       # 统一错误处理、HttpError、参数校验
├── models/
│   └── types.ts              # 数据模型类型（对应 init.sql 表结构）
├── routes/
│   ├── users.ts              # 用户管理 API
│   ├── chapters.ts           # 章节管理 API
│   └── stats.ts              # 统计查询 API
└── types/
    └── node-sqlite.d.ts      # node:sqlite 最小类型声明
```
