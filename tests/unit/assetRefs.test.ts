/**
 * assetRefs.test.ts —— 资源引用完整性防回归（2026-09-14 体验打磨）
 *
 * 背景：scenes.ts 曾长期存在 13 个角色图文件名映射错误（接线即 404）。
 * 本测试遍历全部前端资源引用，断言文件真实存在于 public/ 下。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  CHARACTER_VISUALS,
  CP_BEAT_IMAGES,
  CP_CHARACTER_MAP,
  SCENE_VISUALS,
} from '../../src/presentation/scenes';
import { endingImageSrc } from '../../src/presentation/components/EndingVisual';
import { loadContent } from '../../src/content/loader';
import type { EndingId } from '../../src/core/types';

const PUBLIC_DIR = path.resolve(__dirname, '../../public');

/** 去掉 BASE_URL 前缀，转为 public/ 下的相对路径 */
function toPublicPath(assetPath: string): string {
  return assetPath.replace(/^\.?\//, '').replace(/^\//, '');
}

describe('资源引用完整性', () => {
  it('所有场景背景图存在于 public/', () => {
    const missing: string[] = [];
    for (const scene of Object.values(SCENE_VISUALS)) {
      if (scene.backgroundImage && !fs.existsSync(path.join(PUBLIC_DIR, toPublicPath(scene.backgroundImage)))) {
        missing.push(`${scene.sceneId} -> ${scene.backgroundImage}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('所有角色表情图存在于 public/', () => {
    const missing: string[] = [];
    for (const character of Object.values(CHARACTER_VISUALS)) {
      for (const [expression, p] of Object.entries(character.expressions)) {
        if (!fs.existsSync(path.join(PUBLIC_DIR, toPublicPath(p)))) {
          missing.push(`${character.characterId}.${expression} -> ${p}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('六个结局插画存在于 public/', () => {
    const endings: EndingId[] = ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'];
    const missing = endings.filter(
      (id) => !fs.existsSync(path.join(PUBLIC_DIR, toPublicPath(endingImageSrc(id)))),
    );
    expect(missing).toEqual([]);
  });

  it('选项后果图全部存在（每 CP × 选项档位）', () => {
    const content = loadContent();
    const missing: string[] = [];
    for (const ch of content.chapters) {
      for (const cp of ch.choicePoints) {
        const types = new Set<string>();
        // 顶层 + 变体选项集的档位全集（结局页 reveal 用得到，后果图按档位共享）
        for (const o of cp.options) types.add(o.type);
        for (const v of Object.values(cp.variants ?? {})) {
          for (const o of v.options) types.add(o.type);
        }
        for (const type of types) {
          const p = `assets/outcomes/${cp.id}-${type}.webp`;
          if (!fs.existsSync(path.join(PUBLIC_DIR, p))) missing.push(p);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('CP 关键帧图片全部存在于 public/ 且覆盖全部 36 CP', () => {
    const missing: string[] = [];
    for (const [cpId, frames] of Object.entries(CP_BEAT_IMAGES)) {
      for (const p of frames) {
        if (!fs.existsSync(path.join(PUBLIC_DIR, toPublicPath(p)))) {
          missing.push(`${cpId} -> ${p}`);
        }
      }
    }
    expect(missing).toEqual([]);

    // 全覆盖：内容层每个 CP 都有关键帧
    const content = loadContent();
    const allCpIds = content.chapters.flatMap((c) => c.choicePoints.map((cp) => cp.id));
    const uncovered = allCpIds.filter((id) => !CP_BEAT_IMAGES[id]);
    expect(uncovered).toEqual([]);
  });

  it('CP 角色映射引用的角色均存在且覆盖全部 36 个 CP', () => {
    const content = loadContent();
    const allCpIds = content.chapters.flatMap((c) => c.choicePoints.map((cp) => cp.id));

    for (const cue of Object.values(CP_CHARACTER_MAP)) {
      expect(CHARACTER_VISUALS[cue.characterId]).toBeDefined();
    }
    const unmapped = allCpIds.filter((id) => !CP_CHARACTER_MAP[id]);
    expect(unmapped).toEqual([]);
  });
});
