/**
 * AchievementsPage.tsx —— 成就展示页（模块5）
 *
 * 展示 23 个成就（结局/行为/探索/特殊四类分组）：
 *   - 已解锁：彩色图标 + 解锁时间（辅助模式解锁标「辅助完成」）；
 *   - 未解锁：灰色占位；
 *   - 头部：完成度（n/23 + 百分比进度条）；底部：部门人均完成度排名。
 *
 * 数据口径：localStorage 为真相源（模块4 原则）；服务端记录合并展示
 * （「全员教育」由服务端代发，本地可能无记录），服务端不可达时降级为纯本地。
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ACHIEVEMENTS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  type AchievementCategory,
  type AchievementDef,
  type AchievementId,
} from '../core/achievements';
import { getAchievementBoard } from '../utils/achievementStore';
import { achievementApi, type UserAchievementsData } from '../utils/api';
import { useUser } from '../hooks/useUser';

/** 合并后的展示用解锁记录（localStorage 真相源 + 服务端代发补充） */
interface DisplayUnlock {
  unlockedAt: string | null;
  assistMode: boolean;
  /** 仅服务端有记录（如「全员教育」部门代发） */
  serverOnly: boolean;
}

export function AchievementsPage() {
  const navigate = useNavigate();
  const { user } = useUser();

  // 本地真相源（首渲染即得，不阻塞页面）
  const localBoard = useMemo(() => getAchievementBoard(), []);
  const [serverData, setServerData] = useState<UserAchievementsData | null>(null);

  // 服务端成就合并（失败静默降级为纯本地，与统计页同策略）
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    achievementApi
      .getUserAchievements(user.id)
      .then((data) => {
        if (!cancelled) setServerData(data);
      })
      .catch((err) => {
        console.warn('[AchievementsPage] 服务端成就获取失败（降级为本地记录）:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // 合并本地 + 服务端解锁记录
  const merged = useMemo(() => {
    const map = new Map<AchievementId, DisplayUnlock>();
    for (const [id, record] of Object.entries(localBoard.unlocked)) {
      map.set(id as AchievementId, {
        unlockedAt: record?.unlockedAt ?? null,
        assistMode: record?.assistMode ?? false,
        serverOnly: false,
      });
    }
    for (const a of serverData?.achievements ?? []) {
      const id = a.achievement_id as AchievementId;
      if (map.has(id)) continue; // 本地优先
      if (!ACHIEVEMENTS.some((def) => def.id === id)) continue; // 防御未知 id
      map.set(id, {
        unlockedAt: a.unlocked_at,
        assistMode: a.assist_mode === 1,
        serverOnly: true,
      });
    }
    return map;
  }, [localBoard, serverData]);

  const unlockedCount = merged.size;
  const total = ACHIEVEMENTS.length;
  const percent = Math.round((unlockedCount / total) * 100);

  const byCategory = useMemo(() => {
    const groups = new Map<AchievementCategory, AchievementDef[]>();
    for (const c of CATEGORY_ORDER) {
      groups.set(c, ACHIEVEMENTS.filter((a) => a.category === c));
    }
    return groups;
  }, []);

  return (
    <div className="achievements-page">
      <header className="home-header anim-fade-up">
        <h1>我的成就</h1>
        <p className="subtitle">
          {unlockedCount} / {total} · 完成度 {percent}%
        </p>
        <div
          className="achievement-progress"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`成就完成度 ${percent}%`}
        >
          <div className="achievement-progress__bar" style={{ width: `${percent}%` }} />
        </div>
        {serverData?.departmentRank != null && (
          <p className="achievement-dept-rank">部门成就完成度排名：第 {serverData.departmentRank} 名</p>
        )}
      </header>

      {CATEGORY_ORDER.map((category, gi) => (
        <section
          key={category}
          className="achievement-group anim-fade-up"
          style={{ '--anim-delay': `${60 + gi * 60}ms` } as React.CSSProperties}
        >
          <h2>
            {CATEGORY_LABELS[category]}
            <span className="achievement-group__count">
              {(byCategory.get(category) ?? []).filter((a) => merged.has(a.id)).length} /{' '}
              {(byCategory.get(category) ?? []).length}
            </span>
          </h2>
          <ul className="achievement-list">
            {(byCategory.get(category) ?? []).map((a) => {
              const unlock = merged.get(a.id);
              return (
                <li
                  key={a.id}
                  className={`achievement-item ${unlock ? 'is-unlocked' : 'is-locked'}`}
                >
                  <span className="achievement-item__icon" aria-hidden="true">
                    {unlock ? a.icon : '🔒'}
                  </span>
                  <div className="achievement-item__body">
                    <div className="achievement-item__name">
                      {a.name}
                      <span className="achievement-item__stars" aria-label={`难度 ${a.difficulty} 星`}>
                        {'⭐'.repeat(a.difficulty)}
                      </span>
                    </div>
                    <p className="achievement-item__text">{a.text}</p>
                    {unlock && (
                      <p className="achievement-item__meta">
                        {unlock.unlockedAt
                          ? `解锁于 ${new Date(unlock.unlockedAt).toLocaleDateString('zh-CN')}`
                          : '已解锁'}
                        {unlock.assistMode && <em className="achievement-item__assist">辅助完成</em>}
                      </p>
                    )}
                  </div>
                  <span className="achievement-item__status">
                    {unlock ? '✅' : '⬜'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <footer className="home-footer">
        <button onClick={() => navigate('/')} className="btn-secondary">
          返回首页
        </button>
        <button onClick={() => navigate('/stats')} className="btn-secondary">
          查看统计
        </button>
      </footer>
    </div>
  );
}
