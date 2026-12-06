import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../hooks/useUser';
import { useScore } from '../hooks/useScore';
import { statsApi } from '../utils/api';
import type { DepartmentRankItem } from '../utils/api';
import type { UserStats } from '../types/user';

export function StatsPage() {
  const navigate = useNavigate();
  const { user } = useUser();
  const { scores, totalScore, getCompletedChapters } = useScore();

  // 服务端统计（模块4）：个人统计 + 部门排名；API 不可用时整体隐藏，本地统计照常显示
  const [serverStats, setServerStats] = useState<UserStats | null>(null);
  const [ranking, setRanking] = useState<DepartmentRankItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchStats = async () => {
      try {
        const [userStats, departmentRanking] = await Promise.all([
          user?.id ? statsApi.getUserStats(user.id) : Promise.resolve(null),
          statsApi.getDepartmentRanking(),
        ]);
        if (cancelled) return;
        setServerStats(userStats);
        setRanking(departmentRanking);
      } catch (err) {
        if (!cancelled) {
          console.warn('[StatsPage] 服务端统计拉取失败（已隐藏该区块）:', err);
        }
      }
    };
    void fetchStats();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // 最近终局结局（记分口径：仅第五章结算时产生 endingId）
  const latestEnding = [...scores].reverse().find((s) => s.endingId);

  const getEndingLabel = (endingId?: string) => {
    const labels: Record<string, string> = {
      E1: 'E1 平安',
      E2: 'E2 警示',
      E3: 'E3 警告',
      E4: 'E4 处分',
      E5: 'E5 开除',
      E6: 'E6 醉驾追责',
    };
    return labels[endingId || ''] || '-';
  };

  return (
    <div className="stats-page">
      <header className="stats-header anim-fade-up">
        <h1>我的学习统计</h1>
        {user && <p>{user.department} · {user.name}</p>}
      </header>

      <section className="stats-overview">
        <div className="stat-card anim-fade-up" style={{ '--anim-delay': '60ms' } as React.CSSProperties}>
          <h3>总得分</h3>
          <div className="stat-value">{totalScore}</div>
        </div>

        <div className="stat-card anim-fade-up" style={{ '--anim-delay': '120ms' } as React.CSSProperties}>
          <h3>完成章节</h3>
          <div className="stat-value">{getCompletedChapters()} / 5</div>
        </div>

        <div className="stat-card anim-fade-up" style={{ '--anim-delay': '180ms' } as React.CSSProperties}>
          <h3>最近结局</h3>
          <div className="stat-value stat-value--ending">
            {latestEnding ? getEndingLabel(latestEnding.endingId) : '未定'}
          </div>
        </div>
      </section>

      <section className="stats-details anim-fade-up" style={{ '--anim-delay': '240ms' } as React.CSSProperties}>
        <h2>章节得分记录</h2>
        {scores.length === 0 ? (
          // 空状态：引导用户开始体验，而不是展示空表格
          <p className="stats-empty">暂无得分记录，去首页开始第一章体验吧。</p>
        ) : (
          // 横向滚动容器：窄屏移动端保持表格可读（见 pages.css .stats-table-wrap）
          <div className="stats-table-wrap">
            <table className="stats-table">
              <thead>
                <tr>
                  <th>章节</th>
                  <th>得分</th>
                  <th>结局</th>
                  <th>完成时间</th>
                </tr>
              </thead>
              <tbody>
                {scores.map((score, index) => (
                  <tr key={index}>
                    <td>第{score.chapterId}章</td>
                    {/* 记分口径：仅第五章终局记分，前四章记完成不计分 */}
                    <td>{score.chapterId === 5 ? score.score : '—'}</td>
                    <td>{getEndingLabel(score.endingId)}</td>
                    <td>{score.completedAt ? new Date(score.completedAt).toLocaleString() : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 服务端个人统计（模块4）：与本地口径不同——基于后端累计数据 */}
      {serverStats && (
        <section className="stats-details anim-fade-up" style={{ '--anim-delay': '220ms' } as React.CSSProperties}>
          <h2>服务端累计统计</h2>
          <div className="stats-table-wrap">
            <table className="stats-table">
              <tbody>
                <tr>
                  <td>总游玩次数</td>
                  <td>{serverStats.total_plays}</td>
                </tr>
                <tr>
                  <td>服务端总分</td>
                  <td>{serverStats.total_score}</td>
                </tr>
                <tr>
                  <td>平均分</td>
                  <td>{serverStats.avg_score}</td>
                </tr>
                <tr>
                  <td>服务端完成章节数</td>
                  <td>{serverStats.completed_chapters}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 部门排名（模块4）：API 不可用时隐藏 */}
      {ranking && ranking.length > 0 && (
        <section className="stats-details anim-fade-up" style={{ '--anim-delay': '260ms' } as React.CSSProperties}>
          <h2>部门排名</h2>
          <div className="stats-table-wrap">
            <table className="stats-table">
              <thead>
                <tr>
                  <th>排名</th>
                  <th>部门</th>
                  <th>人数</th>
                  <th>总分</th>
                  <th>平均分</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((item) => (
                  <tr
                    key={item.department}
                    className={user && item.department === user.department ? 'stats-row--self' : ''}
                  >
                    <td>{item.rank}</td>
                    <td>{item.department}</td>
                    <td>{item.user_count}</td>
                    <td>{item.total_score}</td>
                    <td>{item.avg_score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <footer className="stats-footer">
        <button onClick={() => navigate('/')} className="btn-secondary">
          返回首页
        </button>
      </footer>
    </div>
  );
}
