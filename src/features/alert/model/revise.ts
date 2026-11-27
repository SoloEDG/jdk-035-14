import { sameCell, type Cell } from "@/shared/grid";
import type { GuardBelief, Level, SuspicionRoute } from "@/shared/world";
import { isWalkable } from "@/features/map";

export interface BeliefRevision {
  readonly guardId: string;
  /** 被证实为空的格子 */
  readonly cell: Cell;
  /** 因此被剔除的路线类型；路线候选全部落空则该路线被撤销 */
  readonly dropped: ("sight" | "sound")[];
  /** 是否解除了先前“视觉=声响同一目标”的合并 */
  readonly unlinked: boolean;
}

function withoutCandidate(route: SuspicionRoute, empty: Cell, level: Level): SuspicionRoute | null {
  if (!route.candidates.some((candidate) => sameCell(candidate, empty))) return route;
  // 只剔除“在这个被搜过的格子里本应能出现”的候选，其余候选原样保留
  const candidates = route.candidates.filter((candidate) => !sameCell(candidate, empty));
  if (!candidates.length) return null;
  const pin = candidates.some((candidate) => sameCell(candidate, route.pin))
    ? route.pin
    : candidates.find((candidate) => isWalkable(level, candidate)) ?? candidates[0];
  return { ...route, candidates, pin };
}

/**
 * 守卫走到一处并证实为空：只剔除在那里本应能出现的候选，
 * 再重新评估先前建立的视觉/声响合并。任一路线候选耗尽即撤销该路线，
 * 两条路线始终独立计分，不会因为一条落空就把怀疑转嫁给另一条。
 */
export function reviseBeliefs(level: Level, beliefs: readonly GuardBelief[],
  guards: readonly { route: { id: string }; cell: Cell }[]): { beliefs: GuardBelief[]; revisions: BeliefRevision[] } {
  const nextBeliefs: GuardBelief[] = [];
  const revisions: BeliefRevision[] = [];

  for (const belief of beliefs) {
    const guard = guards.find((entry) => entry.route.id === belief.id);
    if (!guard) {
      nextBeliefs.push(belief);
      continue;
    }
    const empty = guard.cell;
    const atSight = belief.sight?.candidates.some((candidate) => sameCell(candidate, empty)) ?? false;
    const atSound = belief.sound?.candidates.some((candidate) => sameCell(candidate, empty)) ?? false;
    if (!atSight && !atSound) {
      nextBeliefs.push(belief);
      continue;
    }

    const sight = belief.sight ? withoutCandidate(belief.sight, empty, level) : null;
    const sound = belief.sound ? withoutCandidate(belief.sound, empty, level) : null;

    // 重新评估先前合并：只要其中一条路线已被证伪，联动即不再成立
    const wasLinked = (belief.sight?.linkedTurn ?? null) !== null || (belief.sound?.linkedTurn ?? null) !== null;
    const unlinked = wasLinked && (!sight || !sound);
    nextBeliefs.push({
      ...belief,
      sight: sight && unlinked ? { ...sight, linkedTurn: null } : sight,
      sound: sound && unlinked ? { ...sound, linkedTurn: null } : sound
    });
    revisions.push({
      guardId: belief.id,
      cell: empty,
      dropped: [
        ...(atSight && !sight ? ["sight" as const] : []),
        ...(atSound && !sound ? ["sound" as const] : [])
      ],
      unlinked
    });
  }

  return { beliefs: nextBeliefs, revisions };
}
