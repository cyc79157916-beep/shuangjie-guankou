import { type EnvironmentScene } from '../audio/sceneTracks';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { ExperienceShell } from '../presentation/ExperienceShell';
import { audioManager } from '../audio/audioManager';
import { useAudioSettings } from '../audio/useAudioSettings';
import { voiceManager } from '../audio/voiceManager';
import { dialogueClips, phase3VoiceClips, voiceClips, voiceNames, voiceTitle, voiceUrl } from '../audio/voiceCatalog';
import '../audio/voice.css';
const groups = ['全部', '开场', '章间旁白', '关键独白', '结局', '第三阶段角色', '第1章对白', '第2章对白', '第3章对白', '第4章对白', '第5章对白', '人物内心戏', '环境与配乐'];

export function VoicePreviewPage() {
  const state = useSyncExternalStore(voiceManager.subscribe, voiceManager.getState, voiceManager.getState);
  const { settings, setEnabled } = useAudioSettings();
  const [group, setGroup] = useState('全部');
  useEffect(() => {
    audioManager.playScene('office-ch1');
    return () => { voiceManager.stop(); audioManager.playScene(null); };
  }, []);
  return <ExperienceShell screen="voice-preview">
    <section className="voice-preview">
      <p>完整配音试听</p>
      <h1>不同的声音，陪你走过双节。</h1>
      <p>第二阶段25段配音、6名主要角色样段与第三阶段全部对白均可在此试听。以下内容包含分支与结局剧透。</p>
      <label className="voice-volume">配音音量 {Math.round(state.volume * 100)}%
        <input type="range" min="0" max="1" step="0.05" value={state.volume}
          onChange={e => voiceManager.setVolume(Number(e.target.value))} /></label>
      {!settings.enabled && <button type="button" onClick={() => setEnabled(true)}>开启声音</button>}
      {state.volume === 0 && <p>配音音量为零，请调高后试听。</p>}
      <div role="status">{state.status === 'error' ? '配音未能播放，请重试或检查浏览器声音设置。' :
        state.status === 'loading' ? '正在加载配音…' : state.status === 'playing' ? '正在播放，背景音乐已降低。' : '点击任一样段开始试听。'}</div>
      <div className="voice-filters" role="group" aria-label="配音分类">{groups.map(g =>
        <button type="button" key={g} aria-pressed={group === g} onClick={() => { voiceManager.stop(); audioManager.playEnvironment(null); audioManager.playScene(g === '环境与配乐' ? null : 'office-ch1'); setGroup(g); }}>{g}</button>)}</div>
      {group === '环境与配乐' && <section aria-label="环境与配乐试听">
        <p>环境声经过低音量混音；车厢底噪为原创合成。两段配乐为原创编排。</p>
        {([['office','办公室'],['home','家中'],['family-dinner','家宴'],['club','会所'],['car-night','夜间车内'],['interrogation','纪检谈话室']] as [EnvironmentScene,string][]).map(([id,name]) =>
          <button type="button" key={id} disabled={!settings.enabled} onClick={() => {voiceManager.stop();audioManager.playScene(null);audioManager.playEnvironment(id);void audioManager.unlock();}}>试听{name}</button>)}
        <button type="button" disabled={!settings.enabled} onClick={() => {voiceManager.stop();audioManager.playEnvironment(null);audioManager.playScene('interrogation');void audioManager.unlock();}}>试听谈话配乐</button>
        <button type="button" disabled={!settings.enabled} onClick={() => {voiceManager.stop();audioManager.playEnvironment(null);audioManager.playScene('ending-severe');void audioManager.unlock();}}>试听处分结局配乐</button>
        <button type="button" onClick={() => {audioManager.playScene(null);audioManager.playEnvironment(null);}}>停止背景试听</button>
        <p><a href={import.meta.env.BASE_URL + 'assets/audio/phase3/CREDITS.txt'} target="_blank" rel="noreferrer">录音来源与授权说明</a></p>
      </section>}
      <ol>{[...voiceClips, ...phase3VoiceClips, ...dialogueClips].filter(c => group === '全部' || c.category === group).map(clip => <li key={clip.id} data-voice-id={clip.id}>
        <h2>{voiceTitle(clip.id)}</h2>
        <p className="voice-caption">{clip.role} · {voiceNames[clip.voice] || clip.voice} · {clip.speed}倍语速</p>
        <p>{clip.text}</p>
        <button type="button" disabled={!settings.enabled || state.volume === 0}
          onClick={() => void voiceManager.play(clip.id, voiceUrl(clip.id)!)}>
          {state.clipId === clip.id ? '重新播放' : '试听'}</button>
        {state.clipId === clip.id && <button type="button" onClick={() => voiceManager.stop()}>停止</button>}
      </li>)}</ol>
      <p>旁白以亲和自然为主，风险段落转为克制；独白保留同一人物声音，结局分别配置音色与语气。</p>
      <Link to="/">返回主界面</Link>
    </section>
  </ExperienceShell>;
}
