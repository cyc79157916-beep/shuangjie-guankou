import React from 'react';
import ReactDOM from 'react-dom/client';
import { AppRouter } from './pages/AppRouter';
import { initOrientation } from './presentation/orientation';
// 视觉呈现（S3.5，林绘澄）：设计令牌 + 组件样式。纯 CSS，零 node:* 依赖。
import './presentation/tokens.css';
import './presentation/presentation.css';
import './presentation/scene-styles.css';
import './pages/pages.css';

// 横屏模式：渲染前同步布局类，避免首屏竖排样式闪帧
initOrientation();

// 启动入口：使用新的路由结构
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppRouter />
  </React.StrictMode>,
);
