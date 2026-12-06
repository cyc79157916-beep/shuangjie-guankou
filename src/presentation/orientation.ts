// 用户可在原生横屏和竖屏之间切换；WebView 锁定方向时用 CSS 旋转整个应用。
import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'shuangjie_orientation';
const CHANGE_EVENT = 'shuangjie-orientation-change';
export type OrientationMode = 'portrait' | 'landscape';
let memoryMode: OrientationMode | null = null;
let initialized = false;

export function getOrientationMode(): OrientationMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'portrait' || stored === 'landscape') return stored;
  } catch { /* 禁用存储时仍可在本次会话切换方向。 */ }
  return memoryMode ?? (typeof window !== 'undefined' &&
    window.matchMedia('(orientation: landscape)').matches ? 'landscape' : 'portrait');
}

function syncClasses(): void {
  const portrait = window.matchMedia('(orientation: portrait)').matches;
  const landscape = getOrientationMode() === 'landscape';
  const rotated = landscape === portrait;
  const height = rotated ? window.innerWidth : window.innerHeight;
  const root = document.documentElement;
  root.classList.toggle('force-landscape', rotated && landscape);
  root.classList.toggle('force-portrait', rotated && !landscape);
  root.classList.toggle('landscape-active', landscape);
  root.classList.toggle('landscape-wide', landscape);
  root.classList.toggle('landscape-compact', landscape && height <= 500);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function setOrientationMode(mode: OrientationMode): void {
  memoryMode = mode;
  try { localStorage.setItem(STORAGE_KEY, mode); } catch { /* 保留内存偏好。 */ }
  syncClasses();
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}

export function useOrientationMode(): OrientationMode {
  return useSyncExternalStore(subscribe, getOrientationMode, () => 'portrait');
}

/** 启动前同步布局；尺寸变化也覆盖浏览器地址栏收起、全屏和系统旋转。 */
export function initOrientation(): void {
  syncClasses();
  if (initialized) return;
  initialized = true;
  window.addEventListener('resize', syncClasses);
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      memoryMode = null;
      syncClasses();
    }
  });
}
