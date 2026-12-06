/**
 * endingJudge.test.ts —— EndingJudge 单元测试（v3.1 结局判定矩阵口径）
 *
 * 覆盖范围（2026-09-09 模块2 重写，替换 v1.2 §4.1 旧口径）：
 *   - judgeEnding 返回契约 { endingId, reason, sideLineReview }
 *   - 廉洁值分段边界（E1: ≥80 无标志, E2: 50-79, E3: 30-49, E4: 10-29, E5: <10）
 *   - 酒驾一票否决（即使 integrity=100 也 E6）
 *   - 标志规则（leak/gambling 封顶 E4；lifeStyle/collusion/defyInspect 加重一档；
 *     多项标志+defyInspect → E5；receivedSevere 下限 E4）
 *   - 终局悔悟（judgeEndingWithRepentance：提升一档，不得抵消 leak/gambling，
 *     collusion/defyInspect 置位时不可用）
 *   - 真实内容路径（StoryRunner 实跑 v3.2 内容，六结局均可达）
 *   - sideLineReview 五支线 / buildSummary
 */
import { describe, it, expect } from 'vitest';
import {
  judgeEnding,
  judgeEndingWithRepentance,
  buildSummary,
  ENDINGS,
  type SideLineStatus,
} from '@core/endingJudge';
import { createInitialState } from '@core/state';
import { StoryRunner, type RenderView } from '@core/storyRunner';
import type { GameState } from '@core/types';
import { loadContent } from '@content/loader';

// ============================================================================
// 加载内容数据
// ============================================================================

const { chapters } = loadContent();

// ============================================================================
// 辅助函数
// ============================================================================

function makeFlagState(flags: Partial<GameState['flags']> = {}, integrity = 50): GameState {
  return {
    ...createInitialState(),
    integrity,
    flags: { ...createInitialState().flags, ...flags },
  };
}

// ============================================================================
// 测试
// ============================================================================

