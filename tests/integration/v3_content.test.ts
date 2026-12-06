/**
 * v3_content.test.ts —— 模块2 v3.2 内容整合端到端验证
 *
 * 验证关键运行时行为（超出单元测试覆盖的集成点）：
 *   1. D6 酒驾暗线一周目当场触发（drunkDriving 布尔条件）
 *   2. D8 'always' 恒触发暗线（二周目第5章）
 *   3. IV-CZZ-ENDING 结局内心戏三周目解锁
 *   4. 规则 f 经 StoryRunner 完整渲染链路生效（答应吃饭 → CP4-2A.A 说不出口）
 *   5. v3.2 内容完整性：36 CP 全部带 detail/选项 innerThought
 */
import { describe, it, expect } from 'vitest';
import { loadContent } from '@content/loader';
import { StoryRunner } from '@core/storyRunner';
import { deriveState } from '@core/state';
import { getTriggeredDarklines, getInnerVoicesForCP } from '@core/darklines';
import { advancePlaythrough } from '@core/playthrough';
import type { GameState } from '@core/types';

const { chapters, darklines, innerVoices } = loadContent();

function stateAtPlaythrough(n: 1 | 2 | 3, overrides: Partial<GameState> = {}): GameState {
  const base = createInitialPlaythroughSafe();
  let playthrough = base.playthrough;
  while (playthrough.current < n) playthrough = advancePlaythrough(playthrough);
  return { ...base, ...overrides, playthrough };
}
function createInitialPlaythroughSafe(): GameState {
  // deriveState 空选择 = 初始态
  return deriveState({}, chapters);
}

describe('模块2 端到端验证', () => {
  it('1. D6 一周目当场触发（drunkDriving 置位后，第4章）', () => {
    const s = stateAtPlaythrough(1);
    s.flags = { ...s.flags, drunkDriving: true };
    const hit = getTriggeredDarklines(darklines, s, 4);
    expect(hit.map((d) => d.id)).toContain('D6');
    // 未置位时不触发
    const s0 = stateAtPlaythrough(1);
    expect(getTriggeredDarklines(darklines, s0, 4).map((d) => d.id)).not.toContain('D6');
  });

  it('2. D8 always 恒触发：二周目第5章触发，一周目不触发', () => {
    const p2 = stateAtPlaythrough(2);
    expect(getTriggeredDarklines(darklines, p2, 5).map((d) => d.id)).toContain('D8');
    const p1 = stateAtPlaythrough(1);
    expect(getTriggeredDarklines(darklines, p1, 5).map((d) => d.id)).not.toContain('D8');
  });

  it('3. IV-CZZ-ENDING 三周目解锁（ENDING 特殊挂点）', () => {
    expect(getInnerVoicesForCP(innerVoices, 'ENDING', stateAtPlaythrough(3)).map((v) => v.id)).toContain('IV-CZZ-ENDING');
    expect(getInnerVoicesForCP(innerVoices, 'ENDING', stateAtPlaythrough(2))).toHaveLength(0);
  });

  it('4. 规则 f 完整链路：CP2-2B 选 A → CP4-2A.A 渲染为『说不出口』但仍可选', () => {
    const runner = new StoryRunner(chapters);
    let guard = 0;
    while (!runner.isFinished() && guard++ < 60) {
      const view = runner.render();
      if (!view) break;
      if (view.cp.id === 'CP2-2B') {
        runner.choose('A'); // 答应张伟吃饭 → 规则 f 激活
        continue;
      }
      if (view.cp.id === 'CP4-1B') {
        runner.choose('A'); // 留下赴宴（绿优先会拒宴回家，到不了 CP4-2A）
        continue;
      }
      if (view.cp.id === 'CP4-2A') {
        const a = view.options.find((o) => o.option.id === 'A')!;
        expect(a.option.text).toBe('我……我不能说。');
        expect(a.option.innerThought).toContain('说不出口');
        expect(a.available).toBe(true); // 不置灰
        return;
      }
      const avail = view.options.filter((o) => o.available);
      runner.choose((avail.find((o) => o.option.type === 'green') ?? avail[0]).option.id);
    }
    throw new Error('未到达 CP4-2A');
  });

  it('6. 拒宴链路：CP4-1B 选 B（真不了，我家里还有事）→ 酒桌/牌局/酒驾/妻子质问整节不出现', () => {
    // 2026-09-24 修复：拒宴玩家不应再被拉进酒桌剧情（设计 v3 CP4-1B 拒宴即真实退出）
    const runner = new StoryRunner(chapters);
    const seen: string[] = [];
    let guard = 0;
    while (!runner.isFinished() && guard++ < 60) {
      const view = runner.render();
      if (!view) break;
      seen.push(view.cp.id);
      if (view.cp.id === 'CP4-1B') {
        runner.choose('B'); // 拒宴回家
        continue;
      }
      const avail = view.options.filter((o) => o.available);
      runner.choose((avail.find((o) => o.option.type === 'green') ?? avail[0]).option.id);
    }
    expect(seen).toContain('CP4-1B');
    for (const skipped of ['CP4-2A', 'CP4-2B', 'CP4-3', 'CP4-4', 'CP4-5B']) {
      expect(seen, `拒宴后不应出现 ${skipped}`).not.toContain(skipped);
    }
    // 拒宴后下一节是 CP4-5 钱芳邀约（假期尾声），剧情继续推进到结局
    expect(seen.indexOf('CP4-5')).toBeGreaterThan(seen.indexOf('CP4-1B'));
    // 缺席哨兵已记录，无 leak/gambling/drunkDriving 标志
    const s = runner.getState();
    expect(s.flags.leak).toBe(false);
    expect(s.flags.gambling).toBe(false);
    expect(s.flags.drunkDriving).toBe(false);
  });

  it('5. 内容完整性：36 CP 全部带 detail；innerThought 覆盖（含已知缺口清单）', () => {
    const allCps = chapters.flatMap((c) => c.choicePoints);
    expect(allCps).toHaveLength(36);
    const gaps: string[] = [];
    for (const cp of allCps) {
      expect(cp.detail, `${cp.id} 缺 detail`).toBeTruthy();
      // branch CP 的 base 选项是『（默认）』占位（运行时恒被 variants 解析覆盖），豁免
      if (!cp.branch) {
        for (const o of cp.options) {
          if (!o.innerThought) gaps.push(`${cp.id}.${o.id}`);
        }
      }
      // 所有变体选项必须带 innerThought
      for (const [k, v] of Object.entries(cp.variants ?? {})) {
        for (const o of v.options) {
          expect(o.innerThought, `${cp.id}[${k}].${o.id} 缺 innerThought`).toBeTruthy();
        }
      }
    }
    // innerThought 缺口已于 2026-09-09 补齐（CP4-5 base 三档，按『钱芳线未触发·主动回钩』语境新写）
    expect(gaps).toEqual([]);
  });
});
