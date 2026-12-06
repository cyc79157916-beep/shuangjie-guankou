// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AudioButton } from '../../src/audio/AudioButton';
import { audioManager } from '../../src/audio/audioManager';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  act(() => { root.render(React.createElement(AudioButton)); });
});
afterEach(() => { act(() => root.unmount()); host.remove(); audioManager.dispose(); });
it('opens keyboard-reachable controls, mutes and returns focus on Escape', () => {
  const button = host.querySelector('button')!;
  act(() => button.click());
  const checkbox = host.querySelector<HTMLInputElement>('input[type=checkbox]')!;
  expect(document.activeElement).toBe(checkbox);
  expect(host.querySelectorAll('input[type=range]')).toHaveLength(4);
  if (checkbox.checked) act(() => checkbox.click());
  expect(audioManager.getSettings().enabled).toBe(false);
  act(() => checkbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  expect(host.querySelector('[role=group]')).toBeNull();
  expect(document.activeElement).toBe(button);
  expect(button.getAttribute('aria-expanded')).toBe('false');
});
it('clicking outside dismisses the sound controls', () => {
  act(() => host.querySelector('button')!.click());
  act(() => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
  expect(host.querySelector('[role=group]')).toBeNull();
});
