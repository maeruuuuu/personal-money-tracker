<script setup lang="ts">
import type { TheaterRecap } from '~/stores/theater'
import { BLOCK_NAMES, SEAT_ZONES, TOTAL_SEATS, formatSeat } from '~~/shared/utils/seats'
import { showTypeLabel } from '~~/shared/utils/shows'

const props = defineProps<{ recap: TheaterRecap }>()
const emit = defineEmits<{ close: []; share: [] }>()

const SLIDE_MS = 6000
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const WEEKDAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

// Posisi cahaya latar berganti tiap layar supaya terasa bergerak
const GLOWS = ['top-[-20%] right-[-30%]', 'bottom-[-25%] left-[-30%]', 'top-[10%] left-[-40%]', 'bottom-[-30%] right-[-25%]']

function bestIndex(values: number[]) {
  const best = Math.max(0, ...values)
  return best ? values.indexOf(best) : null
}

const r = computed(() => props.recap)
const favoriteZone = computed(() => bestIndex(r.value.zoneCounts))
const favoriteBlock = computed(() => bestIndex(r.value.blockCounts))
const maxMonth = computed(() => Math.max(1, ...r.value.monthCounts))

const change = computed(() => {
  const prev = r.value.previousTotal
  if (!prev) return `Tahun pertama yang tercatat. Awal yang bagus.`
  const diff = r.value.total - prev
  if (diff > 0) return `${diff} lebih banyak dari ${r.value.year - 1}.`
  if (diff < 0) return `${-diff} lebih sedikit dari ${r.value.year - 1}, tapi tetap setia.`
  return `Persis sama dengan ${r.value.year - 1}.`
})

// Layar yang datanya kosong dilewati
const slides = computed(() =>
  [
    { key: 'intro', show: true },
    { key: 'total', show: true },
    { key: 'firstLast', show: Boolean(r.value.firstShow) },
    { key: 'setlist', show: r.value.perSetlist.length > 0 },
    { key: 'newSetlists', show: r.value.newSetlists.length > 0 },
    { key: 'team', show: r.value.teams.length > 0 },
    { key: 'special', show: r.value.specialShows.length > 0 },
    { key: 'seat', show: r.value.topSeats.length > 0 },
    { key: 'zone', show: favoriteZone.value !== null },
    { key: 'month', show: r.value.busiestMonth !== null },
    { key: 'rhythm', show: true },
    { key: 'milestone', show: r.value.milestones.length > 0 },
    { key: 'outro', show: true }
  ].filter((s) => s.show)
)

const index = ref(0)
const current = computed(() => slides.value[index.value].key)
const elapsed = ref(0)
const holding = ref(false)
const paused = ref(false)
const reducedMotion = ref(false)
const isLast = computed(() => index.value === slides.value.length - 1)
const autoPlay = computed(() => !reducedMotion.value && !paused.value && !holding.value && !isLast.value)

function go(to: number) {
  index.value = Math.min(slides.value.length - 1, Math.max(0, to))
  elapsed.value = 0
}
const next = () => go(index.value + 1)
const prev = () => go(index.value - 1)

let frame = 0
let lastTick = 0
function tick(now: number) {
  if (autoPlay.value) {
    elapsed.value += lastTick ? now - lastTick : 0
    if (elapsed.value >= SLIDE_MS) next()
  }
  lastTick = now
  frame = requestAnimationFrame(tick)
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'ArrowRight' || event.key === ' ') next()
  else if (event.key === 'ArrowLeft') prev()
  else if (event.key === 'Escape') emit('close')
  else return
  event.preventDefault()
}

// Ketuk kiri/kanan untuk pindah, tahan untuk jeda, geser samping untuk pindah, geser bawah untuk menutup
let start: { x: number; y: number; t: number } | null = null
function onPointerDown(event: PointerEvent) {
  start = { x: event.clientX, y: event.clientY, t: Date.now() }
  holding.value = true
}
function onPointerUp(event: PointerEvent) {
  holding.value = false
  if (!start) return
  const dx = event.clientX - start.x
  const dy = event.clientY - start.y
  const quick = Date.now() - start.t < 300
  start = null
  if (dy > 90 && Math.abs(dy) > Math.abs(dx)) return emit('close')
  if (Math.abs(dx) > 50) return dx < 0 ? next() : prev()
  if (quick && Math.abs(dx) < 10 && Math.abs(dy) < 10) {
    if (event.clientX < window.innerWidth / 3) prev()
    else next()
  }
}

function progressOf(i: number) {
  if (i < index.value) return 1
  if (i > index.value) return 0
  return reducedMotion.value ? 1 : Math.min(1, elapsed.value / SLIDE_MS)
}

