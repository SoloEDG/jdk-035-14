import { cellLabel } from "@/shared/grid";
import type { GuardBelief, RunEvent, RouteKind } from "@/shared/world";
import type { Objective } from "./objective";
import type { BeliefRevision } from "@/features/alert";

interface Report {
  turn: number;
  before: Objective;
  after: Objective;
  beliefs: readonly GuardBelief[];
  identified: readonly string[];
  revisions: readonly BeliefRevision[];
}

export const initialEvent: RunEvent = { turn: 0, tone: "neutral", text: "已进入静默档案馆" };

const routeLabels: Record<RouteKind, string> = { sight: "视觉", sound: "声响" };

export function describeTurn({ turn, before, after, beliefs, identified, revisions }: Report): RunEvent[] {
  const entries: RunEvent[] = [];
  if (before.securedAt === null && after.securedAt !== null) entries.push({ turn, tone: "objective", text: "已取得档案核心" });
  if (after.phase === "caught") entries.push({ turn, tone: "alert", text: "玩家已被截获" });
  if (after.phase === "escaped") entries.push({ turn, tone: "objective", text: "档案核心已撤离" });

  for (const id of identified) {
    const belief = beliefs.find((entry) => entry.id === id);
    if (!belief) continue;
    const parts: string[] = [];
    if (belief.sight) parts.push(`视觉路线 ${belief.sight.score} 分`);
    if (belief.sound) parts.push(`声响路线 ${belief.sound.score} 分 · 候选 ${belief.sound.candidates.length} 格`);
    entries.push({ turn, tone: "alert", text: `守卫 ${id} 转入调查（${parts.join(" / ")}）` });
  }

  for (const revision of revisions) {
    for (const kind of revision.dropped) {
      entries.push({
        turn,
        tone: "neutral",
        text: `守卫 ${revision.guardId} 搜过 ${cellLabel(revision.cell)} 未见目标，撤销${routeLabels[kind]}怀疑路线`
      });
    }
    if (revision.unlinked) {
      entries.push({
        turn,
        tone: "neutral",
        text: `守卫 ${revision.guardId} 重新评估：视觉与声响不再合并为同一目标`
      });
    }
  }
  return entries;
}
