<script setup lang="ts">
import {
  BLOCK_WIDTHS,
  SEAT_LEVELS,
  SEAT_ROWS,
  SEAT_ZONES,
  TOTAL_SEATS,
  type SeatRow,
  allSeatCodes,
  formatSeat,
  rowBlocks,
  seatLevel,
  seatZone
} from '~~/shared/utils/seats'

const props = defineProps<{
  counts: Record<string, number>
  favorite?: string | null
  // Kursi yang pernah diduduki untuk mode "belum pernah" (sepanjang waktu); default: kursi di counts
  seen?: string[]
  seenLabel?: string
}>()

// Kolom: label baris, lalu 4 blok dipisah lorong (sesuai denah theater)
const gridTemplate = `1.25rem ${BLOCK_WIDTHS.map((w) => `repeat(${w}, minmax(0, 1fr))`).join(' 0.8fr ')}`

const rows = SEAT_ROWS.map((row) => ({ row, blocks: rowBlocks(row) }))
const mode = ref<'heat' | 'unseen'>('heat')
const max = computed(() => Math.max(0, ...Object.values(props.counts)))
const active = ref<string | null>(null)
const shownSeat = computed(() => active.value ?? (mode.value === 'heat' ? (props.favorite ?? null) : null))

const seenSet = computed(() => new Set(props.seen ?? Object.keys(props.counts)))

const unseenByZone = computed(() => {
  const counts = SEAT_ZONES.map(() => 0)
  for (const code of allSeatCodes()) {
    if (!seenSet.value.has(code)) counts[seatZone(code[0] as SeatRow)] += 1
  }
  return counts
})
const unseenTotal = computed(() => TOTAL_SEATS - seenSet.value.size)

function countOf(code: string) {
  return props.counts[code] ?? 0
}

function levelOf(code: string) {
  return seatLevel(countOf(code), max.value)
}

function cellClass(code: string) {
  const level = levelOf(code)
  const classes: (string | false)[] = [active.value === code && 'ring-2 ring-theater-text ring-offset-1 ring-offset-theater-surface']
  if (mode.value === 'unseen') {
    classes.push(
      seenSet.value.has(code)
        ? 'bg-theater-line/50 text-theater-muted/40'
        : 'border border-theater-accent/70 bg-theater-accent/15 text-theater-text'
    )
    return classes
  }
  classes.push(
    level === 0 && 'border border-theater-line bg-theater-bg text-theater-muted/70',
    level >= 1 && level <= 2 && 'text-theater-text',
    level >= 3 && 'text-theater-bg',
    props.favorite === code && 'outline-2 outline-offset-1 outline-theater-highlight'
  )
  return classes
}

function cellStyle(code: string) {
  const level = levelOf(code)
  return mode.value === 'heat' && level ? { backgroundColor: HEAT_COLORS[level - 1] } : undefined
}
</script>

<template>
  <div>
    <div class="mb-5 flex justify-end">
      <div class="inline-flex rounded-lg border border-theater-line p-0.5 text-xs" role="group" aria-label="Tampilan peta">
        <button
          type="button"
          class="rounded-md px-3 py-1 transition"
          :class="mode === 'heat' ? 'bg-theater-line-strong text-theater-text' : 'text-theater-muted hover:text-theater-text'"
          :aria-pressed="mode === 'heat'"
          @click="mode = 'heat'"
        >
          Seberapa sering
        </button>
        <button
          type="button"
          class="rounded-md px-3 py-1 transition"
          :class="mode === 'unseen' ? 'bg-theater-line-strong text-theater-text' : 'text-theater-muted hover:text-theater-text'"
          :aria-pressed="mode === 'unseen'"
          @click="mode = 'unseen'"
        >
          Belum pernah · {{ unseenTotal }}
        </button>
      </div>
    </div>

    <div
      class="mx-auto h-1.5 w-3/4 rounded-full bg-gradient-to-r from-theater-line-strong via-theater-accent to-theater-line-strong opacity-70"
    />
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
              :class="cellClass(`${r.row}${n}`)"
              :style="cellStyle(`${r.row}${n}`)"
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
              {{
                countOf(shownSeat)
                  ? `${countOf(shownSeat)}× ditonton dari sini`
                  : seenSet.has(shownSeat)
                    ? 'tidak di periode ini'
                    : 'belum pernah'
              }}
            </span>
          </p>
        </template>
        <template v-else-if="mode === 'unseen'">
          <p class="text-xs text-theater-muted">Belum pernah diduduki{{ seenLabel ? ` ${seenLabel}` : '' }}</p>
          <p class="mt-0.5 flex items-baseline gap-2">
            <span class="text-xl font-semibold tabular-nums">{{ unseenTotal }}</span>
            <span class="text-sm text-theater-muted">dari {{ TOTAL_SEATS }} kursi</span>
          </p>
        </template>
        <p v-else class="text-sm text-theater-muted">Belum ada kursi tercatat untuk periode ini.</p>
      </div>

      <div v-if="mode === 'unseen'" class="flex flex-wrap items-center gap-3 text-[11px] text-theater-muted">
        <span v-for="(zone, z) in SEAT_ZONES" :key="zone.name" class="tabular-nums">
          {{ zone.name }} ({{ zone.rows[0] }}–{{ zone.rows.at(-1) }}):
          <span class="text-theater-text">{{ unseenByZone[z] }}</span>
        </span>
        <span class="flex items-center gap-1.5">
          <span class="inline-block h-3 w-3 rounded-[3px] border border-theater-accent/70 bg-theater-accent/15" />
          Belum pernah
        </span>
      </div>

      <div v-else class="flex items-center gap-3 text-[11px] text-theater-muted">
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
              :style="{ backgroundColor: HEAT_COLORS[level - 1] }"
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
