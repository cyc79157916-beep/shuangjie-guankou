import { AudioButton } from '../audio/AudioButton';
import { useEffect, useState } from 'react';
import { House, Maximize, Minimize, RectangleHorizontal, RectangleVertical } from 'lucide-react';
import { setOrientationMode, useOrientationMode } from './orientation';
import { getFullscreenElement, supportsFullscreen, toggleFullscreen } from './fullscreen';

export function FullscreenButton({ className = 'game-control' }: { className?: string }) {
  const [active, setActive] = useState(() => !!getFullscreenElement());
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sync = () => {
      setActive(!!getFullscreenElement());
      setMessage('');
    };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  const toggle = async () => {
    if (busy) return;
    if (!active && !supportsFullscreen()) {
      setMessage('当前浏览器不支持网页全屏，请尝试浏览器菜单中的全屏功能，或在系统浏览器中打开。');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      // 在点击的同一调用栈内请求全屏，保留浏览器要求的用户操作授权。
      await toggleFullscreen();
      setActive(!!getFullscreenElement());
    } catch {
      setMessage('全屏切换未成功，请重试或使用浏览器菜单中的全屏功能。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="fullscreen-control">
      <button type="button" className={className} onClick={() => void toggle()}
        aria-label={active ? '退出全屏' : '全屏显示'}
        data-tooltip={active ? '退出全屏' : '全屏显示'}
        aria-pressed={active} disabled={busy}>
        {active ? <Minimize size={19} aria-hidden="true" /> : <Maximize size={19} aria-hidden="true" />}
      </button>
      {message && <span className="fullscreen-control__message" role="status">{message}</span>}
    </span>
  );
}

export function OrientationButton({ className = 'game-control' }: { className?: string }) {
  const orientation = useOrientationMode();
  const label = orientation === 'landscape' ? '切换竖屏' : '切换横屏';
  return <button type="button" className={className} aria-label={label} data-tooltip={label}
    aria-pressed={orientation === 'landscape'}
    onClick={() => setOrientationMode(orientation === 'landscape' ? 'portrait' : 'landscape')}>
    {orientation === 'landscape' ? <RectangleVertical size={19} aria-hidden="true" /> : <RectangleHorizontal size={19} aria-hidden="true" />}
  </button>;
}

export function GameControls({ onHome }: { onHome: () => void }) {
  return (
    <div className="game-controls-anchor">
      <nav className="game-controls" aria-label="游玩控制">
        <button type="button" className="game-control" onClick={onHome}
          aria-label="回到主界面" data-tooltip="回到主界面"><House size={19} aria-hidden="true" /></button>
        <div className="game-controls__right">
          <AudioButton />
          <OrientationButton />
          <FullscreenButton />
        </div>
      </nav>
    </div>
  );
}
