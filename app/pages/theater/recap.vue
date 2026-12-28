<script setup lang="ts">
import { BLOCK_NAMES, SEAT_ROWS, SEAT_ZONES, TOTAL_SEATS, formatSeat } from '~~/shared/utils/seats'
import { showTypeLabel } from '~~/shared/utils/shows'

definePageMeta({ layout: 'theater' })

const theaterStore = useTheaterStore()

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const WEEKDAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

const route = useRoute()
const initialYear = /^\d{4}$/.test(String(route.query.year)) ? Number(route.query.year) : new Date().getFullYear()
const selectedYear = ref(String(initialYear))

await Promise.all([theaterStore.fetchRecap(initialYear), theaterStore.fetchSetlists()])

watch(selectedYear, (y) => {
  navigateTo({ query: { year: y } }, { replace: true })
  theaterStore.fetchRecap(Number(y))
})

const recap = computed(() => theaterStore.recap)
const yearOptions = computed(() => (recap.value?.years ?? []).map((y) => ({ label: String(y), value: String(y) })))

const change = computed(() => {
  if (!recap.value) return null
  const diff = recap.value.total - recap.value.previousTotal
  if (!recap.value.previousTotal) return recap.value.total ? `Belum ada catatan di ${recap.value.year - 1}` : null
  if (diff === 0) return `Sama seperti ${recap.value.year - 1}`
  return `${diff > 0 ? '+' : ''}${diff} dibanding ${recap.value.year - 1} (${recap.value.previousTotal}×)`
})

function maxOf(values: number[]) {
  return Math.max(1, ...values)
}

function bestIndex(values: number[]) {
  const best = Math.max(0, ...values)
  return best ? values.indexOf(best) : null
}

const favoriteZone = computed(() => (recap.value ? bestIndex(recap.value.zoneCounts) : null))
const favoriteBlock = computed(() => (recap.value ? bestIndex(recap.value.blockCounts) : null))
const averageRowLetter = computed(() =>
  recap.value?.averageRow ? SEAT_ROWS[Math.min(SEAT_ROWS.length, Math.round(recap.value.averageRow)) - 1] : null
)
const unwatchedSetlists = computed(() => {
  const watched = new Set(recap.value?.perSetlist.map((s) => s.name))
  return theaterStore.activeSetlists.filter((s) => !watched.has(s.name))
})

const showStory = ref(route.query.story === '1')

