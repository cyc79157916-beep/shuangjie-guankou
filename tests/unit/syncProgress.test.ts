/**
 * syncProgress.ts 单元测试（模块4：游玩容错）
 * 覆盖：无 id 不调 API / API 失败静默不抛 / 成功路径参数正确
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { syncChapterProgress } from '../../src/utils/syncProgress';
import type { User } from '../../src/types/user';

function stubResponse(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
  } as Response;
}

const USER: User = { id: 1, department: '党建工作部', name: '张三', created_at: '2026-09-10' };

describe('syncChapterProgress（游玩容错：fire-and-forget）', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('用户为 null 时不调 API', async () => {
    await syncChapterProgress(null, { chapterId: 1, status: 'completed', score: 0 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('用户无服务端 id（老用户未补登）时不调 API', async () => {
    const legacyUser = { department: '党建工作部', name: '张三' } as User;
    await syncChapterProgress(legacyUser, { chapterId: 1, status: 'completed', score: 0 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('成功路径：上报 userId + 进度字段（camelCase）', async () => {
    vi.mocked(fetch).mockResolvedValue(stubResponse({ success: true, data: {} }));

    await syncChapterProgress(USER, {
      chapterId: 5,
      status: 'completed',
      score: 20,
      endingId: 'E1',
      choices: { 'CP5-1': 'A' },
      playDuration: 300,
    });

    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('/api/chapters/progress');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      userId: 1,
      chapterId: 5,
      status: 'completed',
      score: 20,
      endingId: 'E1',
      choices: { 'CP5-1': 'A' },
      playDuration: 300,
    });
  });

  it('API 失败时静默降级：不抛错，仅 console.warn', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(fetch).mockRejectedValue(new TypeError('fetch failed'));

    await expect(
      syncChapterProgress(USER, { chapterId: 2, status: 'completed', score: 0 }),
    ).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledOnce();
  });
});
