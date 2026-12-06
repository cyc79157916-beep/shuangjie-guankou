import { useEffect, useRef } from 'react';
import type { EndingSummary } from './types';
import { loadContent } from '../content/loader';

export function IntegrityChart({ summary }: { summary: EndingSummary }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const track = summary.integrityTrack ?? [];
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || track.length < 2) return;
    const draw = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = window.devicePixelRatio || 1;
      canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.scale(scale, scale);
      const x = (i: number) => 35 + i * (w - 55) / (track.length - 1);
      const y = (v: number) => h - 28 - v * (h - 48) / 100;
      ctx.font = '12px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'right';
      for (const v of [0, 50, 100]) {
        ctx.strokeStyle = '#e0e5dd'; ctx.beginPath(); ctx.moveTo(35, y(v)); ctx.lineTo(w - 20, y(v)); ctx.stroke();
        ctx.fillStyle = '#626b65'; ctx.fillText(String(v), 27, y(v) + 4);
      }
      ctx.strokeStyle = '#557267'; ctx.lineWidth = 2;
      ctx.beginPath(); track.forEach((p, i) => i ? ctx.lineTo(x(i), y(p.integrity)) : ctx.moveTo(x(i), y(p.integrity))); ctx.stroke();
      track.forEach((p, i) => {
        if (i !== 0 && i !== track.length - 1 && !p.flagged) return;
        ctx.fillStyle = p.flagged ? '#982f2d' : '#557267'; ctx.beginPath(); ctx.arc(x(i), y(p.integrity), 3, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#626b65'; ctx.textAlign = 'left'; ctx.fillText('起点', 35, h - 7);
      ctx.textAlign = 'right'; ctx.fillText('终局', w - 20, h - 7);
    };
    const observer = new ResizeObserver(draw); observer.observe(canvas); draw();
    return () => observer.disconnect();
  }, [track]);
  if (track.length < 2) return <p className="experience-empty">这份历史记录没有保存廉洁值轨迹。</p>;
  const chapters = loadContent().chapters;
  const label = (cpId: string) => chapters.flatMap(c => c.choicePoints).find(c => c.id === cpId.replace(/#nested$/, ''))?.title ?? '补充选择';
  return <div className="ending-view__risk">
    <p className="experience-caption">起始 {track[0].integrity} → 当前 {track[track.length - 1].integrity} · 红点为触发违纪标志的选择</p>
    <div className="experience-chart"><canvas ref={ref} role="img"
      aria-label={`廉洁值风险曲线：起点 ${track[0].integrity}，终点 ${track[track.length - 1].integrity}，共 ${track.length - 1} 次记录`} /></div>
    <details className="experience-details"><summary>每步廉洁值变化明细</summary>
      <table className="experience-data-table"><thead><tr><th>选择</th><th>廉洁值</th><th>变化</th></tr></thead>
        <tbody>{track.map((p, i) => {
          const delta = i ? p.integrity - track[i - 1].integrity : 0;
          return <tr key={p.step}><td>{i ? label(p.cpId) : '起点'}{p.flagged && <small>触发违纪标志</small>}</td>
            <td>{p.integrity}</td><td>{i ? `${delta > 0 ? '+' : ''}${delta}` : '-'}</td></tr>;
        })}</tbody></table>
    </details>
  </div>;
}