const sharing = ref(false)
async function share() {
  if (!recap.value) return
  sharing.value = true
  try {
    await shareRecapImage(recap.value)
  } catch {
    alert('Gambar gagal dibuat, coba lagi.')
  } finally {
    sharing.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-xs uppercase tracking-[0.25em] text-theater-muted">Recap</p>
        <h1 class="mt-1 text-2xl font-semibold">Theater {{ recap?.year }}</h1>
      </div>
      <div class="flex items-center gap-2">
        <div class="w-28">
          <TheaterSelect v-model="selectedYear" :options="yearOptions" />
        </div>
        <TheaterButton class="whitespace-nowrap" :disabled="!recap?.total" @click="showStory = true">
          ▶ Putar<span class="hidden sm:inline"> recap</span>
        </TheaterButton>
        <TheaterButton class="whitespace-nowrap" variant="ghost" :disabled="!recap?.total || sharing" @click="share">
          <template v-if="sharing">Membuat...</template>
          <template v-else>Bagikan<span class="hidden sm:inline"> gambar</span></template>
        </TheaterButton>
      </div>
    </div>

    <div
      v-if="recap && !recap.total"
      class="rounded-xl border border-dashed border-theater-line-strong p-10 text-center"
    >
      <p class="font-medium">Belum ada nonton di {{ recap.year }}</p>
      <p class="mt-1 text-sm text-theater-muted">Recap akan terisi otomatis begitu kamu mencatat show.</p>
    </div>

    <template v-else-if="recap">
      <!-- Hero -->
      <section class="relative overflow-hidden rounded-2xl border border-theater-line bg-theater-surface p-6 sm:p-8">
        <div
          class="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-theater-accent/20 blur-3xl"
          aria-hidden="true"
        />
        <p class="text-sm text-theater-muted">Tahun ini kamu nonton theater</p>
        <p class="mt-1 flex items-baseline gap-3">
          <span class="text-7xl font-bold tabular-nums text-theater-highlight">{{ recap.total }}</span>
          <span class="text-xl font-medium">kali</span>
        </p>
        <p class="mt-2 text-sm">
          <span class="tabular-nums">{{ recap.kindCounts.theater }}</span> theater show ·
          <span class="tabular-nums">{{ recap.kindCounts.event }}</span> event
        </p>
        <p v-if="change" class="mt-1 text-sm text-theater-muted">{{ change }}</p>

        <div class="mt-6 grid gap-4 border-t border-theater-line pt-5 sm:grid-cols-2">
          <div v-if="recap.firstShow">
            <p class="text-xs text-theater-muted">Show pertama</p>
            <p class="mt-0.5 font-medium">{{ recap.firstShow.setlistName }}</p>
            <p class="text-xs text-theater-muted">
              {{ formatDate(recap.firstShow.date) }} · {{ formatSeat(recap.firstShow.seatNumber) }}
            </p>
          </div>
          <div v-if="recap.lastShow">
            <p class="text-xs text-theater-muted">Show terakhir</p>
            <p class="mt-0.5 font-medium">{{ recap.lastShow.setlistName }}</p>
            <p class="text-xs text-theater-muted">
              {{ formatDate(recap.lastShow.date) }} · {{ formatSeat(recap.lastShow.seatNumber) }}
            </p>
          </div>
        </div>
      </section>

      <!-- Angka cepat -->
      <div class="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-theater-line bg-theater-line sm:grid-cols-4">
        <div class="bg-theater-surface p-4">
          <p class="text-xs text-theater-muted">Setlist berbeda</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums">{{ recap.perSetlist.length }}</p>
          <p class="text-xs text-theater-muted">{{ recap.newSetlists.length }} baru tahun ini</p>
        </div>
        <div class="bg-theater-surface p-4">
          <p class="text-xs text-theater-muted">Kursi baru</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums">{{ recap.newSeats }}</p>
          <p class="text-xs text-theater-muted">pertama kali diduduki</p>
        </div>
        <div class="bg-theater-surface p-4">
          <p class="text-xs text-theater-muted">Streak terpanjang</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums">{{ recap.longestMonthStreak }}</p>
          <p class="text-xs text-theater-muted">bulan berturut-turut</p>
        </div>
        <div class="bg-theater-surface p-4">
          <p class="text-xs text-theater-muted">Bulan tersibuk</p>
          <p class="mt-1 text-2xl font-semibold">
            {{ recap.busiestMonth !== null ? MONTHS[recap.busiestMonth] : '—' }}
          </p>
          <p v-if="recap.busiestMonth !== null" class="text-xs text-theater-muted">
            {{ recap.monthCounts[recap.busiestMonth] }}× nonton
          </p>
        </div>
      </div>

      <!-- Setlist -->
      <section class="rounded-xl border border-theater-line bg-theater-surface p-5">
        <h2 class="font-semibold">Setlist</h2>
        <p v-if="recap.perSetlist[0]" class="mb-4 text-sm text-theater-muted">
          Paling sering: <span class="text-theater-text">{{ recap.perSetlist[0].name }}</span>
          ({{ recap.perSetlist[0].count }}×)
        </p>
        <ul class="space-y-3">
          <li v-for="s in recap.perSetlist" :key="s.setlistId">
            <div class="flex items-center justify-between gap-3 text-sm">
              <span class="truncate">{{ s.name }}</span>
              <span class="tabular-nums text-theater-muted">{{ s.count }}×</span>
            </div>
            <div class="mt-1.5 h-1.5 rounded-full bg-theater-line">
              <div
                class="h-full rounded-full bg-theater-accent"
                :style="{ width: `${(s.count / maxOf(recap.perSetlist.map((x) => x.count))) * 100}%` }"
              />
            </div>
          </li>
        </ul>
        <div v-if="recap.newSetlists.length" class="mt-5">
          <p class="mb-2 text-xs text-theater-muted">Pertama kali ditonton tahun ini</p>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="s in recap.newSetlists"
              :key="s.name"
              class="rounded-full border border-theater-line-strong px-3 py-1 text-xs"
            >
              {{ s.name }} <span class="text-theater-muted">· {{ formatDate(s.date) }}</span>
            </span>
          </div>
        </div>
        <p v-if="unwatchedSetlists.length" class="mt-4 text-xs text-theater-muted">
          Belum ditonton tahun ini: {{ unwatchedSetlists.map((s) => s.name).join(', ') }}
        </p>
      </section>

      <div class="grid gap-6 sm:grid-cols-2">
        <!-- Team -->
        <section class="rounded-xl border border-theater-line bg-theater-surface p-5">
          <h2 class="mb-4 font-semibold">Team</h2>
          <ul v-if="recap.teams.length" class="space-y-3">
            <li v-for="t in recap.teams" :key="t.name">
              <div class="flex items-center justify-between gap-3 text-sm">
                <span class="truncate">{{ t.name }}</span>
                <span class="tabular-nums text-theater-muted">{{ t.count }}×</span>
              </div>
              <div class="mt-1.5 h-1.5 rounded-full bg-theater-line">
                <div
                  class="h-full rounded-full bg-theater-accent"
                  :style="{ width: `${(t.count / maxOf(recap.teams.map((x) => x.count))) * 100}%` }"
                />
              </div>
            </li>
          </ul>
          <p v-else class="text-sm text-theater-muted">Belum ada team yang dicatat.</p>
          <p v-if="recap.teams.length && recap.unknownTeamCount" class="mt-3 text-xs text-theater-muted">
            {{ recap.unknownTeamCount }} show tanpa catatan team
          </p>
        </section>

        <!-- Momen spesial -->
        <section class="rounded-xl border border-theater-line bg-theater-surface p-5">
          <h2 class="mb-4 font-semibold">Momen spesial</h2>
          <ul v-if="recap.specialShows.length" class="space-y-2.5">
            <li v-for="v in recap.specialShows" :key="v.id" class="flex items-start justify-between gap-3 text-sm">
              <div class="min-w-0">
                <p class="truncate">{{ v.setlistName }}</p>
                <p class="text-xs text-theater-muted">{{ formatDate(v.date) }}</p>
              </div>
              <span
                class="shrink-0 rounded-full bg-theater-highlight/15 px-2 py-0.5 text-[11px] font-medium text-theater-highlight"
              >
                {{ showTypeLabel(v.showType) }}
              </span>
            </li>
          </ul>
          <p v-else class="text-sm text-theater-muted">Semua show tahun ini reguler.</p>
        </section>
      </div>

      <!-- Kursi -->
      <section class="rounded-xl border border-theater-line bg-theater-surface p-5">
        <h2 class="font-semibold">Kursimu</h2>
        <p class="mb-5 text-sm text-theater-muted">
          {{ recap.uniqueSeats }} kursi berbeda, {{ recap.newSeats }} di antaranya baru. Masih
          {{ recap.unseenSeats }} dari {{ TOTAL_SEATS }} kursi yang belum pernah kamu duduki.
        </p>
        <TheaterSeatHeatmap
          :counts="recap.seatCounts"
          :favorite="recap.topSeats[0]?.seat ?? null"
          :seen="recap.seenSeats"
          :seen-label="`sampai akhir ${recap.year}`"
        />
        <div class="mt-6 grid grid-cols-2 gap-4 border-t border-theater-line pt-5 sm:grid-cols-4">
          <div>
            <p class="text-xs text-theater-muted">Kursi favorit</p>
            <p class="mt-0.5 font-mono text-lg font-semibold text-theater-highlight">
              {{ recap.topSeats[0] ? formatSeat(recap.topSeats[0].seat) : '—' }}
            </p>
          </div>
          <div>
            <p class="text-xs text-theater-muted">Zona favorit</p>
            <p class="mt-0.5 text-lg font-semibold">{{ favoriteZone !== null ? SEAT_ZONES[favoriteZone].name : '—' }}</p>
          </div>
          <div>
            <p class="text-xs text-theater-muted">Blok favorit</p>
            <p class="mt-0.5 text-lg font-semibold">{{ favoriteBlock !== null ? BLOCK_NAMES[favoriteBlock] : '—' }}</p>
          </div>
          <div>
            <p class="text-xs text-theater-muted">Rata-rata baris</p>
            <p class="mt-0.5 text-lg font-semibold">{{ averageRowLetter ?? '—' }}</p>
          </div>
        </div>
      </section>

      <!-- Ritme -->
      <section class="rounded-xl border border-theater-line bg-theater-surface p-5">
        <h2 class="mb-4 font-semibold">Ritme</h2>
        <div class="flex gap-1.5 sm:gap-2">
          <div v-for="(count, m) in recap.monthCounts" :key="m" class="flex flex-1 flex-col items-center">
            <div class="flex h-32 w-full flex-col items-center justify-end">
              <span class="mb-1 text-[10px] tabular-nums text-theater-muted">{{ count || '' }}</span>
              <div
                class="w-full rounded-t"
                :class="count ? 'bg-theater-accent' : 'bg-theater-line'"
                :style="{ height: count ? `${(count / maxOf(recap.monthCounts)) * 80}%` : '3px' }"
                :title="`${MONTH_NAMES[m]} · ${count}×`"
              />
            </div>
            <span class="mt-1.5 text-[10px] text-theater-muted">{{ MONTHS[m] }}</span>
          </div>
        </div>
        <dl class="mt-6 grid gap-4 border-t border-theater-line pt-5 sm:grid-cols-3">
          <div>
            <dt class="text-xs text-theater-muted">Hari favorit</dt>
            <dd class="mt-0.5 font-medium">
              {{ recap.favoriteWeekday !== null ? WEEKDAY_NAMES[recap.favoriteWeekday] : '—' }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-theater-muted">Jam favorit</dt>
            <dd class="mt-0.5 font-medium">
              {{ recap.times[0] ? `${recap.times[0].name} (${recap.times[0].count}×)` : 'Belum dicatat' }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-theater-muted">Jeda terpanjang</dt>
            <dd class="mt-0.5 font-medium">{{ recap.longestGap ? `${recap.longestGap.days} hari` : '—' }}</dd>
            <dd v-if="recap.longestGap" class="text-xs text-theater-muted">
              {{ formatDate(recap.longestGap.from) }} – {{ formatDate(recap.longestGap.to) }}
            </dd>
          </div>
        </dl>
      </section>

      <!-- Milestone -->
      <section v-if="recap.milestones.length" class="rounded-xl border border-theater-line bg-theater-surface p-5">
        <h2 class="mb-4 font-semibold">Milestone</h2>
        <ol class="space-y-3">
          <li v-for="m in recap.milestones" :key="m.number" class="flex items-center gap-4">
            <span
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-theater-highlight/50 text-sm font-semibold tabular-nums text-theater-highlight"
            >
              {{ m.number }}
            </span>
            <div class="min-w-0 text-sm">
              <p>{{ m.number === 1 ? 'Show pertama yang tercatat' : `Show ke-${m.number}` }}</p>
              <p class="truncate text-xs text-theater-muted">{{ formatDate(m.date) }} · {{ m.setlistName }}</p>
            </div>
          </li>
        </ol>
      </section>
    </template>

    <TheaterRecapStory v-if="showStory && recap?.total" :recap="recap" @close="showStory = false" @share="share" />
  </div>
</template>
