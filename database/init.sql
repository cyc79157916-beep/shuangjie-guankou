-- 《双节·关口》数据库初始化脚本
-- 数据库：SQLite
-- 日期：2026-08-28

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  department VARCHAR(100) NOT NULL,
  name VARCHAR(50) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(department, name)
);

-- 章节表
CREATE TABLE IF NOT EXISTS chapters (
  id INTEGER PRIMARY KEY,
  title VARCHAR(100) NOT NULL,
  description TEXT,
  sort_order INTEGER,
  is_active BOOLEAN DEFAULT 1
);

-- 用户章节进度表
CREATE TABLE IF NOT EXISTS user_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  chapter_id INTEGER NOT NULL,
  status VARCHAR(20) DEFAULT 'locked',
  score INTEGER DEFAULT 0,
  ending_id VARCHAR(10),
  choices TEXT,
  play_duration INTEGER,
  completed_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, chapter_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (chapter_id) REFERENCES chapters(id)
);

-- 插入章节数据
INSERT OR IGNORE INTO chapters (id, title, description, sort_order) VALUES
(1, '第一章·节前·萌芽', '风险起点。所有选项『能说服自己』。', 1),
(2, '第二章·中秋·收礼与围猎', '节日温暖中的人情试探。', 2),
(3, '第三章·空档·暗涌', '暗流涌动，温暖中渗入一丝凉意。', 3),
(4, '第四章·国庆·深陷', '沸腾、失控、底线突破。', 4),
(5, '第五章·节后·代价与终局', '代价显现、沉重、终局。', 5);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_user_progress_user_id ON user_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_user_progress_chapter_id ON user_progress(chapter_id);
CREATE INDEX IF NOT EXISTS idx_user_progress_status ON user_progress(status);

-- 成就表（模块5：成就系统）
-- 前端 localStorage 为真相源，本表为同步/统计层；UNIQUE(user_id, achievement_id) 保证幂等
CREATE TABLE IF NOT EXISTS achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  achievement_id VARCHAR(40) NOT NULL,
  assist_mode BOOLEAN DEFAULT 0,
  unlocked_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, achievement_id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_achievements_user_id ON achievements(user_id);

-- 统计视图
CREATE VIEW IF NOT EXISTS user_stats AS
SELECT 
  u.department,
  u.name,
  COUNT(p.id) as total_plays,
  COALESCE(SUM(p.score), 0) as total_score,
  COALESCE(AVG(p.score), 0) as avg_score,
  COUNT(CASE WHEN p.status = 'completed' THEN 1 END) as completed_chapters
FROM users u
LEFT JOIN user_progress p ON u.id = p.user_id
GROUP BY u.id;
