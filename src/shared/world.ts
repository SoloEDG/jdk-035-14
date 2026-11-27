import type { Cell, Direction } from "./grid";

export type Terrain = "floor" | "wall" | "shelf" | "metal" | "mat";

export interface GuardRoute {
  readonly id: string;
  readonly label: string;
  readonly facing: Direction;
  readonly points: readonly Cell[];
}

export interface Level {
  readonly name: string;
  readonly columns: number;
  readonly rows: number;
  readonly tiles: readonly Terrain[];
  readonly start: Cell;
  readonly objective: Cell;
  readonly exit: Cell;
  readonly routes: readonly GuardRoute[];
}

export type Stance = "crouch" | "walk" | "dash";
export type Command = { type: "move"; direction: Direction } | { type: "wait" };
export type GuardMode = "patrol" | "investigate" | "search" | "return";
export type RouteKind = "sight" | "sound";

export interface Footstep {
  readonly cell: Cell;
  readonly volume: number;
}

/**
 * 一条相互竞争的怀疑路线。视觉路线与声响路线各自独立累积怀疑分，
 * 任何一条单独达到阈值才可截获，两条的分绝不无条件相加。
 */
export interface SuspicionRoute {
  readonly kind: RouteKind;
  /** 独立累积的怀疑分 0..100 */
  readonly score: number;
  /** 当前最优先核查的位置：视觉为目击格，声响为最接近守卫的候选声源 */
  readonly pin: Cell;
  /** 该路线仍成立的候选位置；视觉路线只有目击格，声响路线为反演出的若干格 */
  readonly candidates: readonly Cell[];
  /** 最近一次与另一模态建立“同一目标”联动的回合，未联动则为 null */
  readonly linkedTurn: number | null;
  readonly updatedTurn: number;
}

export interface GuardBelief {
  readonly id: string;
  readonly sawPlayer: boolean;
  /** 本回合在守卫所在格听到的最大音量，0 表示未听见 */
  readonly heard: number;
  readonly sight: SuspicionRoute | null;
  readonly sound: SuspicionRoute | null;
}

export type MissionPhase = "retrieve" | "extract" | "escaped" | "caught";

export interface RunEvent {
  readonly turn: number;
  readonly tone: "neutral" | "alert" | "objective";
  readonly text: string;
}
