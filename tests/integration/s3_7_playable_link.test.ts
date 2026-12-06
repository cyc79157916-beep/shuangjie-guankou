/**
 * s3_7_playable_link.test.ts —— S3.7 可玩主链路冒烟测试（集成）
 *
 * 验证「接 loader 跑通可玩主链路」：
 *   内容 loader → StoryRunner → toFrameViewModel（App 实际使用的投影）→ 选择 → 推进 → 再投影
 * 重点证明「选择 → 推进 → 锁定」三段表现链路打通，且能观察到 rule-c 锁定点。
 *
 * 策略：每步优先选橙色（type orange）→ 驱动 deepFallCount（ch1-3 内橙色 +1），
 * 累计 ≥4 触发 rule c → CP4-1/2/3 的 A 选项置灰（available=false, lockedBy:'c'）。
 *
 * 不修改 src/core/*，不写游戏逻辑，仅驱动既有引擎。
 */
import { describe, it, expect } from 'vitest';
import { loadContent, checkContentInvariants } from '@content/loader';
import { StoryRunner } from '@core/storyRunner';
import { toFrameViewModel } from '@presentation/renderAdapter';
import type { FrameViewModel } from '@presentation/types';

describe('S3.7 可玩主链路：加载→选择→推进→锁定', () => {
  it('接 loader 后走通主链路，并在 CP4 观察到 rule-c 锁定、CP4-4.A 保底可用', () => {
    // 1) 内容加载 + 不变量校验（CI 闸门，与 src/main.tsx 一致）
    const { chapters, rules } = loadContent();
    const invariantIssues = checkContentInvariants(chapters, rules);
    expect(
      invariantIssues,
      `内容不变量校验应全部通过：\n${invariantIssues.join('\n')}`,
    ).toEqual([]);

    // 2) 构造 runner（与 src/main.tsx 一致）
    const runner = new StoryRunner(chapters);

    // 3) 主链路循环：render → 选橙色 → 推进 → render
    let frame: FrameViewModel = toFrameViewModel(runner);

    let lockViaAdapter: { cp: string; optionId: string } | null = null;
    let lockViaRunner: { cp: string; optionId: string; lockedBy: string } | null = null;
    let cp44AAlwaysAvailable = false;

    const GUARD = 300;
    let steps = 0;
    const traversed: string[] = [];

    while (steps++ < GUARD) {
      // 终局（EMPTY_CP 或 endingSummary）→ 主链路已走完
      if (frame.endingSummary || frame.currentCP.id === '') break;

      const cp = frame.currentCP;
      traversed.push(
        `${cp.id}[ch${cp.chapter}] ` +
          cp.options.map((o) => `${o.id}${o.type === 'orange' ? '🟠' : ''}${o.locked ? '(锁)' : ''}`).join(','),
      );

      // 记录锁定观察：UI 适配层（App 实际消费）
      const lockedInAdapter = cp.options.find((o) => o.locked);
      if (lockedInAdapter) {
        lockViaAdapter = { cp: cp.id, optionId: lockedInAdapter.id };
      }

      // 记录锁定观察：runner 原始视图（确认规则 c）
      const rv = runner.render();
      const lockedInRunner = rv?.options.find((o) => !o.available);
      if (lockedInRunner && lockedInRunner.lockedBy) {
        lockViaRunner = {
          cp: rv!.cp.id,
          optionId: lockedInRunner.option.id,
          lockedBy: lockedInRunner.lockedBy,
        };
      }

      // CP4-4.A 保底：始终可用（酒驾一票否决）
      if (cp.id === 'CP4-4') {
        const a = cp.options.find((o) => o.id === 'A');
        if (a) cp44AAlwaysAvailable = !!a.alwaysAvailable && !a.locked;
      }

      // 选择策略：优先橙色（drive deepFallCount），否则第一个未锁定选项
      const pick =
        cp.options.find((o) => o.type === 'orange' && !o.locked) ??
        cp.options.find((o) => !o.locked);
      // 类型守卫：vitest 断言不构成 TS 类型收窄，需用 throw 让 tsc 收窄 pick 为非空
      if (!pick) throw new Error(`选择点 ${cp.id} 无可用选项（疑似死局）`);

      runner.choose(pick.id);
      frame = toFrameViewModel(runner);
    }

    // 4) 断言：主链路确实观察到一个 rule-c 锁定点
    expect(lockViaAdapter, 'UI 适配层应观察到至少一个置灰（locked）选项').not.toBeNull();
    expect(lockViaRunner, 'runner 层应观察到 available=false 的锁定选项').not.toBeNull();
    expect(lockViaRunner?.lockedBy, '锁定应由规则 c 触发（deepFallCount≥4）').toBe('c');
    expect(cp44AAlwaysAvailable, 'CP4-4.A（保底叫代驾）应始终可用').toBe(true);

    // 附带输出主链路轨迹，便于人工复核（不计入断言）
    console.log('[S3.7 主链路轨迹]\n' + traversed.join('\n'));
  });
});
