<script setup lang="ts">
import { BLOCK_WIDTHS, SEAT_ROWS, rowBlocks, seatLevel } from '~~/shared/utils/seats'

// Peta kursi statis (tanpa interaksi) untuk layar cerita recap
const props = defineProps<{ counts: Record<string, number>; favorite?: string | null }>()

const rows = SEAT_ROWS.map((row) => ({ row, blocks: rowBlocks(row) }))
const template = BLOCK_WIDTHS.map((w) => `repeat(${w}, minmax(0, 1fr))`).join(' 0.8fr ')
const max = computed(() => Math.max(0, ...Object.values(props.counts)))

function fillOf(code: string) {
  const level = seatLevel(props.counts[code] ?? 0, max.value)
  return level ? HEAT_COLORS[level - 1] : THEATER_COLORS.line
}
</script>

<template>
  <div aria-hidden="true">
    <div class="mx-auto mb-3 h-1 w-2/3 rounded-full bg-theater-line-strong" />
    <div class="grid gap-[2px]" :style="{ gridTemplateColumns: template }">
      <template v-for="r in rows" :key="r.row">
        <template v-for="(block, b) in r.blocks" :key="`${r.row}-${b}`">
          <span v-if="b > 0" />
          <span
            v-for="(n, i) in block"
            :key="`${r.row}-${b}-${i}`"
            class="aspect-square rounded-[2px]"
            :class="favorite === `${r.row}${n}` && 'outline-2 outline-offset-1 outline-theater-highlight'"
            :style="n === null ? undefined : { backgroundColor: fillOf(`${r.row}${n}`) }"
          />
        </template>
      </template>
    </div>
  </div>
</template>
