import { cellKey, type Cell } from "@/shared/grid";
import type { Level } from "@/shared/world";
import { neighbors, terrainAt, terrainRules } from "@/features/map";

/**
 * 玩家脚步可能产生的原始音量区间（见 stances.volume 与地形 noise 的组合）。
 * 反演候选声源时，反推出的原始音量必须落在此区间内才算可信来源。
 */
export const minSourceVolume = 1;
export const maxSourceVolume = 7;

/**
 * 守卫在 listener 格只听到 heard 音量、并不知道发声位置。
 * 沿可通行地砖做与 soundField 对称的反演：对每个可通行格 c，
 * cost(c) 是从 c 传播到 listener 的累计衰减，则 c 作为声源的原始音量
 * 应为 heard + cost(c)。该值落在可信区间内时，c 即为候选声源。
 *
 * 关键点：完全不参考玩家所在格；隔墙相邻的声源没有连续可通行路径，
 * 不会因“离得近”而被当成同一处声音。
 */
export function soundSourceCandidates(level: Level, listener: Cell, heard: number): Cell[] {
  const cost = new Map<string, number>([[cellKey(listener), 0]]);
  const queue: Cell[] = [listener];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const currentCost = cost.get(cellKey(current)) ?? 0;
    for (const neighbor of neighbors(level, current)) {
      const nextCost = currentCost + terrainRules[terrainAt(level, neighbor)].dampening;
      const key = cellKey(neighbor);
      if (nextCost >= (cost.get(key) ?? Infinity)) continue;
      cost.set(key, nextCost);
      queue.push(neighbor);
    }
  }

  const candidates: Cell[] = [];
  for (const [key, pathCost] of cost) {
    const [x, y] = key.split(",").map(Number);
    const sourceVolume = heard + pathCost;
    if (sourceVolume >= minSourceVolume && sourceVolume <= maxSourceVolume) {
      candidates.push({ x, y });
    }
  }
  return candidates;
}
