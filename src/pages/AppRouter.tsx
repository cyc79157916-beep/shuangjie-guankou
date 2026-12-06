import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AudioLifecycle } from '../audio/AudioLifecycle';
import { VoicePreviewPage } from './VoicePreviewPage';
import { HomePage } from './HomePage';
import { ChapterPage } from './ChapterPage';
import { ResultPage } from './ResultPage';
import { StatsPage } from './StatsPage';
import { AchievementsPage } from './AchievementsPage';

/**
 * 模块7：HashRouter —— 消除子路径部署对服务端 SPA fallback 的依赖（KIMI 静态托管形态未知），
 * 配合 vite base './'，dist 可在任意路径/纯静态环境直接可用；二维码链接天然兼容。
 */
export function AppRouter() {
  return (
    <Router>
      <AudioLifecycle />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/chapter/:id" element={<ChapterPage />} />
        <Route path="/result/:chapterId" element={<ResultPage />} />
        <Route path="/voice-preview" element={<VoicePreviewPage />} />
        <Route path="/stats" element={<StatsPage />} />
        <Route path="/achievements" element={<AchievementsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}
