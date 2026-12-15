<script setup lang="ts">
import { BLOCK_WIDTHS, SEAT_ROWS, type SeatRow, formatSeat, parseSeat, rowBlocks, seatsInRow } from '~~/shared/utils/seats'

const model = defineModel<string>({ default: '' })

const BLOCK_NAMES = ['Kiri', 'Tengah kiri', 'Tengah kanan', 'Kanan']

const initial = parseSeat(model.value)
const row = ref<SeatRow | ''>(initial?.row ?? '')
const number = ref<number>(initial?.number ?? 0)

const blocks = computed(() => (row.value ? rowBlocks(row.value) : []))
const mapRows = SEAT_ROWS.map((r) => ({ row: r, blocks: rowBlocks(r) }))
const mapTemplate = BLOCK_WIDTHS.map((w) => `repeat(${w}, minmax(0, 1fr))`).join(' 0.8fr ')

// Ganti baris: nomor yang tidak ada di baris baru dikosongkan
watch(row, (r) => {
  if (r && number.value > seatsInRow(r)) number.value = 0
})

watch([row, number], () => {
  model.value = row.value && number.value ? `${row.value}${number.value}` : ''
})
</script>

<template>
  <div>
    <div class="mb-2 flex items-baseline justify-between">
      <span class="text-xs font-medium text-theater-muted">Nomor Kursi</span>
      <span class="font-mono text-lg font-semibold" :class="model ? 'text-theater-highlight' : 'text-theater-muted'">
        {{ model ? formatSeat(model) : '—' }}
      </span>
    </div>

    <p class="mb-1.5 text-[11px] text-theater-muted">Baris</p>
    <div class="grid grid-cols-10 gap-1">
      <button
        v-for="r in SEAT_ROWS"
        :key="r"
        type="button"
        class="rounded-md border py-1.5 text-sm font-medium transition"
        :class="
          row === r
            ? 'border-theater-accent bg-theater-accent text-theater-bg'
            : 'border-theater-line-strong text-theater-text hover:border-theater-accent'
        "
        :aria-pressed="row === r"
        @click="row = r"
      >
        {{ r }}
      </button>
    </div>

    <p class="mb-1.5 mt-3 text-[11px] text-theater-muted">
      Nomor <span v-if="row">· baris {{ row }} punya {{ seatsInRow(row) }} kursi</span>
    </p>
    <p v-if="!row" class="rounded-md border border-dashed border-theater-line-strong py-4 text-center text-xs text-theater-muted">
      Pilih baris dulu
    </p>
    <div v-else class="space-y-2">
      <div v-for="(block, b) in blocks" :key="b">
        <p class="mb-1 text-[10px] uppercase tracking-wider text-theater-muted/80">{{ BLOCK_NAMES[b] }}</p>
        <div class="grid grid-cols-8 gap-1">
          <template v-for="(n, i) in block" :key="i">
            <span v-if="n === null" />
            <button
              v-else
              type="button"
              class="rounded-md border py-1.5 text-xs font-medium tabular-nums transition"
              :class="
                number === n
                  ? 'border-theater-accent bg-theater-accent text-theater-bg'
                  : 'border-theater-line-strong text-theater-text hover:border-theater-accent'
              "
              :aria-pressed="number === n"
              @click="number = n"
            >
              {{ n }}
            </button>
          </template>
        </div>
      </div>
    </div>

    <div class="mt-4 rounded-md border border-theater-line bg-theater-bg p-3" aria-hidden="true">
      <div class="mx-auto mb-2 h-1 w-2/3 rounded-full bg-theater-line-strong" />
      <div class="grid gap-[2px]" :style="{ gridTemplateColumns: mapTemplate }">
        <template v-for="r in mapRows" :key="r.row">
          <template v-for="(block, b) in r.blocks" :key="`${r.row}-${b}`">
            <span v-if="b > 0" />
            <span
              v-for="(n, i) in block"
              :key="`${r.row}-${b}-${i}`"
              class="aspect-square rounded-[2px]"
              :class="
                n === null
                  ? ''
                  : model === `${r.row}${n}`
                    ? 'bg-theater-highlight'
                    : row === r.row
                      ? 'bg-theater-line-strong'
                      : 'bg-theater-line'
              "
            />
          </template>
        </template>
      </div>
    </div>
  </div>
</template>
