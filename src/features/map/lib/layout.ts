import { addCell, cellKey, directions, type Cell } from "@/shared/grid";
import type { Level } from "@/shared/world";
import { terrainRules } from "../model/terrain";

export function terrainAt(level: Level, cell: Cell) {
  if (cell.x < 0 || cell.y < 0 || cell.x >= level.columns || cell.y >= level.rows) return "wall";
  return level.tiles[cell.y * level.columns + cell.x] ?? "wall";
}

export function isWalkable(level: Level, cell: Cell) {
  return terrainRules[terrainAt(level, cell)].passable;
}

export function neighbors(level: Level, cell: Cell) {
  return Object.values(directions)
    .map((direction) => addCell(cell, direction))
    .filter((candidate) => isWalkable(level, candidate));
}

/**
 * 两格之间沿可通行地砖的最短步数（4 邻接）。
 * 不存在连续可通行路径（例如只隔墙相邻、需绕远）时返回 Infinity。
 * 用于判断“声响与视觉是否属于同一次移动”，隔墙相邻不会被算作同一目标。
 */
export function walkableDistance(level: Level, from: Cell, to: Cell): number {
  if (from.x === to.x && from.y === to.y) return 0;
  const visited = new Map<string, number>([[cellKey(from), 0]]);
  const queue: Cell[] = [from];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const distance = visited.get(cellKey(current)) ?? 0;
    for (const neighbor of neighbors(level, current)) {
      const key = cellKey(neighbor);
      if (visited.has(key)) continue;
      visited.set(key, distance + 1);
      if (neighbor.x === to.x && neighbor.y === to.y) return distance + 1;
      queue.push(neighbor);
    }
  }
  return Infinity;
}
