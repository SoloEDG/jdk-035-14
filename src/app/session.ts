import { sameCell } from "@/shared/grid";
import type { Command, GuardBelief, RunEvent } from "@/shared/world";
import { archive } from "@/features/map";
import { createActor, resolveCommand, stances, type Actor } from "@/features/player";
import { advanceGuards, createGuards, respondToBeliefs, type Guard } from "@/features/patrol";
import { measure, reachesThreshold, reviseBeliefs, type BeliefRevision } from "@/features/alert";
import { describeTurn, initialEvent, markObjective, type Objective } from "@/features/mission";

export interface Session {
  readonly turn: number;
  readonly actor: Actor;
  readonly guards: readonly Guard[];
  readonly beliefs: readonly GuardBelief[];
  readonly objective: Objective;
  readonly log: readonly RunEvent[];
}

export function startSession(): Session {
  return {
    turn: 0,
    actor: createActor(archive.start),
    guards: createGuards(archive),
    beliefs: [],
    objective: { phase: "retrieve", securedAt: null },
    log: [initialEvent]
  };
}

export function applyCommand(session: Session, command: Command): Session {
  if (session.objective.phase === "escaped" || session.objective.phase === "caught") return session;
  const movement = resolveCommand(archive, session.actor, command, session.guards.map((guard) => guard.cell));
  if (!movement) return session;

  const turn = session.turn + 1;
  const contactBefore = session.guards.some((guard) => sameCell(guard.cell, movement.actor.cell));

  // 1. 守卫先沿当前怀疑路线巡查
  const moved = contactBefore ? session.guards : advanceGuards(archive, session.guards);

  // 2. 守卫抵达候选格证实为空：只剔除该处候选，并重评先前合并
  const revised = reviseBeliefs(archive, session.beliefs, moved);

  // 3. 本回合的视觉/声响感知，生成/更新两条相互竞争的怀疑路线
  const sensors = moved.map((guard) => ({ id: guard.route.id, cell: guard.cell, facing: guard.facing }));
  const trace = movement.crossed.length ? movement.crossed : [movement.actor.cell];
  const beliefs = measure(archive, sensors, trace, movement.footsteps, revised.beliefs,
    stances[movement.actor.stance].sightGain, turn);

  // 4. 守卫按最强路线选择巡查目的地（两条路线独立计分，不相加）
  const guards = respondToBeliefs(moved, beliefs);

  // 5. 任一条路线单独达到阈值才截获
  const caught = contactBefore || moved.some((guard) => sameCell(guard.cell, movement.actor.cell))
    || reachesThreshold(beliefs);
  const objective = markObjective(archive, session.objective, trace, caught, turn);

  const identified = guards
    .filter((guard, index) => guard.mode === "investigate" && moved[index].mode !== "investigate")
    .map((guard) => guard.route.id);
  const revisions: BeliefRevision[] = revised.revisions;
  const log = describeTurn({ turn, before: session.objective, after: objective, beliefs, identified, revisions });
  return { turn, actor: movement.actor, guards, beliefs, objective, log: [...session.log, ...log].slice(-24) };
}
