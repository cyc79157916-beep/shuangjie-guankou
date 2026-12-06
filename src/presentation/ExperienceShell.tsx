import { useEffect, useRef, type ReactNode } from 'react';
import { AudioButton } from '../audio/AudioButton';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { FullscreenButton, OrientationButton } from './GameControls';
import type { EndingId } from '../core/types';
import './experience.css';

export const sceneAsset = (file: string) => `${import.meta.env.BASE_URL}assets/scenes/${file}-image2.webp`;

export const ENDING_SCENES: Record<EndingId, string> = {
  E1: 'home-warm', E2: 'study-final', E3: 'office-ch1',
  E4: 'living-room-late', E5: 'interrogation', E6: 'car-drunk',
};

export function ExperienceShell({ children, screen }: { children: ReactNode; screen: string }) {
  return <div className="experience-page" data-screen={screen}>
    <header className="experience-masthead">
      <Link className="experience-wordmark" to="/" aria-label="双节关口，返回首页">双节<span>·</span>关口</Link>
      <span className="experience-masthead-label">警示教育互动游戏</span>
      <div className="experience-tools"><AudioButton /><OrientationButton /><FullscreenButton /></div>
    </header>
    <main className="experience-main">{children}</main>
  </div>;
}

export function ExperienceHero({ image, children, className = '' }: {
  image: string; children: ReactNode; className?: string;
}) {
  return <section className={`experience-hero ${className}`}>
    <img className="experience-hero-image" src={image} alt="" />
    <div className="experience-hero-copy">{children}</div>
  </section>;
}

export function ExperienceDialog({ title, onClose, children }: {
  title: string; onClose: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => { dialog.close(); previous?.focus(); };
  }, []);
  return <dialog ref={ref} className="experience-dialog" aria-labelledby="experience-dialog-title"
    onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="experience-dialog-content">
      <button className="game-control experience-dialog-close" onClick={onClose} aria-label="关闭"><X size={20} /></button>
      <h2 id="experience-dialog-title">{title}</h2>{children}
    </div>
  </dialog>;
}
