# 《双节·关口》部署 Runbook

> 模块7 交付物 · 2026-09-11 · 目标形态：单 Node 服务同域托管（前端静态产物 + /api + SQLite）

## 1. 环境要求

| 项 | 要求 |
|---|---|
| Node.js | **≥ 22.5**（后端使用内置 `node:sqlite`，低版本不支持） |
| 操作系统 | Windows / Linux 均可 |
| 网络 | 服务器需可访问 npm（仅部署前安装依赖时）；运行期无外网依赖 |
| 端口 | 默认 3001（`PORT` 环境变量可改） |

## 2. 部署步骤

```bash
# 1. 获取代码包并安装依赖
npm ci

# 2. 构建前端（产物在 dist/，相对路径，任意挂载路径可用）
npm run build

# 3. 启动（Express 同域托管 dist + /api，数据库首启自动初始化）
npm run api:start
```

一键命令：`npm run start:prod`（= 构建 + 启动）。

访问：`http://<服务器>:3001/`（HashRouter 路由，形如 `/#/chapter/1`）。

## 3. 目录与数据

| 路径 | 说明 |
|---|---|
| `dist/` | 前端构建产物（~1.2MB，含压缩后 WebP 场景图） |
| `database/shuangjie.db` | SQLite 数据库（用户/进度/成就；`DB_PATH` 环境变量可改） |
| `database/init.sql` | 建表脚本（首启幂等执行） |

## 4. 进程守护（建议）

- **pm2**：`pm2 start "npm run api:start" --name shuangjie && pm2 save`
- **Windows 开机自启**：任务计划程序 → 启动时运行 `npm run api:start`（工作目录设为项目根）
- **Linux systemd**：编写 unit 文件，`ExecStart=/usr/bin/npm run api:start`

## 5. 备份与恢复

- **备份**：直接复制 `database/shuangjie.db`（建议每日；服务运行中复制前最好先 `PRAGMA wal_checkpoint` 或停服瞬间复制，含 -wal/-shm 文件一起）。
- **恢复**：停服 → 替换 db 文件 → 启动。

## 6. 回滚预案

- 前端：保留上一份 `dist/` 快照（如 `dist-20260911/`），回滚 = 换回目录名并重启。
- 代码：按 git 提交回退后重新 `npm run build`。
- 数据库结构变更：本期无变更；如涉及，先备份 db 再升级。

## 7. 冒烟验证（部署后必做）

```bash
curl http://localhost:3001/api/health        # {"success":true,...}
curl -I http://localhost:3001/               # 200 text/html
```

浏览器人工验证（详见 `docs/release/release-checklist.md` S1-S8）：
登录 → 第 1 章游玩 → 断点续玩 → 阶段小结 → 成就页 → 统计页（部门排名有数据）。

## 8. MySQL 模式（可选，默认 SQLite）

后端为双驱动架构（`api/database/db.ts` DbAdapter），默认 SQLite 零依赖；需要集中式数据库时切换 MySQL：

```bash
# 1. 准备 MySQL 8.0+，创建数据库（本脚本使用 root 无密码默认，可用环境变量覆盖）
MYSQL_USER=root MYSQL_PASSWORD=<密码> node scripts/setup-mysql.mjs

# 2. 以 MySQL 模式启动
DB_DRIVER=mysql MYSQL_HOST=127.0.0.1 MYSQL_PORT=3306 \
MYSQL_USER=root MYSQL_PASSWORD=<密码> MYSQL_DATABASE=shuangjie \
npm run api:start
```

| 环境变量 | 默认 | 说明 |
|:--|:--|:--|
| `DB_DRIVER` | `sqlite` | `mysql` 时启用 MySQL |
| `MYSQL_HOST` / `MYSQL_PORT` | 127.0.0.1 / 3306 | 连接地址 |
| `MYSQL_USER` / `MYSQL_PASSWORD` | root / 空 | 账号 |
| `MYSQL_DATABASE` | shuangjie | 库名（测试用 shuangjie_test） |

- 测试口径：SQLite 与 MySQL 双驱动均通过 API 冒烟 22/22 + e2e 16/16（见《系统测试报告-mysql.md》）。
- MySQL 备份改用 `mysqldump shuangjie > backup.sql`；恢复 `mysql shuangjie < backup.sql`。

## 9. 备注

- **HTTPS / 域名 / 备案**：由平台侧或单位信息化部门负责，本包不包含。
- **KIMI 平台托管**：若走 KIMI 会员服务平台托管，按其平台规范上传 dist 并配置后端服务；本包默认自托管拓扑。
- **二维码**：`DEPLOY_URL=<正式地址> node scripts/gen-qrcode.mjs` 重新生成。