describe('EndingJudge（v3.1 结局判定矩阵）', () => {
  // ---- 返回契约 ----
  describe('返回契约 { endingId, reason, sideLineReview }', () => {
    it('返回 endingId / reason(非空字符串) / sideLineReview.lines(5 条)', () => {
      const r = judgeEnding(makeFlagState({}, 80));
      expect(r.endingId).toBe('E1');
      expect(typeof r.reason).toBe('string');
      expect(r.reason.length).toBeGreaterThan(0);
      expect(Array.isArray(r.sideLineReview.lines)).toBe(true);
      expect(r.sideLineReview.lines).toHaveLength(5);
      for (const line of r.sideLineReview.lines) {
        expect(['未触发', '苗头', '深陷'] as SideLineStatus[]).toContain(line.status);
        expect(typeof line.name).toBe('string');
      }
    });
  });

  // ---- 廉洁值分段边界值（v3.1 矩阵：80/50/30/10 分界）----
  describe('廉洁值分段边界值', () => {
    it('E1（完美）：integrity=80 且无标志 → E1', () => {
      expect(judgeEnding(makeFlagState({}, 80)).endingId).toBe('E1');
    });
    it('E1 边界：integrity=79 且无标志 → E2（非 E1）', () => {
      expect(judgeEnding(makeFlagState({}, 79)).endingId).toBe('E2');
    });
    it('E2（轻微）：integrity=50 → E2', () => {
      expect(judgeEnding(makeFlagState({}, 50)).endingId).toBe('E2');
    });
    it('E2 边界：integrity=49 → E3（非 E2）', () => {
      expect(judgeEnding(makeFlagState({}, 49)).endingId).toBe('E3');
    });
    it('E3（警告）：integrity=30 → E3', () => {
      expect(judgeEnding(makeFlagState({}, 30)).endingId).toBe('E3');
    });
    it('E3 边界：integrity=29 → E4（非 E3）', () => {
      expect(judgeEnding(makeFlagState({}, 29)).endingId).toBe('E4');
    });
    it('E4（严重）：integrity=10 → E4', () => {
      expect(judgeEnding(makeFlagState({}, 10)).endingId).toBe('E4');
    });
    it('E4 边界：integrity=9 → E5（非 E4）', () => {
      expect(judgeEnding(makeFlagState({}, 9)).endingId).toBe('E5');
    });
    it('E5（开除）：integrity=0 → E5', () => {
      expect(judgeEnding(makeFlagState({}, 0)).endingId).toBe('E5');
    });
    it('低廉洁值不产生 E6（E6 仅酒驾一票否决）', () => {
      expect(judgeEnding(makeFlagState({}, 0)).endingId).not.toBe('E6');
    });
  });

  // ---- E1 需要无标志 ----
  describe('E1 门槛：无标志', () => {
    it('integrity=80 但有 gambling 标志 → E4（gambling 封顶 E4）', () => {
      expect(judgeEnding(makeFlagState({ gambling: true }, 80)).endingId).toBe('E4');
    });
    it('integrity=80 但有 receivedSevere → E4（收受严重下限 E4）', () => {
      expect(judgeEnding(makeFlagState({ receivedSevere: true }, 80)).endingId).toBe('E4');
    });
  });

  // ---- 酒驾一票否决 ----
  describe('酒驾一票否决', () => {
    it('drunkDriving=true 且 integrity=100 → E6', () => {
      expect(judgeEnding(makeFlagState({ drunkDriving: true }, 100)).endingId).toBe('E6');
    });
    it('drunkDriving=true 且 integrity=80 无其他标志 → E6', () => {
      expect(judgeEnding(makeFlagState({ drunkDriving: true }, 80)).endingId).toBe('E6');
    });
    it('drunkDriving=true 且 integrity=0 → E6', () => {
      expect(judgeEnding(makeFlagState({ drunkDriving: true }, 0)).endingId).toBe('E6');
    });
    it('reason 明确说明酒驾一票否决', () => {
      const r = judgeEnding(makeFlagState({ drunkDriving: true }, 80));
      expect(r.reason).toContain('酒驾');
    });
  });

  // ---- 标志规则（v3.1 flagRules）----
  describe('标志规则（v3.1 flagRules）', () => {
    it('gambling → 封顶 E4', () => {
      expect(judgeEnding(makeFlagState({ gambling: true }, 70)).endingId).toBe('E4');
    });
    it('leak → 封顶 E4', () => {
      expect(judgeEnding(makeFlagState({ leak: true }, 70)).endingId).toBe('E4');
    });
    it('lifeStyle → 加重一档（E2 基础档 → E3）', () => {
      expect(judgeEnding(makeFlagState({ lifeStyle: true }, 70)).endingId).toBe('E3');
    });
    it('collusion → 加重一档（E2 基础档 → E3）', () => {
      expect(judgeEnding(makeFlagState({ collusion: true }, 70)).endingId).toBe('E3');
    });
    it('defyInspect → 加重一档（E2 基础档 → E3）', () => {
      expect(judgeEnding(makeFlagState({ defyInspect: true }, 70)).endingId).toBe('E3');
    });
    it('receivedSevere → 下限 E4', () => {
      expect(judgeEnding(makeFlagState({ receivedSevere: true }, 70)).endingId).toBe('E4');
    });
  });

  // ---- 标志组合 ----
  describe('标志组合', () => {
    it('leak + gambling → E4（均封顶 E4，不叠加到 E5）', () => {
      expect(judgeEnding(makeFlagState({ leak: true, gambling: true }, 70)).endingId).toBe('E4');
    });
    it('gambling + defyInspect → E5（多项标志+对抗审查）', () => {
      expect(judgeEnding(makeFlagState({ gambling: true, defyInspect: true }, 70)).endingId).toBe('E5');
    });
    it('receivedSevere + defyInspect → E5（多项标志+对抗审查）', () => {
      expect(
        judgeEnding(makeFlagState({ receivedSevere: true, defyInspect: true }, 70)).endingId,
      ).toBe('E5');
    });
    it('廉洁值分段比标志规则更严重时取廉洁值（leak + integrity=5 → E5）', () => {
      expect(judgeEnding(makeFlagState({ leak: true }, 5)).endingId).toBe('E5');
    });
    it('多个加重标志可叠加（lifeStyle+collusion，E2 基础档 → E4）', () => {
      expect(
        judgeEnding(makeFlagState({ lifeStyle: true, collusion: true }, 70)).endingId,
      ).toBe('E4');
    });
  });

  // ---- 终局悔悟（规则结构已实现；内容侧暂无置位来源，judgeEnding 恒 false）----
  describe('终局悔悟（repentance）', () => {
    it('E5 + 悔悟 → E4（提升一档）', () => {
      const s = makeFlagState({}, 5);
      expect(judgeEnding(s).endingId).toBe('E5');
      expect(judgeEndingWithRepentance(s, true).endingId).toBe('E4');
    });
    it('悔悟不得抵消 gambling 的 E4 下限（E2 基础 + gambling → 悔悟后仍 E4）', () => {
      const s = makeFlagState({ gambling: true }, 70);
      expect(judgeEndingWithRepentance(s, true).endingId).toBe('E4');
    });
    it('collusion 置位时不享受悔悟从轻', () => {
      const s = makeFlagState({ collusion: true, gambling: true }, 20);
      // 基础 E4 + collusion 加重 → E5；无悔悟 → E5；有悔悟也被 collusion 阻断
      expect(judgeEnding(s).endingId).toBe('E5');
      expect(judgeEndingWithRepentance(s, true).endingId).toBe('E5');
    });
    it('drunkDriving 时悔悟无效（仍 E6）', () => {
      const s = makeFlagState({ drunkDriving: true }, 50);
      expect(judgeEndingWithRepentance(s, true).endingId).toBe('E6');
    });
  });

  // ---- ENDINGS 定义 ----
  describe('ENDINGS 定义', () => {
    it('有 6 个结局 E1-E6', () => {
      expect(Object.keys(ENDINGS)).toHaveLength(6);
      expect(ENDINGS.E1).toBeDefined();
      expect(ENDINGS.E6).toBeDefined();
    });
    it('严重程度递增 E1=1 → E6=6', () => {
      expect(ENDINGS.E1.severity).toBe(1);
      expect(ENDINGS.E2.severity).toBe(2);
      expect(ENDINGS.E3.severity).toBe(3);
      expect(ENDINGS.E4.severity).toBe(4);
      expect(ENDINGS.E5.severity).toBe(5);
      expect(ENDINGS.E6.severity).toBe(6);
    });
    it('每个结局有标题和描述', () => {
      for (const id of ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'] as const) {
        expect(ENDINGS[id].title).toBeTruthy();
        expect(ENDINGS[id].description).toBeTruthy();
      }
    });
  });

  // ---- 真实内容路径（StoryRunner 实跑 v3.2 内容；结果经探针实测验证）----
  describe('真实内容路径：六结局均可达', () => {
    type Strategy = (view: RenderView) => string;

    /** 用策略真实跑完全程（presentIf/skipIf/branch 由 runner 处理） */
    function play(strategy: Strategy): GameState {
      const runner = new StoryRunner(chapters);
      let steps = 0;
      while (!runner.isFinished() && steps < 100) {
        const view = runner.render();
        if (!view) break;
        const r = runner.choose(strategy(view));
        expect(r.accepted, `选择被拒绝 @${view.cp.id}: ${r.reason}`).toBe(true);
        steps++;
      }
      return runner.getState();
    }

    const pickGreen: Strategy = (v) => {
      const avail = v.options.filter((o) => o.available);
      return (avail.find((o) => o.option.type === 'green') ?? avail[0]).option.id;
    };
    const pickYellow: Strategy = (v) => {
      const avail = v.options.filter((o) => o.available);
      return (avail.find((o) => o.option.type === 'yellow') ?? avail[0]).option.id;
    };
    const pickOrange: Strategy = (v) => {
      const avail = v.options.filter((o) => o.available);
      return (avail.find((o) => o.option.type === 'orange') ?? avail[avail.length - 1]).option.id;
    };
    /** 会置 leak 标志的 CP（这些点保持 green，避免污染无标志路径） */
    const LEAK_CPS = ['CP2-3', 'CP4-2A', 'CP4-2B'];
    const pickYellowNoLeak: Strategy = (v) =>
      LEAK_CPS.includes(v.cp.id) ? pickGreen(v) : pickYellow(v);

    it('E1 可达：全绿路径 → integrity=100、cleanLine、E1', () => {
      const s = play(pickGreen);
      expect(s.integrity).toBe(100);
      expect(s.cleanLine).toBe(true);
      expect(judgeEnding(s).endingId).toBe('E1');
    });

    it('E2 可达：前三章 yellow（避开 leak）+ 后两章 green → 无标志 E2', () => {
      const s = play((v) =>
        v.cp.id.startsWith('CP4-') || v.cp.id.startsWith('CP5-')
          ? pickGreen(v)
          : pickYellowNoLeak(v),
      );
      expect(s.integrity).toBeGreaterThanOrEqual(50);
      expect(s.integrity).toBeLessThan(80);
      expect(Object.values(s.flags).every((f) => !f)).toBe(true);
      expect(judgeEnding(s).endingId).toBe('E2');
    });

    it('E3 可达：前四章 yellow（避开 leak）+ 第五章部分 yellow → 无标志 E3', () => {
      const s = play((v) => {
        if (['CP5-3', 'CP5-6'].includes(v.cp.id)) return pickYellow(v);
        if (v.cp.id.startsWith('CP5-')) return pickGreen(v);
        return pickYellowNoLeak(v);
      });
      expect(s.integrity).toBeGreaterThanOrEqual(30);
      expect(s.integrity).toBeLessThan(50);
      expect(Object.values(s.flags).every((f) => !f)).toBe(true);
      expect(judgeEnding(s).endingId).toBe('E3');
    });

    it('E4 可达：全绿 + CP4-3 选 C（gambling 封顶 E4）', () => {
      // CP4-1B 选 A 留下赴宴（全绿会拒宴回家，酒桌链路整节不出现）
      const s = play((v) => {
        if (v.cp.id === 'CP4-1B') return 'A';
        return v.cp.id === 'CP4-3' ? 'C' : pickGreen(v);
      });
      expect(s.flags.gambling).toBe(true);
      expect(judgeEnding(s).endingId).toBe('E4');
    });

    it('E5 可达：全橙但避开酒驾（CP4-4 选 A）', () => {
      const s = play((v) => (v.cp.id === 'CP4-4' ? 'A' : pickOrange(v)));
      expect(s.flags.drunkDriving).toBe(false);
      expect(s.integrity).toBeLessThan(10);
      expect(judgeEnding(s).endingId).toBe('E5');
    });

    it('E6 可达：全绿 + CP4-4 选 B（酒驾一票否决）', () => {
      const s = play((v) => {
        if (v.cp.id === 'CP4-1B') return 'A';
        return v.cp.id === 'CP4-4' ? 'B' : pickGreen(v);
      });
      expect(s.flags.drunkDriving).toBe(true);
      expect(judgeEnding(s).endingId).toBe('E6');
    });

    it('v3.2 标志路径：lifeStyle/collusion/defyInspect 单标志 → 加重一档（E3）', () => {
      for (const [cpId, flag] of [
        ['CP4-5', 'lifeStyle'],
        ['CP5-1', 'collusion'],
        ['CP5-5', 'defyInspect'],
      ] as const) {
        const s = play((v) => (v.cp.id === cpId ? 'C' : pickGreen(v)));
        expect(s.flags[flag]).toBe(true);
        expect(judgeEnding(s).endingId).toBe('E3');
      }
    });
  });

  // ---- buildSummary ----
  describe('buildSummary', () => {
    it('生成完整的警示总结数据（全绿路径 → E1）', () => {
      const runner = new StoryRunner(chapters);
      let steps = 0;
      while (!runner.isFinished() && steps < 100) {
        const view = runner.render();
        if (!view) break;
        const avail = view.options.filter((o) => o.available);
        runner.choose((avail.find((o) => o.option.type === 'green') ?? avail[0]).option.id);
        steps++;
      }
      const s = runner.getState();
      const summary = buildSummary(s, ['R-DS-88', 'R-DS-77']);

      expect(summary.finalIntegrity).toBe(s.integrity);
      expect(summary.ending.id).toBe('E1');
      expect(summary.triggeredFlags).toHaveLength(0);
      expect(summary.humanDebt).toBe(false);
      expect(summary.cleanLine).toBe(true);
      expect(summary.choices).toEqual(s.choices);
      expect(summary.regulationRefs).toContain('R-DS-88');
      expect(summary.regulationRefs).toContain('R-DS-77');
    });

    it('法规引用去重', () => {
      const s = makeFlagState({ leak: true }, 50);
      const summary = buildSummary(s, ['R-DS-88', 'R-DS-88', 'R-DS-77']);
      expect(summary.regulationRefs).toEqual(['R-DS-77', 'R-DS-88']);
    });

    it('触发的标志位正确记录', () => {
      const s = makeFlagState({ gambling: true, leak: true }, 50);
      const summary = buildSummary(s);
      expect(summary.triggeredFlags).toContain('gambling');
      expect(summary.triggeredFlags).toContain('leak');
      expect(summary.triggeredFlags).toHaveLength(2);
    });
  });
});
