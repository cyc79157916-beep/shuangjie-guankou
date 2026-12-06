import { voiceManager } from './voiceManager';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { audioManager } from './audioManager';
import { useAudioSettings } from './useAudioSettings';
import './audio.css';
export function AudioButton({ className = 'game-control' }: { className?: string }) {
  const { settings, setEnabled, setMusicVolume, setSfxVolume } = useAudioSettings();
  const voice = useSyncExternalStore(voiceManager.subscribe, voiceManager.getState, voiceManager.getState);
  const environmentVolume = useSyncExternalStore(audioManager.subscribe, audioManager.getEnvironmentVolume, audioManager.getEnvironmentVolume);
  const [open, setOpen] = useState(false);
  const [previewStatus, setPreviewStatus] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLInputElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return <div className="audio-control" data-audio-settings ref={root}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    onKeyDown={e => {
      if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    }}>
    <button type="button" ref={trigger} className={className} aria-label={settings.enabled ? '声音设置' : '已静音，打开声音设置'}
      data-tooltip={settings.enabled ? '声音设置' : '已静音'} aria-expanded={open} aria-controls={id}
      onClick={() => setOpen(value => !value)}>
      {settings.enabled ? <Volume2 size={19} aria-hidden="true" /> : <VolumeX size={19} aria-hidden="true" />}
    </button>
    {open && <div id={id} className="audio-control__panel" role="group" aria-label="声音设置">
      <label><input ref={first} type="checkbox" checked={settings.enabled} onChange={e => setEnabled(e.target.checked)} /> 开启声音</label>
      <label>音乐 <output>{Math.round(settings.musicVolume * 100)}%</output>
        <input type="range" min="0" max="1" step="0.01" value={settings.musicVolume} onChange={e => setMusicVolume(Number(e.target.value))} /></label>
      <label>配音 <output>{Math.round(voice.volume * 100)}%</output>
        <input type="range" min="0" max="1" step="0.01" value={voice.volume} onChange={e => voiceManager.setVolume(Number(e.target.value))} /></label>
      <label>环境 <output>{Math.round(environmentVolume * 100)}%</output>
        <input type="range" min="0" max="1" step="0.01" value={environmentVolume} onChange={e => audioManager.setEnvironmentVolume(Number(e.target.value))} /></label>
      <label>音效 <output>{Math.round(settings.sfxVolume * 100)}%</output>
        <input type="range" min="0" max="1" step="0.01" value={settings.sfxVolume} onChange={e => setSfxVolume(Number(e.target.value))} /></label>
      <button type="button" onClick={async () => {
        setPreviewStatus(await audioManager.previewSfx('message') ? '已播放试听音效' :
          settings.sfxVolume === 0 ? '音效音量为零，请先调高音量。' : '声音暂未启动，请再次点击试听或检查浏览器声音设置。');
      }} disabled={!settings.enabled}>试听音效</button>
      {previewStatus && <p role="status">{previewStatus}</p>}
      <button type="button" onClick={() => { setOpen(false); trigger.current?.focus(); }}>收起</button>
    </div>}
  </div>;
}
