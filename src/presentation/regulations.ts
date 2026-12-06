// src/presentation/regulations.ts
// 法规索引（表现层读取，设计 §5.3「党纪法规对照」+ 美术 §4.4）。
//
// 只读聚合 content/v1.2/regulations.json（与 src/content/loader.ts 同一 import.meta.glob
// 构建期静态聚合方案，浏览器零 node:* 依赖，vitest 下同样可用）。
// 仅取展示字段（名称/条款/要点），不解析条款含义、不改写内容数据。
import type { RegulationEntry } from './types';

/** regulations.json 中单条原始结构（仅取需要的字段） */
interface RawRegulation {
  id: string;
  name: string;
  article: string;
  clauseTitle: string;
  linkedChoicePoints?: string[];
  applicableOutcome?: string;
  verifyStatus?: string;
  source: string;
  legacyIds?: string[];
}

interface RawRegulationsFile {
  regulations: RawRegulation[];
  sources: Record<string, string>;
}

// 构建期急切聚合（与 loader.ts 同模式）。键为相对路径，值即 JSON 默认导出。
const regulationModules = import.meta.glob('../../content/v3/regulations.json', {
  eager: true,
  import: 'default',
}) as Record<string, RawRegulationsFile>;

/** id → 法规条目 索引（构建期一次性建立） */
function buildRegulationIndex(): Record<string, RegulationEntry> {
  const index: Record<string, RegulationEntry> = {};
  for (const key of Object.keys(regulationModules)) {
    const file = regulationModules[key];
    if (!file?.regulations) continue;
    for (const r of file.regulations) {
      if (!r?.id) continue;
      index[r.id] = {
        id: r.id,
        name: r.name ?? '《中国共产党纪律处分条例》（2023年修订，2024年施行）',
        article: r.article,
        clauseTitle: r.clauseTitle,
        applicableOutcome: r.applicableOutcome,
        verifyStatus: '已对照公开原文（2026-09-22）',
        sourceUrl: file.sources[r.source],
      };
    }
  }
  return index;
}

/** 全部法规索引（id → 条目） */
export const REGULATION_INDEX: Record<string, RegulationEntry> = buildRegulationIndex();

/**
 * 将法规 id 列表解析为条目明细（去重、排序、跳过未知 id）。
 * @param ids 法规 id 列表（如 ['R-DS-33', 'R-XF-133-1']）
 * @returns 解析到的法规条目（按 id 升序；未知 id 自动忽略）
 */
export function resolveRegulationRefs(ids: string[]): RegulationEntry[] {
  const seen = new Set<string>();
  const out: RegulationEntry[] = [];
  for (const id of [...ids].sort()) {
    const canonicalId = Object.values(regulationModules).flatMap(f => f.regulations)
      .find(r => r.legacyIds?.includes(id))?.id ?? id;
    if (seen.has(canonicalId)) continue;
    const entry = REGULATION_INDEX[canonicalId];
    if (!entry) continue;
    seen.add(canonicalId);
    out.push(entry);
  }
  return out;
}
