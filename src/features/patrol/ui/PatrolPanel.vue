<script setup lang="ts">
import { AudioLines, Eye, Navigation } from "lucide-vue-next";
import { cellLabel } from "@/shared/grid";
import type { RouteKind } from "@/shared/world";
import { modeLabels, type Guard } from "../model/guards";

defineProps<{ guards: readonly Guard[] }>();
const rotations = { north: -45, east: 45, south: 135, west: 225 };
const pursueLabels: Record<RouteKind, string> = { sight: "视觉", sound: "声响" };
</script>

<template>
  <section class="status-section patrol-section" aria-labelledby="patrol-heading">
    <h2 id="patrol-heading">守卫状态</h2>
    <ul class="guard-list">
      <li v-for="guard in guards" :key="guard.route.id">
        <span class="guard-id">{{ guard.route.id }}</span>
        <span class="guard-name">
          {{ guard.route.label }}
          <small v-if="guard.mode === 'investigate' && guard.pursue && guard.target" class="pursue-line">
            <component :is="guard.pursue === 'sight' ? Eye : AudioLines" :size="11" />
            追{{ pursueLabels[guard.pursue] }}路线 → {{ cellLabel(guard.target) }}
          </small>
        </span>
        <span class="guard-mode" :class="guard.mode"><Navigation :style="{ transform: `rotate(${rotations[guard.facing]}deg)` }" :size="12" />{{ modeLabels[guard.mode] }}</span>
      </li>
    </ul>
  </section>
</template>
