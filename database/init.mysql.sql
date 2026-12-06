-- 《双节·关口》数据库初始化脚本（MySQL 方言）
-- 数据库：MySQL 8.0+（与 init.sql 同构；方言差异：AUTO_INCREMENT / 时间列 VARCHAR(40) /
--         INSERT IGNORE / 索引内联建表 / CREATE OR REPLACE VIEW）
-- 日期：2026-09-11
-- 说明：completed_at / unlocked_at 仅存 ISO 8601 展示字符串（前端 toISOString 写入），
--       不参与时间运算，故用 VARCHAR(40) 以兼容 ISO 格式。

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  department VARCHAR(100) NOT NULL,
  name VARCHAR(50) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_users_dept_name (department, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 章节表
CREATE TABLE IF NOT EXISTS chapters (
  id INT PRIMARY KEY,
  title VARCHAR(100) NOT NULL,
  description TEXT,
  sort_order INT,
  is_active TINYINT(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 用户章节进度表
CREATE TABLE IF NOT EXISTS user_progress (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  chapter_id INT NOT NULL,
  status VARCHAR(20) DEFAULT 'locked',
  score INT DEFAULT 0,
  ending_id VARCHAR(10),
  choices TEXT,
  play_duration INT,
  completed_at VARCHAR(40),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_progress_user_chapter (user_id, chapter_id),
  KEY idx_user_progress_user_id (user_id),
  KEY idx_user_progress_chapter_id (chapter_id),
  KEY idx_user_progress_status (status),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (chapter_id) REFERENCES chapters(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 插入章节数据
INSERT IGNORE INTO chapters (id, title, description, sort_order) VALUES
(1, '第一章·节前·萌芽', '风险起点。所有选项『能说服自己』。', 1),
(2, '第二章·中秋·收礼与围猎', '节日温暖中的人情试探。', 2),
(3, '第三章·空档·暗涌', '暗流涌动，温暖中渗入一丝凉意。', 3),
(4, '第四章·国庆·深陷', '沸腾、失控、底线突破。', 4),
(5, '第五章·节后·代价与终局', '代价显现、沉重、终局。', 5);

-- 成就表（模块5：成就系统）
-- 前端 localStorage 为真相源，本表为同步/统计层；UNIQUE(user_id, achievement_id) 保证幂等
CREATE TABLE IF NOT EXISTS achievements (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  achievement_id VARCHAR(40) NOT NULL,
  assist_mode TINYINT(1) DEFAULT 0,
  unlocked_at VARCHAR(40),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_achievements_user_achievement (user_id, achievement_id),
  KEY idx_achievements_user_id (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 统计视图
CREATE OR REPLACE VIEW user_stats AS
SELECT
  u.department,
  u.name,
  COUNT(p.id) AS total_plays,
  COALESCE(SUM(p.score), 0) AS total_score,
  COALESCE(AVG(p.score), 0) AS avg_score,
  COUNT(CASE WHEN p.status = 'completed' THEN 1 END) AS completed_chapters
FROM users u
LEFT JOIN user_progress p ON u.id = p.user_id
GROUP BY u.id;
