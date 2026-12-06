// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { loadContent } from '../../src/content/loader';
import { StoryRunner } from '../../src/core/storyRunner';
import { ENDINGS } from '../../src/core/endingJudge';
import { createInitialPlaythrough } from '../../src/core/playthrough';
import { buildEndingSummary } from '../../src/presentation/renderAdapter';
import { resolveRegulationRefs } from '../../src/presentation/regulations';
import { storage } from '../../src/utils/storage';
import { archiveRunState, buildCarriedState, clearRunState, loadFinalResult, loadReplayState, loadRunState,
  loadStageSummary, saveFinalResult, saveRunState, saveStageSummary, markPendingResult, pendingResultChapter } from '../../src/utils/runStateStore';
import { loadEndingHistory, loadPlaythroughState } from '../../src/utils/playthroughStore';
import { loadProfile, loadUnlocked } from '../../src/utils/achievementStore';

const content = loadContent();
beforeEach(() => localStorage.clear());

describe('prelaunch storage recovery', () => {
  it.each([null, {}, 3, 'broken', [null, {}]])('recovers malformed score data: %j', value => {
    localStorage.setItem('shuangjie_scores', JSON.stringify(value));
    expect(storage.getScores()).toEqual([]);
  });
  it('keeps valid score records while discarding invalid entries and duplicates', () => {
    localStorage.setItem('shuangjie_scores', JSON.stringify([null, { chapterId: 1, score: 0 },
      { chapterId: 5, score: 20 }, { chapterId: 5, score: 10 }, { chapterId: 2, score: '100' }]));
    expect(storage.getScores()).toEqual([{ chapterId: 1, score: 0 }, { chapterId: 5, score: 10 }]);
  });
  it('rejects malformed run and result shapes instead of throwing', () => {
    localStorage.setItem('shuangjie_run_state', JSON.stringify({ version: '1.0', state: {}, currentChapter: 2 }));
    localStorage.setItem('shuangjie_final_result', JSON.stringify({ summary: {} }));
    localStorage.setItem('shuangjie_stage_summary', 'null');
    expect(loadRunState()).toBeNull();
    expect(loadFinalResult()).toBeNull();
    expect(loadStageSummary(1)).toBeNull();
    const stage = { chapterId: 1, chapterStartIntegrity: 50, integrity: 60, lockDescriptions: [], completedAt: 'now' };
    saveStageSummary(stage);
    expect(loadStageSummary(1)).toMatchObject(stage);
  });
  it('recovers user, playthrough, history and achievement shapes', () => {
    localStorage.setItem('shuangjie_user', '{"department":{},"name":[]}');
    localStorage.setItem('shuangjie_playthrough', '{}');
    localStorage.setItem('shuangjie_ending_history', '{}');
    localStorage.setItem('shuangjie_achievements', 'null');
    localStorage.setItem('shuangjie_achievement_profile', '{"chapterDurations":[null],"endingHistory":[null]}');
    expect(storage.getUser()).toBeNull();
    expect(loadPlaythroughState()).toEqual(createInitialPlaythrough());
    expect(loadEndingHistory()).toEqual([]);
    expect(loadUnlocked()).toEqual({});
    expect(loadProfile().chapterDurations).toEqual([]);
  });
});

describe('chapter replay and legal consistency', () => {
  it('replays every selected chapter from the previous completed run, preserving earlier choices', () => {
    const runner = new StoryRunner(content.chapters);
    for (let guard = 0; !runner.isFinished() && guard < 100; guard++) {
      const rendered = runner.render()!;
      const option = rendered.options.find(o => o.available && o.option.type === 'green') ?? rendered.options.find(o => o.available)!;
      runner.choose(option.option.id);
    }
    expect(runner.isFinished()).toBe(true);
    archiveRunState(runner.getState());
    clearRunState();
    for (let chapter = 2; chapter <= 5; chapter++) {
      const carried = buildCarriedState(content.chapters, chapter, loadReplayState(), createInitialPlaythrough());
      const replay = new StoryRunner(content.chapters, carried);
      expect(replay.current()?.chapter).toBe(chapter);
      expect(carried.choices['CP1-1']).toBe(runner.getState().choices['CP1-1']);
    }
  });
  it('persists the completion destination alongside next-chapter state', () => {
    const runner = new StoryRunner(content.chapters);
    while (runner.current()?.chapter === 1) runner.choose(runner.render()!.options.find(o => o.available)!.option.id);
    saveRunState(runner.getState(), 2, runner.current()!.id);
    markPendingResult(1);
    expect(pendingResultChapter()).toBe(1);
    expect(loadRunState()?.currentChapter).toBe(2);
  });
  it('uses one source for ending titles, descriptions and legal references', () => {
    for (const [id, ending] of Object.entries(ENDINGS)) {
      expect(ending).toMatchObject(content.endingMatrix.endingMatrix[id as keyof typeof ENDINGS]);
      expect(resolveRegulationRefs(ending.regulationRefs ?? []).length).toBe(ending.regulationRefs?.length ?? 0);
    }
    expect(ENDINGS.E3.title).toContain('党内警告');
    expect(ENDINGS.E6.description).toContain('不能仅凭');
    expect(resolveRegulationRefs(['R-DS-94', 'R-DS-30', 'R-GAJ-70']).map(e => e.article)).toEqual(['第30条', '第82条']);
  });
  it('refreshes historical final result copy and references without changing earned score', () => {
    const runner = new StoryRunner(content.chapters);
    const summary = buildEndingSummary(runner.getState(), content.chapters);
    summary.id = 'E4'; summary.title = '违纪受处分·降职处理'; summary.body = '旧文案';
    summary.branchReview!.regulationRefs = ['R-DS-88'];
    saveFinalResult({ endingId: 'E4', score: 5, completedAt: 'now', summary });
    const restored = loadFinalResult()!;
    expect(restored.score).toBe(5);
    expect(restored.summary.title).toBe(ENDINGS.E4.title);
    expect(restored.summary.body).toBe(ENDINGS.E4.description);
    expect(restored.summary.branchReview?.regulationEntries?.some(e => e.article === '第97条')).toBe(true);
  });
});
