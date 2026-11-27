<script setup lang="ts">
import { AudioLines, Eye, EyeOff, Link2, MapPin } from "lucide-vue-next";
import { computed } from "vue";
import { cellLabel } from "@/shared/grid";
import type { GuardBelief, SuspicionRoute } from "@/shared/world";
import { interceptThreshold, strongestExposure } from "../model/readings";

const props = defineProps<{ beliefs: readonly GuardBelief[] }>();
const exposure = computed(() => strongestExposure(props.beliefs));
const sight = computed(() => props.beliefs.some((belief) => belief.sawPlayer));
const sound = computed(() => Math.max(0, ...props.beliefs.map((belief) => belief.heard)));

function routeClass(route: SuspicionRoute | null) {
  if (!route) return "idle";
  if (route.score >= 65) return "hot";
  if (route.score > 0) return "warm";
  return "idle";
}
</script>

<template>
  <section class="status-section alert-section" aria-labelledby="alert-heading">
    <div class="section-heading"><h2 id="alert-heading">暴露程度</h2><span class="stat-value" data-exposure>{{ exposure }}<small>%</small></span></div>
    <div class="exposure-track" role="progressbar" aria-label="暴露程度（取各路线最高分，不合并相加）" :aria-valuenow="exposure" :class="{ danger: exposure >= 65 }">
      <div :style="{ width: `${exposure}%` }" />
    </div>
    <div class="sensor-lines">
      <span :class="{ active: sight }"><component :is="sight ? Eye : EyeOff" :size="15" />{{ sight ? '进入视野' : '视线未接触' }}</span>
      <span :class="{ active: sound > 0 }"><AudioLines :size="16" />{{ sound > 0 ? `脚步已被听见 · 音量 ${sound}` : '脚步未被听见' }}</span>
    </div>

    <ul class="belief-list">
      <li v-for="belief in beliefs" :key="belief.id" class="belief-card">
        <header><span class="belief-guard">{{ belief.id }}</span>
          <span v-if="belief.sight?.linkedTurn !== null && belief.sound?.linkedTurn !== null" class="link-badge"><Link2 :size="12" />同一目标</span>
          <span v-else-if="belief.sight || belief.sound" class="link-badge split">双路线竞争</span>
        </header>

        <div class="route-row" :class="routeClass(belief.sight)">
          <Eye :size="14" />
          <div class="route-body">
            <div class="route-meta"><b>视觉路线</b>
              <span v-if="belief.sight" class="route-pin"><MapPin :size="11" />{{ cellLabel(belief.sight.pin) }}</span></div>
            <div class="route-track"><div :style="{ width: `${belief.sight?.score ?? 0}%` }" /></div>
          </div>
          <span class="route-score">{{ belief.sight?.score ?? 0 }}</span>
        </div>

        <div class="route-row" :class="routeClass(belief.sound)">
          <AudioLines :size="14" />
          <div class="route-body">
            <div class="route-meta"><b>声响路线</b>
              <span v-if="belief.sound" class="candidate-count">{{ belief.sound.candidates.length }} 个候选格</span></div>
            <div class="route-track"><div :style="{ width: `${belief.sound?.score ?? 0}%` }" /></div>
            <div v-if="belief.sound" class="candidate-cells">
              <span v-for="cell in belief.sound.candidates" :key="`${cell.x},${cell.y}`">{{ cellLabel(cell) }}</span>
            </div>
          </div>
          <span class="route-score">{{ belief.sound?.score ?? 0 }}</span>
        </div>
        <p class="threshold-note">任一路线单独达 {{ interceptThreshold }} 分才截获，两条分不合并</p>
      </li>
    </ul>
  </section>
</template>
