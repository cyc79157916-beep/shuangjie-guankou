/**
 * cloudConfig.test.ts —— 云启用判定与登录容错口径（2026-09-20）
 *
 * 口径（useUser.login 容错分支依赖）：
 *   - *.workbuddy.host       → 云启用，登录失败明确报错（数据必须落库）
 *   - file:                  → 离线试玩包，登录失败降级本地用户（id=0）
 *   - localhost / 其它       → 本地 Express，登录失败明确报错（e2e 约束）
 *   - node 环境（无 window）  → 两者皆 false（单测/构建期安全）
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isCloudEnabled, isOfflinePackage } from '../../src/utils/cloudConfig';

function stubLocation(protocol: string, hostname: string): void {
  vi.stubGlobal('window', { location: { protocol, hostname } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('isCloudEnabled', () => {
  it('workbuddy.host 域名启用云', () => {
    stubLocation('https:', 'shuangjie-guankou.app.workbuddy.host');
    expect(isCloudEnabled()).toBe(true);
  });

  it('localhost 与 file:// 不启用云', () => {
    stubLocation('http:', 'localhost');
    expect(isCloudEnabled()).toBe(false);
    stubLocation('file:', '');
    expect(isCloudEnabled()).toBe(false);
  });

  it('node 环境（无 window）安全返回 false', () => {
    expect(isCloudEnabled()).toBe(false);
  });
});

describe('isOfflinePackage', () => {
  it('file: 协议判定为离线试玩包', () => {
    stubLocation('file:', '');
    expect(isOfflinePackage()).toBe(true);
  });

  it('http(s) 判定非离线包', () => {
    stubLocation('https:', 'shuangjie-guankou.app.workbuddy.host');
    expect(isOfflinePackage()).toBe(false);
    stubLocation('http:', 'localhost');
    expect(isOfflinePackage()).toBe(false);
  });

  it('node 环境（无 window）安全返回 false', () => {
    expect(isOfflinePackage()).toBe(false);
  });
});
