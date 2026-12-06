// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ChapterView } from '../../src/presentation/ChapterView';
import { audioManager } from '../../src/audio/audioManager';
import type { CurrentCP } from '../../src/presentation/types';
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });
const cp: CurrentCP = {
  id: 'CP3-2', chapter: 3, title: '消息', narration: '赵刚发微信。\n你停下来思考。',
  isNestedStep: false, options: [], stageMonologue: { tier: 'clean', text: '想一想。' },
};
function render(active: boolean, value = cp) {
  act(() => root.render(React.createElement(ChapterView, { cp: value, audioActive: active, onChoose: () => {} })));
}
it('does not play beneath overlays or replay on repeated reveal/rerender', () => {
  const play = vi.spyOn(audioManager, 'playSfx').mockImplementation(() => {});
  render(false);
  expect(play).not.toHaveBeenCalled();
  render(true);
  expect(play).toHaveBeenCalledTimes(1);
  expect(play).toHaveBeenCalledWith('message');
  render(false); render(true); render(true, { ...cp });
  expect(play).toHaveBeenCalledTimes(1);
  act(() => host.querySelector<HTMLElement>('.chapter-view__narration')!.click());
  expect(play).toHaveBeenCalledWith('reflection');
  const count = play.mock.calls.length;
  render(true, { ...cp, stageMonologue: { ...cp.stageMonologue! } });
  expect(play).toHaveBeenCalledTimes(count);
});
it('nested dialogue cannot inherit the outer message sound', () => {
  const play = vi.spyOn(audioManager, 'playSfx').mockImplementation(() => {});
  render(true, { ...cp, isNestedStep: true, stageMonologue: undefined });
  expect(play).not.toHaveBeenCalled();
});