onMounted(() => {
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.addEventListener('keydown', onKey)
  document.body.style.overflow = 'hidden'
  frame = requestAnimationFrame(tick)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
  cancelAnimationFrame(frame)
})
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black text-theater-text [color-scheme:dark]"
      role="dialog"
      aria-modal="true"
      :aria-label="`Recap theater ${r.year}`"
    >
      <div class="relative flex h-full w-full max-w-md flex-col overflow-hidden bg-theater-bg sm:h-[min(92vh,860px)] sm:rounded-2xl">
        <div
          class="pointer-events-none absolute h-[70%] w-[110%] rounded-full bg-theater-accent/25 blur-3xl transition-all duration-1000 motion-reduce:transition-none"
          :class="GLOWS[index % GLOWS.length]"
          aria-hidden="true"
        />

        <!-- Progres & tombol atas -->
        <div class="relative z-10 px-3 pt-3">
          <div class="flex gap-1">
            <div v-for="(s, i) in slides" :key="s.key" class="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
              <div class="h-full bg-theater-text" :style="{ width: `${progressOf(i) * 100}%` }" />
            </div>
          </div>
          <div class="mt-3 flex items-center justify-between text-xs text-theater-muted">
            <span class="uppercase tracking-[0.25em]">Recap {{ r.year }}</span>
            <div class="flex items-center gap-1">
              <button
                v-if="!reducedMotion"
                type="button"
                class="rounded-md px-2 py-1 hover:text-theater-text"
                :aria-label="paused ? 'Lanjutkan' : 'Jeda'"
                @click="paused = !paused"
              >
                {{ paused ? '▶' : '❚❚' }}
              </button>
              <button
                type="button"
                class="rounded-md px-2 py-1 text-lg leading-none hover:text-theater-text"
                aria-label="Tutup"
                @click="emit('close')"
              >
                ×
              </button>
            </div>
          </div>
        </div>

        <!-- Isi layar -->
        <div
          class="relative z-0 flex flex-1 touch-none select-none flex-col justify-center px-7 pb-6"
          @pointerdown="onPointerDown"
          @pointerup="onPointerUp"
          @pointercancel="holding = false"
        >
          <Transition
            mode="out-in"
            enter-active-class="transition duration-500 ease-out motion-reduce:transition-none"
            enter-from-class="translate-y-4 opacity-0"
            leave-active-class="transition duration-200 ease-in motion-reduce:transition-none"
            leave-to-class="opacity-0"
          >
            <div :key="current" aria-live="polite">
              <template v-if="current === 'intro'">
                <p class="text-sm text-theater-muted">Theater recap</p>
                <p class="mt-2 text-6xl font-bold">{{ r.year }}</p>
                <p class="mt-6 text-lg text-theater-muted">Setahun di depan panggung. Siap melihat ke belakang?</p>
                <p class="mt-10 text-xs text-theater-muted/70">Ketuk kanan untuk lanjut</p>
              </template>

              <template v-else-if="current === 'total'">
                <p class="text-lg text-theater-muted">Tahun ini kamu nonton theater</p>
                <p class="mt-2 text-[7rem] font-bold leading-none tabular-nums text-theater-highlight">{{ r.total }}</p>
                <p class="mt-1 text-2xl font-medium">kali</p>
                <p v-if="r.kindCounts.event" class="mt-4 text-lg">
                  {{ r.kindCounts.theater }} theater show · {{ r.kindCounts.event }} event
                </p>
                <p class="mt-6 text-theater-muted">{{ change }}</p>
              </template>

              <template v-else-if="current === 'firstLast' && r.firstShow && r.lastShow">
                <p class="text-lg text-theater-muted">Semua dimulai dari</p>
                <p class="mt-2 text-3xl font-semibold">{{ r.firstShow.setlistName }}</p>
                <p class="mt-1 text-theater-muted">
                  {{ formatDate(r.firstShow.date) }} · kursi {{ formatSeat(r.firstShow.seatNumber) }}
                </p>
                <div class="my-8 h-px bg-theater-line" />
                <p class="text-lg text-theater-muted">dan ditutup dengan</p>
                <p class="mt-2 text-3xl font-semibold">{{ r.lastShow.setlistName }}</p>
                <p class="mt-1 text-theater-muted">
                  {{ formatDate(r.lastShow.date) }} · kursi {{ formatSeat(r.lastShow.seatNumber) }}
                </p>
              </template>

              <template v-else-if="current === 'setlist'">
                <p class="text-lg text-theater-muted">Setlist yang paling sering kamu tonton</p>
                <p class="mt-3 text-4xl font-bold leading-tight">{{ r.perSetlist[0].name }}</p>
                <p class="mt-2 text-xl text-theater-highlight">{{ r.perSetlist[0].count }}× tahun ini</p>
                <ol v-if="r.perSetlist.length > 1" class="mt-8 space-y-2">
                  <li
                    v-for="(s, i) in r.perSetlist.slice(1, 5)"
                    :key="s.setlistId"
                    class="flex items-baseline justify-between gap-3 text-theater-muted"
                  >
                    <span class="truncate"><span class="mr-2 tabular-nums">{{ i + 2 }}</span>{{ s.name }}</span>
                    <span class="tabular-nums">{{ s.count }}×</span>
                  </li>
                </ol>
              </template>

              <template v-else-if="current === 'newSetlists'">
                <p class="text-lg text-theater-muted">Pertama kali kamu tonton tahun ini</p>
                <p class="mt-2 text-6xl font-bold tabular-nums">{{ r.newSetlists.length }}</p>
                <p class="text-xl">setlist baru</p>
                <ul class="mt-8 space-y-2">
                  <li v-for="s in r.newSetlists.slice(0, 6)" :key="s.name" class="flex justify-between gap-3">
                    <span class="truncate">{{ s.name }}</span>
                    <span class="shrink-0 text-sm text-theater-muted">{{ formatDate(s.date) }}</span>
                  </li>
                </ul>
              </template>

              <template v-else-if="current === 'team'">
                <p class="text-lg text-theater-muted">Team yang paling sering kamu tonton</p>
                <p class="mt-3 text-5xl font-bold">{{ r.teams[0].name }}</p>
                <p class="mt-2 text-xl text-theater-highlight">{{ r.teams[0].count }}× tahun ini</p>
                <ul v-if="r.teams.length > 1" class="mt-8 space-y-2 text-theater-muted">
                  <li v-for="t in r.teams.slice(1)" :key="t.name" class="flex justify-between gap-3">
                    <span>{{ t.name }}</span>
                    <span class="tabular-nums">{{ t.count }}×</span>
                  </li>
                </ul>
              </template>

              <template v-else-if="current === 'special'">
                <p class="text-lg text-theater-muted">Momen yang tidak terulang</p>
                <p class="mt-2 text-6xl font-bold tabular-nums">{{ r.specialShows.length }}</p>
                <p class="text-xl">show spesial</p>
                <ul class="mt-8 space-y-3">
                  <li v-for="v in r.specialShows.slice(0, 5)" :key="v.id">
                    <p class="text-sm text-theater-highlight">{{ showTypeLabel(v.showType) }}</p>
                    <p class="truncate">
                      {{ v.setlistName }} <span class="text-sm text-theater-muted">· {{ formatDate(v.date) }}</span>
                    </p>
                  </li>
                </ul>
              </template>

              <template v-else-if="current === 'seat'">
                <p class="text-lg text-theater-muted">Kursi favoritmu</p>
                <p class="mt-2 font-mono text-7xl font-bold text-theater-highlight">{{ formatSeat(r.topSeats[0].seat) }}</p>
                <p class="mt-2 text-xl">{{ r.topSeats[0].count }}× duduk di sini</p>
                <TheaterSeatMiniMap class="mt-8" :counts="r.seatCounts" :favorite="r.topSeats[0].seat" />
              </template>

              <template v-else-if="current === 'zone' && favoriteZone !== null">
                <p class="text-lg text-theater-muted">Paling sering kamu duduk di</p>
                <p class="mt-2 text-5xl font-bold">{{ SEAT_ZONES[favoriteZone].name }}</p>
                <p v-if="favoriteBlock !== null" class="mt-2 text-xl">blok {{ BLOCK_NAMES[favoriteBlock].toLowerCase() }}</p>
                <dl class="mt-10 grid grid-cols-2 gap-6">
                  <div>
                    <dt class="text-sm text-theater-muted">Kursi baru</dt>
                    <dd class="text-4xl font-semibold tabular-nums">{{ r.newSeats }}</dd>
                  </div>
                  <div>
                    <dt class="text-sm text-theater-muted">Belum pernah diduduki</dt>
                    <dd class="text-4xl font-semibold tabular-nums">
                      {{ r.unseenSeats }}<span class="text-base font-normal text-theater-muted">/{{ TOTAL_SEATS }}</span>
                    </dd>
                  </div>
                </dl>
              </template>

              <template v-else-if="current === 'month' && r.busiestMonth !== null">
                <p class="text-lg text-theater-muted">Bulan tersibukmu</p>
                <p class="mt-2 text-5xl font-bold">{{ MONTH_NAMES[r.busiestMonth] }}</p>
                <p class="mt-2 text-xl">{{ r.monthCounts[r.busiestMonth] }}× nonton</p>
                <div class="mt-10 flex h-36 items-end gap-1.5">
                  <div v-for="(count, m) in r.monthCounts" :key="m" class="flex flex-1 flex-col items-center">
                    <div class="flex h-28 w-full items-end">
                      <div
                        class="w-full rounded-t"
                        :class="m === r.busiestMonth ? 'bg-theater-highlight' : count ? 'bg-theater-accent' : 'bg-theater-line'"
                        :style="{ height: count ? `${(count / maxMonth) * 100}%` : '3px' }"
                      />
                    </div>
                    <span class="mt-1.5 text-[10px] text-theater-muted">{{ MONTHS[m] }}</span>
                  </div>
                </div>
              </template>

              <template v-else-if="current === 'rhythm'">
                <p class="text-lg text-theater-muted">Ritme nontonmu</p>
                <dl class="mt-8 space-y-6">
                  <div v-if="r.favoriteWeekday !== null">
                    <dt class="text-sm text-theater-muted">Hari favorit</dt>
                    <dd class="text-3xl font-semibold">{{ WEEKDAY_NAMES[r.favoriteWeekday] }}</dd>
                  </div>
                  <div v-if="r.times[0]">
                    <dt class="text-sm text-theater-muted">Jam favorit</dt>
                    <dd class="text-3xl font-semibold tabular-nums">{{ r.times[0].name }}</dd>
                  </div>
                  <div>
                    <dt class="text-sm text-theater-muted">Streak terpanjang</dt>
                    <dd class="text-3xl font-semibold">{{ r.longestMonthStreak }} bulan berturut-turut</dd>
                  </div>
                  <div v-if="r.longestGap">
                    <dt class="text-sm text-theater-muted">Jeda terpanjang</dt>
                    <dd class="text-3xl font-semibold">{{ r.longestGap.days }} hari</dd>
                    <dd class="text-sm text-theater-muted">
                      {{ formatDate(r.longestGap.from) }} – {{ formatDate(r.longestGap.to) }}
                    </dd>
                  </div>
                </dl>
              </template>

              <template v-else-if="current === 'milestone'">
                <p class="text-lg text-theater-muted">Milestone tahun ini</p>
                <ol class="mt-8 space-y-5">
                  <li v-for="m in r.milestones" :key="m.number" class="flex items-center gap-4">
                    <span
                      class="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-theater-highlight text-xl font-bold tabular-nums text-theater-highlight"
                    >
                      {{ m.number }}
                    </span>
                    <div class="min-w-0">
                      <p class="text-lg font-medium">{{ m.number === 1 ? 'Show pertama' : `Show ke-${m.number}` }}</p>
                      <p class="truncate text-sm text-theater-muted">{{ formatDate(m.date) }} · {{ m.setlistName }}</p>
                    </div>
                  </li>
                </ol>
              </template>

              <template v-else-if="current === 'outro'">
                <p class="text-lg text-theater-muted">Itu {{ r.year }}-mu di theater</p>
                <dl class="mt-8 grid grid-cols-2 gap-x-6 gap-y-5">
                  <div>
                    <dt class="text-sm text-theater-muted">Nonton</dt>
                    <dd class="text-3xl font-semibold tabular-nums text-theater-highlight">{{ r.total }}×</dd>
                  </div>
                  <div>
                    <dt class="text-sm text-theater-muted">Setlist</dt>
                    <dd class="text-3xl font-semibold tabular-nums">{{ r.perSetlist.length }}</dd>
                  </div>
                  <div>
                    <dt class="text-sm text-theater-muted">Kursi berbeda</dt>
                    <dd class="text-3xl font-semibold tabular-nums">{{ r.uniqueSeats }}</dd>
                  </div>
                  <div>
                    <dt class="text-sm text-theater-muted">Kursi favorit</dt>
                    <dd class="font-mono text-3xl font-semibold">{{ r.topSeats[0] ? formatSeat(r.topSeats[0].seat) : '—' }}</dd>
                  </div>
                </dl>
                <div class="mt-10 flex flex-col gap-2" @pointerdown.stop @pointerup.stop>
                  <TheaterButton class="w-full py-2.5" @click="emit('share')">Bagikan gambar</TheaterButton>
                  <TheaterButton variant="ghost" class="w-full py-2.5" @click="go(0)">Putar ulang</TheaterButton>
                </div>
              </template>
            </div>
          </Transition>
        </div>

        <!-- Tombol untuk keyboard dan mouse -->
        <div class="relative z-10 flex items-center justify-between px-4 pb-4 text-sm text-theater-muted">
          <button type="button" class="rounded-md px-3 py-1.5 hover:text-theater-text disabled:opacity-30" :disabled="index === 0" @click="prev">
            ← Sebelumnya
          </button>
          <span class="tabular-nums">{{ index + 1 }} / {{ slides.length }}</span>
          <button type="button" class="rounded-md px-3 py-1.5 hover:text-theater-text disabled:opacity-30" :disabled="isLast" @click="next">
            Berikutnya →
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
