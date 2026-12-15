<script setup lang="ts">
import { BLOCK_WIDTHS, SEAT_LEVELS, SEAT_ROWS, formatSeat, rowBlocks, seatLevel } from '~~/shared/utils/seats'

const props = defineProps<{ counts: Record<string, number>; favorite?: string | null }>()

// Satu hue ungu, gelap ke terang (kecerahan naik rata ~0.12 OKLCH L per tingkat)
const HEAT = ['#3b2f63', '#5a45a0', '#7f64d2', '#a68cf1', '#cfbefc']

// Kolom: label baris, lalu 4 blok dipisah lorong (sesuai denah theater)
const gridTemplate = `1.25rem ${BLOCK_WIDTHS.map((w) => `repeat(${w}, minmax(0, 1fr))`).join(' 0.8fr ')}`

const rows = SEAT_ROWS.map((row) => ({ row, blocks: rowBlocks(row) }))
const max = computed(() => Math.max(0, ...Object.values(props.counts)))
const active = ref<string | null>(null)
const shownSeat = computed(() => active.value ?? props.favorite ?? null)

function countOf(code: string) {
  return props.counts[code] ?? 0
}

function levelOf(code: string) {
  return seatLevel(countOf(code), max.value)
}
</script>

<template>
  <div>
    <div class="mx-auto h-1.5 w-3/4 rounded-full bg-gradient-to-r from-theater-line-strong via-theater-accent to-theater-line-strong opacity-70" />
    <p class="mb-5 mt-2 text-center text-[10px] font-medium uppercase tracking-[0.35em] text-theater-muted">
      Panggung
    </p>

    <div class="grid gap-[2px] sm:gap-1" :style="{ gridTemplateColumns: gridTemplate }" @mouseleave="active = null">
      <template v-for="r in rows" :key="r.row">
        <span class="self-center text-[10px] font-medium text-theater-muted sm:text-xs">{{ r.row }}</span>
        <template v-for="(block, b) in r.blocks" :key="`${r.row}-${b}`">
          <span v-if="b > 0" />
          <template v-for="(n, i) in block" :key="`${r.row}-${b}-${i}`">
            <span v-if="n === null" />
            <button
              v-else
              type="button"
              class="flex aspect-square items-center justify-center rounded-[3px] text-[9px] font-medium tabular-nums transition focus:outline-none sm:rounded sm:text-[10px]"
              :class="[
                levelOf(`${r.row}${n}`) === 0 && 'border border-theater-line bg-theater-bg text-theater-muted/70',
                levelOf(`${r.row}${n}`) >= 1 && levelOf(`${r.row}${n}`) <= 2 && 'text-theater-text',
                levelOf(`${r.row}${n}`) >= 3 && 'text-theater-bg',
                favorite === `${r.row}${n}` && 'outline-2 outline-offset-1 outline-theater-highlight',
                active === `${r.row}${n}` && 'ring-2 ring-theater-text ring-offset-1 ring-offset-theater-surface'
              ]"
              :style="levelOf(`${r.row}${n}`) ? { backgroundColor: HEAT[levelOf(`${r.row}${n}`) - 1] } : undefined"
              :aria-label="`Kursi ${r.row}-${n}: ${countOf(`${r.row}${n}`)} kali`"
              :title="`${r.row}-${n} · ${countOf(`${r.row}${n}`)}×`"
              @mouseenter="active = `${r.row}${n}`"
              @focus="active = `${r.row}${n}`"
              @click="active = `${r.row}${n}`"
            >
              <span class="hidden md:inline">{{ n }}</span>
            </button>
          </template>
        </template>
      </template>
    </div>

    <div class="mt-5 flex flex-wrap items-end justify-between gap-4">
      <div class="min-h-[2.75rem]" aria-live="polite">
        <template v-if="shownSeat">
          <p class="text-xs text-theater-muted">{{ active ? 'Kursi' : 'Kursi favorit' }}</p>
          <p class="mt-0.5 flex items-baseline gap-2">
            <span class="font-mono text-xl font-semibold">{{ formatSeat(shownSeat) }}</span>
            <span class="text-sm text-theater-muted">
              {{ countOf(shownSeat) ? `${countOf(shownSeat)}× ditonton dari sini` : 'belum pernah' }}
            </span>
          </p>
        </template>
        <p v-else class="text-sm text-theater-muted">Belum ada kursi tercatat untuk periode ini.</p>
      </div>

      <div class="flex items-center gap-3 text-[11px] text-theater-muted">
        <span class="flex items-center gap-1.5">
          <span class="inline-block h-3 w-3 rounded-[3px] border border-theater-line bg-theater-bg" />
          Belum
        </span>
        <span v-if="max" class="flex items-center gap-1.5">
          <span class="tabular-nums">1×</span>
          <span class="flex gap-[2px]">
            <span
              v-for="level in SEAT_LEVELS"
              :key="level"
              class="inline-block h-3 w-3 rounded-[3px]"
              :style="{ backgroundColor: HEAT[level - 1] }"
            />
          </span>
          <span class="tabular-nums">{{ max }}×</span>
        </span>
        <span v-if="favorite" class="flex items-center gap-1.5">
          <span class="inline-block h-3 w-3 rounded-[3px] outline-2 outline-offset-1 outline-theater-highlight" />
          Favorit
        </span>
      </div>
    </div>
  </div>
</template>
