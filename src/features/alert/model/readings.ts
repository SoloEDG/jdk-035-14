import { cellKey, type Cell, type Direction } from "@/shared/grid";
import type { Footstep, GuardBelief, Level, SuspicionRoute } from "@/shared/world";
import { walkableDistance } from "@/features/map";
import { canSee } from "../lib/vision";
import { soundField } from "../lib/sound";
import { soundSourceCandidates } from "../lib/source";

interface Sensor {
  readonly id: string;
  readonly cell: Cell;
  readonly facing: Direction;
}

const decayPoints = 21;
const soundGainPerVolume = 8;
export const interceptThreshold = 100;
/** 一次连续移动最多跨过的可通行格数（疾跑步幅），超出则不可能是同一次移动 */
const maxStride = 2;

function clampScore(score: number) {
  return Math.max(0, Math.min(interceptThreshold, score));
}

/**
 * 视觉格与某个声响候选是否属于同一次移动：只有在声响发生前后存在
 * 一段连续可通行、且距离不超过单回合步幅的路径时才成立。
 * 隔墙相邻会被 walkableDistance 判为 Infinity 或绕远 > maxStride，从而不联动。
 */
function sameTargetWithinReach(level: Level, seen: Cell, candidates: readonly Cell[]) {
  return candidates.some((candidate) => walkableDistance(level, seen, candidate) <= maxStride);
}

function nearestCandidate(level: Level, from: Cell, candidates: readonly Cell[]): Cell {
  return candidates.reduce((best, candidate) =>
    walkableDistance(level, from, candidate) < walkableDistance(level, from, best) ? candidate : best);
}

function decayRoute(route: SuspicionRoute, turn: number): SuspicionRoute | null {
  const score = clampScore(route.score - decayPoints);
  if (score === 0) return null;
  return { ...route, score, updatedTurn: turn };
}

function decayOrKeep(route: SuspicionRoute, turn: number): SuspicionRoute | null {
  return route.updatedTurn === turn ? route : decayRoute(route, turn);
}

export function measure(level: Level, sensors: readonly Sensor[], trace: readonly Cell[],
  footsteps: readonly Footstep[], previous: readonly GuardBelief[], sightGain: number,
  turn: number): GuardBelief[] {
  const sounds = footsteps.map((step) => ({ step, field: soundField(level, step) }));

  return sensors.map((sensor) => {
    const prior = previous.find((belief) => belief.id === sensor.id) ?? null;

    let seen: Cell | undefined;
    for (const cell of trace) if (canSee(level, sensor.cell, sensor.facing, cell)) seen = cell;

    let heard = 0;
    for (const { field } of sounds) {
      const volume = field.get(cellKey(sensor.cell)) ?? 0;
      if (volume > heard) heard = volume;
    }

    let sight: SuspicionRoute | null = prior?.sight ?? null;
    let sound: SuspicionRoute | null = prior?.sound ?? null;

    if (seen) {
      // 新视觉线索优先更新能解释它的视觉路线
      sight = {
        kind: "sight",
        score: clampScore((sight?.score ?? 0) + sightGain),
        pin: seen,
        candidates: [seen],
        linkedTurn: sight?.linkedTurn ?? null,
        updatedTurn: turn
      };
    }

    if (heard > 0) {
      // 声响位置不明：反演候选格，绝不用玩家当前所在格补齐
      const candidates = soundSourceCandidates(level, sensor.cell, heard);
      // 新声响线索优先更新能解释它的声响路线
      sound = {
        kind: "sound",
        score: clampScore((sound?.score ?? 0) + heard * soundGainPerVolume),
        pin: nearestCandidate(level, sensor.cell, candidates),
        candidates,
        linkedTurn: sound?.linkedTurn ?? null,
        updatedTurn: turn
      };
    }

    // 同一回合并存视觉与声响：先保留两种归属，再判断能否算作同一目标。
    // 只有存在连续可通行、单回合可达的候选时才建立联动。
    if (seen && heard > 0 && sight && sound) {
      if (sameTargetWithinReach(level, seen, sound.candidates)) {
        sight = { ...sight, linkedTurn: turn };
        sound = { ...sound, linkedTurn: turn };
      } else {
        // 隔墙相邻等情形：明确解除先前的合并，回到两条相互竞争的路线
        sight = { ...sight, linkedTurn: null };
        sound = { ...sound, linkedTurn: null };
      }
    }

    sight = sight ? decayOrKeep(sight, turn) : null;
    sound = sound ? decayOrKeep(sound, turn) : null;

    return { id: sensor.id, sawPlayer: !!seen, heard, sight, sound };
  });
}

/** 任一守卫的任一条路线单独达到阈值即视为截获，绝不把两条路线的分相加 */
export function reachesThreshold(beliefs: readonly GuardBelief[]) {
  return beliefs.some((belief) =>
    (belief.sight?.score ?? 0) >= interceptThreshold || (belief.sound?.score ?? 0) >= interceptThreshold);
}

/** 全局暴露程度取所有路线中的最高分（用于顶部读数条） */
export function strongestExposure(beliefs: readonly GuardBelief[]) {
  return Math.max(0, ...beliefs.flatMap((belief) => [belief.sight?.score ?? 0, belief.sound?.score ?? 0]));
}

export function visibleCells(level: Level, sensors: readonly Sensor[]) {
  const visible = new Set<string>();
  level.tiles.forEach((_, index) => {
    const cell = { x: index % level.columns, y: Math.floor(index / level.columns) };
    if (sensors.some((sensor) => canSee(level, sensor.cell, sensor.facing, cell))) visible.add(cellKey(cell));
  });
  return visible;
}
