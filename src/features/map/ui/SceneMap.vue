<script setup lang="ts">
import { computed } from "vue";
import { ChevronUp, Cpu, Flag, Radio, ScanLine } from "lucide-vue-next";
import { cellKey, sameCell, type Cell, type Direction } from "@/shared/grid";
import type { GuardBelief, GuardMode, Level } from "@/shared/world";

const props = defineProps<{
  level: Level;
  player: { cell: Cell; facing: Direction };
  guards: readonly { id: string; cell: Cell; facing: Direction; mode: GuardMode; target: Cell | null }[];
  beliefs: readonly GuardBelief[];
  visibility: Set<string>;
  secured: boolean;
}>();

const facingAngle: Record<Direction, number> = { north: 0, east: 90, south: 180, west: 270 };

const soundCandidates = computed(() => {
  const map = new Map<string, { linked: boolean }>();
  for (const belief of props.beliefs) {
    if (!belief.sound) continue;
    const linked = belief.sound.linkedTurn !== null;
    for (const cell of belief.sound.candidates) map.set(cellKey(cell), { linked });
  }
  return map;
});

const cells = computed(() => props.level.tiles.map((tile, i) => {
  const cell = { x: i % props.level.columns, y: Math.floor(i / props.level.columns) };
  const key = cellKey(cell);
  const candidate = soundCandidates.value.get(key);
  const pinBelief = props.beliefs.find((belief) => belief.sight?.pin && sameCell(belief.sight.pin, cell));
  return {
    key, tile, guard: props.guards.find((guard) => sameCell(guard.cell, cell)),
    signal: props.guards.some((guard) => guard.target && sameCell(guard.target, cell)),
    visible: props.visibility.has(key),
    soundCandidate: !!candidate,
    linkedCandidate: candidate?.linked ?? false,
    sightPin: !!pinBelief,
    linkedSight: (pinBelief?.sight?.linkedTurn ?? null) !== null,
    player: sameCell(props.player.cell, cell),
    objective: !props.secured && sameCell(props.level.objective, cell),
    exit: sameCell(props.level.exit, cell)
  };
}));
</script>

<template>
  <div class="map-frame">
    <div class="map-ruler map-ruler-x" aria-hidden="true">
      <span v-for="column in level.columns" :key="column">{{ String(column).padStart(2, '0') }}</span>
    </div>
    <div class="map-ruler map-ruler-y" aria-hidden="true">
      <span v-for="row in level.rows" :key="row">{{ String.fromCharCode(64 + row) }}</span>
    </div>
    <div class="map-grid" :style="{ '--columns': level.columns }" role="img" :aria-label="`行动地图，玩家位于 ${String.fromCharCode(65 + player.cell.y)}${player.cell.x + 1}`">
      <div v-for="cell in cells" :key="cell.key" class="tile" :class="[cell.tile, {
          'in-sight': cell.visible,
          'sound-candidate': cell.soundCandidate,
          'linked-candidate': cell.linkedCandidate,
          'sight-pin': cell.sightPin,
          'linked-pin': cell.linkedSight
        }]"
        :data-cell="cell.key" :data-terrain="cell.tile" :data-visible="cell.visible || undefined">
        <i v-if="cell.tile === 'shelf'" class="shelf-lines" aria-hidden="true" />
        <ScanLine v-if="cell.exit" class="tile-icon exit-marker" :class="{ ready: secured }" />
        <Flag v-if="cell.exit" class="tile-icon exit-flag" :class="{ ready: secured }" />
        <Cpu v-if="cell.objective" class="tile-icon objective-marker" />
        <i v-if="cell.soundCandidate" class="candidate-dot" aria-hidden="true" />
        <Radio v-if="cell.signal" class="tile-icon clue-marker" />
        <Radio v-else-if="cell.sightPin" class="tile-icon sight-marker" :class="{ linked: cell.linkedSight }" />
        <div v-if="cell.guard" class="unit guard" :class="cell.guard.mode" :data-guard="cell.guard.id"
          :style="{ '--facing': `${facingAngle[cell.guard.facing]}deg` }">
          <ChevronUp class="indicator" aria-hidden="true" /><span>{{ cell.guard.id }}</span>
        </div>
        <div v-if="cell.player" class="unit player" :style="{ '--facing': `${facingAngle[player.facing]}deg` }" data-player>
          <ChevronUp class="indicator" aria-hidden="true" /><span />
        </div>
      </div>
    </div>
  </div>
</template>
