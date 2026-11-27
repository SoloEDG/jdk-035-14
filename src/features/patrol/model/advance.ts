import { cellKey, facingBetween, sameCell, type Direction } from "@/shared/grid";
import type { GuardBelief, Level, SuspicionRoute } from "@/shared/world";
import type { Guard } from "./guards";
import { nextStep } from "../lib/path";

const sweep: readonly Direction[] = ["north", "east", "south", "west"];

function advanceOne(level: Level, guard: Guard, occupied: Set<string>): Guard {
  if (guard.mode === "search") {
    const facing = sweep[(sweep.indexOf(guard.facing) + 1) % sweep.length];
    if (guard.searchLeft > 1) return { ...guard, facing, searchLeft: guard.searchLeft - 1 };
    return { ...guard, mode: "return", facing, target: null, pursue: null, searchLeft: 0 };
  }
  const patrolling = guard.mode === "patrol";
  const investigating = guard.mode === "investigate";
  const destination = (investigating ? guard.target : guard.route.points[guard.nextPoint]) ?? guard.cell;
  const cell = nextStep(level, guard.cell, destination, occupied);
  const facing = sameCell(guard.cell, cell) ? guard.facing : facingBetween(guard.cell, cell);
  if (!sameCell(cell, destination)) return { ...guard, cell, facing };
  if (investigating) return { ...guard, cell, facing, mode: "search", searchLeft: 2 };
  return { ...guard, cell, facing, mode: "patrol", nextPoint: (guard.nextPoint + 1) % guard.route.points.length,
    target: patrolling ? guard.target : null, pursue: patrolling ? guard.pursue : null };
}

export function advanceGuards(level: Level, guards: readonly Guard[]): Guard[] {
  const occupied = new Set(guards.map((guard) => cellKey(guard.cell)));
  return guards.map((guard) => {
    occupied.delete(cellKey(guard.cell));
    const moved = advanceOne(level, guard, occupied);
    occupied.add(cellKey(moved.cell));
    return moved;
  });
}

/**
 * 守卫依据两条相互竞争的怀疑路线选择巡查目的地：
 * 取分更高的那条路线（平分时视觉优先），只读该路线自身的分，
 * 绝不把视觉与声响两条路线的分相加。所追路线候选全部落空后撤离回岗。
 */
export function respondToBeliefs(guards: readonly Guard[], beliefs: readonly GuardBelief[]): Guard[] {
  return guards.map((guard) => {
    const belief = beliefs.find((entry) => entry.id === guard.route.id);
    if (!belief || guard.mode === "search") return guard;
    const { sight, sound } = belief;
    if (!sight && !sound) {
      return guard.mode === "investigate"
        ? { ...guard, mode: "return", target: null, pursue: null, searchLeft: 0 }
        : guard;
    }
    const chosen: SuspicionRoute = sight && (!sound || sight.score >= sound.score) ? sight : sound!;
    if (guard.mode === "investigate" && guard.pursue === chosen.kind
      && guard.target && sameCell(guard.target, chosen.pin)) return guard;
    return { ...guard, mode: "investigate", target: chosen.pin, pursue: chosen.kind, searchLeft: 0 };
  });
}
