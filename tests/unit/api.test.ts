/**
 * api.ts 单元测试（模块4）
 * 覆盖：统一响应解包 / ApiError 错误路径 / updateProgress camelCase 字段口径
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiRequest, ApiError, userApi, chapterApi, statsApi } from '../../src/utils/api';

/** 构造 fetch Response 的最小桩（apiRequest 仅用 ok/status/json） */
function stubResponse(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
  } as Response;
}

describe('apiRequest 统一响应解包', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('成功响应解包返回 data 本体', async () => {
    const data = { id: 1, department: '党建工作部', name: '张三', created_at: '2026-09-10' };
    vi.mocked(fetch).mockResolvedValue(stubResponse({ success: true, data }));

    const result = await apiRequest<typeof data>('/users/login', { method: 'POST' });
    expect(result).toEqual(data);
  });

  it('success:false 业务错误抛 ApiError（带 code/message）', async () => {
    vi.mocked(fetch).mockResolvedValue(
      stubResponse(
        { success: false, error: { code: 'BAD_REQUEST', message: 'department 不能为空' } },
        { ok: false, status: 400 },
      ),
    );

    const err: any = await apiRequest('/users/login', { method: 'POST' }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('BAD_REQUEST');
    expect(err.message).toBe('department 不能为空');
    expect(err.status).toBe(400);
  });

  it('HTTP 错误且响应体非 JSON 时抛 HTTP_ERROR', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error('not json');
      },
    } as unknown as Response);

    const err: any = await apiRequest('/chapters').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('HTTP_ERROR');
    expect(err.status).toBe(500);
  });

  it('网络层失败（fetch reject）抛 NETWORK_ERROR', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('fetch failed'));

    const err: any = await apiRequest('/chapters').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('NETWORK_ERROR');
  });

  it('HTTP 200 但响应格式异常（缺 success 字段）抛 BAD_RESPONSE', async () => {
    vi.mocked(fetch).mockResolvedValue(stubResponse({ hello: 'world' }));

    const err: any = await apiRequest('/chapters').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('BAD_RESPONSE');
  });
});

describe('API 字段口径（camelCase，与后端参数校验一致）', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('updateProgress 发送 camelCase 字段（userId/chapterId/endingId/playDuration）', async () => {
    vi.mocked(fetch).mockResolvedValue(stubResponse({ success: true, data: {} }));

    await chapterApi.updateProgress({
      userId: 1,
      chapterId: 5,
      status: 'completed',
      score: 20,
      endingId: 'E1',
      choices: { 'CP1-1': 'A' },
      playDuration: 320,
    });

    const [, init] = vi.mocked(fetch).mock.calls[0];
    const sent = JSON.parse(String(init?.body));
    expect(sent).toEqual({
      userId: 1,
      chapterId: 5,
      status: 'completed',
      score: 20,
      endingId: 'E1',
      choices: { 'CP1-1': 'A' },
      playDuration: 320,
    });
    // 防御回归：不得出现 snake_case 字段（后端只认 camelCase，snake_case 会 400）
    expect(sent).not.toHaveProperty('user_id');
    expect(sent).not.toHaveProperty('chapter_id');
    expect(sent).not.toHaveProperty('ending_id');
    expect(sent).not.toHaveProperty('play_duration');
  });

  it('userApi.login 发送 department/name 并解包用户', async () => {
    const user = { id: 7, department: '党建工作部', name: '李四', created_at: '2026-09-10' };
    vi.mocked(fetch).mockResolvedValue(stubResponse({ success: true, data: user }));

    const result = await userApi.login('党建工作部', '李四');

    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('/api/users/login');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ department: '党建工作部', name: '李四' });
    expect(result).toEqual(user);
  });

  it('statsApi.getDepartmentRanking 请求正确路径并解包数组', async () => {
    const ranking = [
      { department: '党建工作部', user_count: 5, total_score: 1200, avg_score: 80, completed_chapters: 12, rank: 1 },
    ];
    vi.mocked(fetch).mockResolvedValue(stubResponse({ success: true, data: ranking }));

    const result = await statsApi.getDepartmentRanking();
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe('/api/stats/department');
    expect(result).toEqual(ranking);
  });
});
