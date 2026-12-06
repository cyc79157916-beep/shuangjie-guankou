import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, Check } from 'lucide-react';
import { useUser } from '../hooks/useUser';
import { useScore } from '../hooks/useScore';
import { loadContent } from '../content/loader';
import { PlaythroughSelector } from '../components/PlaythroughSelector';
import { ExperienceDialog, ExperienceHero, ExperienceShell, sceneAsset } from '../presentation/ExperienceShell';
import { loadFinalResult, loadRunState, loadStageSummary } from '../utils/runStateStore';
import { loadPlaythroughState } from '../utils/playthroughStore';
import { isOfflinePackage } from '../utils/cloudConfig';
import { ApiError } from '../utils/api';
import { DEPARTMENTS } from '../config/departments';

import { useAudioSettings } from '../audio/useAudioSettings';
import { audioManager } from '../audio/audioManager';

const DURATIONS = ['5分钟', '8分钟', '5分钟', '8分钟', '8分钟'];

export function HomePage() {
  const navigate = useNavigate();
  const { settings, setEnabled } = useAudioSettings();
  const { user, isLoggedIn, login, logout, ensureServerUser } = useUser();
  const { totalScore, getCompletedChapters, clearScores } = useScore();
  const [department, setDepartment] = useState('');
  const [name, setName] = useState('');
  const [formError, setFormError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [dialog, setDialog] = useState<'playthrough' | null>(null);
  const [chapters] = useState(() => {
    try { return loadContent().chapters.slice().sort((a, b) => a.chapter - b.chapter); }
    catch { return []; }
  });
  useEffect(() => { if (isLoggedIn) void ensureServerUser(); }, []); // Existing local users can resume while the server reconnects.

  const completed = getCompletedChapters();
  const saved = loadRunState();
  const final = loadFinalResult();
  const nextChapter = saved ? Math.max(1, Math.min(5, saved.currentChapter)) : Math.min(completed + 1, 5);
  const pt = loadPlaythroughState();
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    if (!department.trim() || !name.trim()) {
      setFormError(!department.trim() ? '请填写部门名称' : '请填写姓名');
      document.getElementById(!department.trim() ? 'department' : 'name')?.focus();
      return;
    }
    setFormError('');
    if (department.trim().length > 50 || name.trim().length > 30) {
      setFormError('部门名称不能超过50字，姓名不能超过30字');
      return;
    }
    audioManager.unlock();
    setIsLoggingIn(true);
    try { await login(department.trim(), name.trim()); }
    catch (err) { setFormError(err instanceof ApiError && err.status === 400 ? err.message : '无法连接服务，请稍后重试'); }
    finally { setIsLoggingIn(false); }
  };
  const switchUser = () => {
    logout(); clearScores(); setDepartment(''); setName(''); setFormError(''); setDialog(null);
  };
  const continueGame = () => navigate(!saved && final ? '/result/5' : `/chapter/${nextChapter}`);

  return <ExperienceShell screen={isLoggedIn ? 'home' : 'welcome'}>
    <ExperienceHero image={sceneAsset('office-ch1')} className={isLoggedIn ? 'experience-home-hero' : ''}>
      <p className="experience-eyebrow">{isLoggedIn ? `第${['一', '二', '三'][pt.current - 1]}周目 / 故事待续` : '中秋 · 国庆 / 2026'}</p>
      <h1>{isLoggedIn ? '节前，日常如常。' : '双节·关口'}</h1>
      <p className="experience-lead">{isLoggedIn ? <>那些看似平常的往来，<br />正把故事推向不同的结局。</> : <>节日将至，<br />每一次选择都是关口。</>}</p>
      {isLoggedIn ? <button className="experience-primary experience-continue" onClick={continueGame}>
        {!saved && final ? '查看本次结局' : saved || completed ? '继续体验' : '开启第一章'}<ArrowRight size={18} />
      </button> : <div className="experience-meta"><span>五章故事</span><span>多重结局</span><span>你的选择，决定走向</span></div>}
    </ExperienceHero>
    {!isLoggedIn ? <section className="experience-welcome-body">
      <div className="experience-section-intro"><h2><span>序章</span>故事，从你开始</h2>
        <p>走进李明远的双节。<br />在人情与原则之间，作出你的选择。</p></div>
      <form onSubmit={handleLogin} className="login-form experience-registration" noValidate aria-busy={isLoggingIn}>
        <label htmlFor="department">部门名称{DEPARTMENTS.length ? <select id="department" value={department}
          onChange={e => setDepartment(e.target.value)} aria-invalid={!!formError && !department}
          aria-describedby={formError ? 'login-error' : undefined}>
          <option value="">请选择部门</option>{DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
        </select> : <input id="department" value={department} maxLength={50}
          onChange={e => setDepartment(e.target.value)} autoComplete="organization" placeholder="请输入部门名称"
          aria-invalid={!!formError && !department.trim()} aria-describedby={formError ? 'login-error' : undefined} />}</label>
        <label htmlFor="name">姓名<input id="name" value={name} maxLength={30}
          onChange={e => setName(e.target.value)} autoComplete="name" placeholder="请输入姓名"
          aria-invalid={!!formError && !name.trim()} aria-describedby={formError ? 'login-error' : undefined} /></label>
        <label className="audio-start-option"><input type="checkbox" checked={settings.enabled}
          onChange={e => setEnabled(e.target.checked)} /> 开启声音（可随时静音）</label>
        <button type="submit" className="experience-primary" disabled={isLoggingIn}>{isLoggingIn ? '正在登录…' : '开始体验'}</button>
        {formError && <p id="login-error" className="form-error" role="alert">{formError}</p>}
        <p className="experience-form-note">{isOfflinePackage() ? '离线体验：信息与进度保存在当前设备。' : '请填写真实信息，用于记录学习进度与成绩。'}</p>
      </form>
    </section> : <section className="experience-home-body chapter-list">
      <div className="experience-section-heading"><h2>你的双节历程</h2>
        <div className="experience-profile"><span title={`${user?.department} · ${user?.name}`}>{user?.department} · {user?.name}</span>
          <button className="experience-quiet" onClick={switchUser}>切换用户</button></div></div>
      <ol className="experience-journey">
        {chapters.map((chapter, index) => {
          const isCompleted = completed >= chapter.chapter;
          const locked = chapter.chapter > completed + 1 && chapter.chapter > (saved?.currentChapter ?? 1);
          return <li key={chapter.chapter} className={chapter.chapter === nextChapter && !final ? 'is-current' : ''}>
            <button className={`chapter-card ${isCompleted ? 'completed' : ''} ${locked ? 'locked' : ''}`}
              disabled={locked} aria-disabled={locked}
              aria-label={`${chapter.title}，${locked ? '未解锁' : isCompleted ? '已完成' : '开始体验'}`}
              onClick={() => navigate(`/chapter/${chapter.chapter}${isCompleted ? '?replay=1' : ''}`)}>
              <span className="experience-chapter-number">{String(index + 1).padStart(2, '0')}</span>
              <h3>{chapter.title}</h3><span className="experience-chapter-state">
                {locked ? <LockKeyhole size={14} /> : isCompleted ? <Check size={15} /> : null}
                {locked ? '未解锁' : isCompleted ? '已完成' : DURATIONS[index]}
              </span>
            </button>
            {loadStageSummary(chapter.chapter) && <button className="experience-summary-link" aria-label={`查看第${chapter.chapter}章小结`}
              onClick={() => navigate(`/result/${chapter.chapter}`)}>小结</button>}
          </li>;
        })}
      </ol>
      {!chapters.length && <p role="alert">章节暂时无法加载，请刷新后重试。</p>}
      <footer className="experience-aux">
        <span>已完成 {completed} / 5 章 · 得分 {totalScore}</span>
        <div><button className="experience-quiet" onClick={() => setDialog('playthrough')}>周目与辅助</button>
          <button className="experience-quiet" onClick={() => navigate('/achievements')}>我的成就</button>
          {!isOfflinePackage() && <button className="experience-quiet" onClick={() => navigate('/stats')}>查看统计</button>}</div>
      </footer>
    </section>}
    {dialog === 'playthrough' && <ExperienceDialog title="周目与辅助" onClose={() => setDialog(null)}><PlaythroughSelector /></ExperienceDialog>}
  </ExperienceShell>;
}
