# 系统测试报告（MySQL 双驱动）

> **日期**：2026-09-11　**范围**：MySQL 本地配置 + 双驱动（SQLite/MySQL）完整系统测试
> **结论速览**：**PASS** —— MySQL 8.0.29 本地配置完成；SQLite 与 MySQL 双驱动全部质量门通过，行为完全一致。
> 生产部署默认仍为 SQLite（零依赖免运维）；MySQL 为可切换选项（4 个环境变量）。

## 1. MySQL 本地配置

- 本机 MySQL80 服务（8.0.29，127.0.0.1:3306，root 无密码）。
- `scripts/setup-mysql.mjs` 一键建库：`shuangjie`（正式）+ `shuangjie_test`（测试），utf8mb4 + InnoDB，各 4 表 + 1 视图 + 5 条章节种子数据。
- 启动 MySQL 模式：`DB_DRIVER=mysql npm run api:start`；测试：`npm run api:smoke:mysql`、`E2E_DB=mysql npm run test:e2e`。

## 2. 改造工程量（双驱动支持）

| 改造项 | 文件 | 说明 |
|:--|:--|:--|
| 适配器层 | `api/database/db.ts`（重写） | `DbAdapter` 异步接口（query/run/close）；SqliteAdapter 包 node:sqlite；MysqlAdapter 用 mysql2/promise 连接池 |
| 方言收口 | db.ts + `database/init.mysql.sql`（新增） | `INSERT OR IGNORE`→`INSERT IGNORE`；`lastInsertRowid`→`insertId`；`AUTOINCREMENT`→`AUTO_INCREMENT`；时间列 VARCHAR(40)（ISO 字符串仅展示）；索引内联建表；`decimalNumbers:true` 对齐聚合返回类型 |
| 路由异步化 | users/chapters/stats/achievements 4 文件 | 全部 handler 改 async；`asyncHandler` 包装器（Express 4 不捕获 async 异常） |
| 入口 | `api/server.ts` | 数据库初始化改 await，失败进程退出 |
| 冒烟双驱动 | `api/smoke-test.ts` | `--mysql` 参数切换，MySQL 测试库 DROP+CREATE 重建 |
| e2e 双驱动 | `playwright.config.ts` | `E2E_DB=mysql` 切换 webServer 至 MySQL 测试库 |

前端（src/）与内容（content/）零改动。

## 3. 执行证据

| 闸门 | SQLite | MySQL |
|:--|:--:|:--:|
| 类型检查（tsc 双项目） | ✅ 0 错误 | ✅ 同 |
| vitest 单元+集成 | ✅ 418/418 | ✅ 同（不经 DB） |
| 覆盖率门禁（≥90%） | ✅ 94.32/91.73/100/94.32 | ✅ 同 |
| API 冒烟 | ✅ 22/22 | ✅ **22/22** |
| Playwright e2e（双视口） | ✅ 16/16 | ✅ **16/16** |

## 4. 性能基线（MySQL 模式）

| 场景 | DOMContentLoaded | load | 首章场景图就绪 | 首屏传输量 |
|---|---|---|---|---|
| 桌面 1280×800 | 48ms | 48ms | 39ms | 423KB |
| 移动 375×667 + Fast3G + 微信UA | 2743ms | 2743ms | 2022ms | 423KB |

与 SQLite 模式（59ms / 2766ms）无统计学差异——首屏瓶颈在静态资源传输，数据库驱动不影响。

## 5. 覆盖矩阵

同《模块7-全流程测试报告.md》第 2 节（full-flow 五章通关 / 三周目展示规则 / 辅助模式 / 容错），双驱动各跑一遍全绿。

## 6. 风险与遗留

| # | 事项 | 等级 | 处置 |
|:--:|:--|:--:|:--|
| R1 | 本机 MySQL root 无密码仅限本地测试 | 🟡 | 生产若用 MySQL 必须设强密码（Runbook §8 已注明环境变量） |
| R2 | 两驱动共享同一套 SQL，方言差异已收口但未来新增 SQL 需注意 | 🟢 | 冒烟测试双驱动各跑一遍即可防回归（`api:smoke` + `api:smoke:mysql`） |
| R3 | MySQL 模式未做并发压测 | 🟢 | 党建活动规模（单部门数十人）远低于连接池容量（10）；如需可按 R4 真机走查一并观察 |

## 7. 质量门判定

**PASS**。双驱动可任意切换；上线仍建议默认 SQLite（见 Runbook），MySQL 作为需要集中统计/已有 MySQL 运维条件时的选项。
