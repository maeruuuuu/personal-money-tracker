<script setup lang="ts">
import type { SetlistKind } from '~/stores/theater'
import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js'
import { Bar } from 'vue-chartjs'
import { TOTAL_SEATS, formatSeat } from '~~/shared/utils/seats'

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip)

definePageMeta({ layout: 'theater' })

const theaterStore = useTheaterStore()

const ALL_YEARS = 'all'
const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const WEEKDAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

const selectedYear = ref<string>(String(new Date().getFullYear()))

function yearParam() {
  return selectedYear.value === ALL_YEARS ? null : Number(selectedYear.value)
}

const selectedKind = ref<SetlistKind | null>(null)

await Promise.all([
  theaterStore.fetchSetlists(),
  theaterStore.fetchTeams(),
  theaterStore.fetchDashboard(yearParam(), selectedKind.value)
])

watch([selectedYear, selectedKind], () => theaterStore.fetchDashboard(yearParam(), selectedKind.value))

const kindFilters = computed(() => {
  const counts = theaterStore.dashboard?.kindCounts ?? { theater: 0, event: 0 }
  return [
    { value: null, label: 'Semua', count: counts.theater + counts.event },
    { value: 'theater' as const, label: 'Theater show', count: counts.theater },
    { value: 'event' as const, label: 'Event', count: counts.event }
  ]
})

const dashboard = computed(() => theaterStore.dashboard)

const yearOptions = computed(() => [
  { label: 'Semua tahun', value: ALL_YEARS },
  ...(dashboard.value?.years ?? []).map((y) => ({ label: String(y), value: String(y) }))
])

const periodLabel = computed(() => (dashboard.value?.year ? `di ${dashboard.value.year}` : 'sepanjang waktu'))

function daysAgo(date: string) {
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const then = Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)))
  const days = Math.round((today - then) / 86_400_000)
  if (days <= 0) return 'hari ini'
  if (days === 1) return 'kemarin'
  return `${days} hari lalu`
}

const favoriteSeat = computed(() => dashboard.value?.topSeats[0]?.seat ?? null)
const maxRowCount = computed(() => Math.max(1, ...(dashboard.value?.rowCounts.map((r) => r.count) ?? [0])))
const maxSetlistCount = computed(() => Math.max(1, ...(dashboard.value?.perSetlist.map((s) => s.count) ?? [0])))
const maxWeekdayCount = computed(() => Math.max(1, ...(dashboard.value?.weekdayCounts ?? [0])))

const favoriteWeekday = computed(() => {
  const counts = dashboard.value?.weekdayCounts ?? []
  const best = Math.max(0, ...counts)
  return best ? WEEKDAY_NAMES[counts.indexOf(best)] : null
})

const favoriteRow = computed(() => {
  const rows = [...(dashboard.value?.rowCounts ?? [])].sort((a, b) => b.count - a.count)
  return rows[0]?.count ? rows[0].row : null
})

const chartData = computed(() => ({
  labels: dashboard.value?.timeline.labels ?? [],
  datasets: [
    {
      data: dashboard.value?.timeline.counts ?? [],
      backgroundColor: '#a68cf1',
      hoverBackgroundColor: '#cfbefc',
      borderRadius: 4,
      borderSkipped: 'bottom' as const,
      maxBarThickness: 26
    }
  ]
}))

const chartOptions = {
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: '#24212e',
      borderColor: '#3d3950',
      borderWidth: 1,
      titleColor: '#9b98aa',
      bodyColor: '#ececf2',
      bodyFont: { weight: 'bold' as const },
      displayColors: false,
      padding: 10,
      callbacks: { label: (ctx: { parsed: { y: number } }) => `${ctx.parsed.y}× nonton` }
    }
  },
  scales: {
    x: {
      grid: { display: false },
      border: { display: false },
      ticks: { color: '#9b98aa', font: { size: 11 }, maxRotation: 0, autoSkipPadding: 6 }
    },
    y: {
      beginAtZero: true,
      border: { display: false },
      grid: { color: '#2b2836' },
      ticks: { precision: 0, stepSize: 1, color: '#9b98aa', font: { size: 11 } }
    }
  }
}

const showVisitModal = ref(false)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-xs uppercase tracking-[0.25em] text-theater-muted">Dashboard</p>
        <h1 class="mt-1 text-2xl font-semibold">Perjalanan theater-mu</h1>
      </div>
      <div class="flex items-center gap-2">
        <div class="w-36">
          <TheaterSelect v-model="selectedYear" :options="yearOptions" />
        </div>
        <TheaterButton :disabled="!theaterStore.activeSetlists.length" @click="showVisitModal = true">
          + Catat nonton
        </TheaterButton>
      </div>
    </div>

    <div class="inline-flex rounded-lg border border-theater-line p-0.5 text-sm" role="group" aria-label="Filter tipe show">
      <button
        v-for="f in kindFilters"
        :key="f.label"
        type="button"
        class="rounded-md px-3 py-1 transition"
        :class="selectedKind === f.value ? 'bg-theater-line-strong text-theater-text' : 'text-theater-muted hover:text-theater-text'"
        :aria-pressed="selectedKind === f.value"
        @click="selectedKind = f.value"
      >
        {{ f.label }} <span class="tabular-nums text-theater-muted">{{ f.count }}</span>
      </button>
    </div>

    <div
      v-if="!theaterStore.setlists.length"
      class="rounded-xl border border-dashed border-theater-line-strong p-6 text-center"
    >
      <p class="font-medium">Mulai dari setlist</p>
      <p class="mt-1 text-sm text-theater-muted">Tambahkan setlist dulu supaya bisa dipilih saat mencatat nonton.</p>
      <NuxtLink to="/theater/setlists" class="mt-3 inline-block text-sm font-medium text-theater-accent hover:underline">
        Kelola setlist →
      </NuxtLink>
    </div>

    <template v-if="dashboard">
      <!-- Ringkasan -->
      <div class="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-theater-line bg-theater-line sm:grid-cols-4">
        <div class="col-span-2 bg-theater-surface p-5 sm:col-span-1">
          <p class="text-xs text-theater-muted">Total nonton</p>
          <p class="mt-1 text-4xl font-semibold tabular-nums text-theater-highlight">{{ dashboard.total }}</p>
          <p class="mt-1 text-xs text-theater-muted">
            {{ periodLabel }} ·
            <template v-if="!dashboard.kind">{{ dashboard.kindCounts.theater }} theater, {{ dashboard.kindCounts.event }} event</template>
            <template v-else>{{ dashboard.kind === 'event' ? 'event' : 'theater show' }} saja</template>
          </p>
        </div>
        <div class="bg-theater-surface p-5">
          <p class="text-xs text-theater-muted">Setlist berbeda</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums">{{ dashboard.uniqueSetlists }}</p>
          <p class="mt-1 truncate text-xs text-theater-muted">
            {{ dashboard.perSetlist[0] ? `paling sering: ${dashboard.perSetlist[0].name}` : '—' }}
          </p>
        </div>
        <div class="bg-theater-surface p-5">
          <p class="text-xs text-theater-muted">Kursi berbeda</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums">
            {{ dashboard.uniqueSeats }}<span class="text-sm font-normal text-theater-muted"> / {{ TOTAL_SEATS }}</span>
          </p>
          <div class="mt-2 h-1 rounded-full bg-theater-line">
            <div
              class="h-full rounded-full bg-theater-accent"
              :style="{ width: `${(dashboard.uniqueSeats / TOTAL_SEATS) * 100}%` }"
            />
          </div>
        </div>
        <div class="col-span-2 bg-theater-surface p-5 sm:col-span-1">
          <p class="text-xs text-theater-muted">Terakhir nonton</p>
          <p class="mt-1 text-lg font-semibold">
            {{ dashboard.lastVisitDate ? formatDate(dashboard.lastVisitDate) : '—' }}
          </p>
          <p v-if="dashboard.lastVisitDate" class="mt-1 text-xs text-theater-muted">
            {{ daysAgo(dashboard.lastVisitDate) }}
          </p>
        </div>
      </div>

      <!-- Peta kursi -->
      <section class="rounded-xl border border-theater-line bg-theater-surface p-5">
        <div class="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 class="font-semibold">Peta kursi</h2>
            <p class="text-sm text-theater-muted">Seberapa sering kamu duduk di tiap kursi, {{ periodLabel }}.</p>
          </div>
        </div>

        <div class="space-y-8">
          <TheaterSeatHeatmap
            :counts="dashboard.seatCounts"
            :favorite="favoriteSeat"
            :seen="dashboard.seenSeats"
            seen-label="sepanjang waktu"
          />

          <div class="grid gap-6 border-t border-theater-line pt-6 sm:grid-cols-2">
            <div>
              <h3 class="mb-2 text-xs font-medium uppercase tracking-wider text-theater-muted">Kursi favorit</h3>
              <ol v-if="dashboard.topSeats.length" class="max-w-56 space-y-1.5">
                <li v-for="(s, i) in dashboard.topSeats" :key="s.seat" class="flex items-center gap-3 text-sm">
                  <span class="w-4 text-right text-xs tabular-nums text-theater-muted">{{ i + 1 }}</span>
                  <span
                    class="rounded-md px-2 py-0.5 font-mono font-semibold"
                    :class="i === 0 ? 'bg-theater-highlight/15 text-theater-highlight' : 'bg-theater-line'"
                  >
                    {{ formatSeat(s.seat) }}
                  </span>
                  <span class="ml-auto tabular-nums text-theater-muted">{{ s.count }}×</span>
                </li>
              </ol>
              <p v-else class="text-sm text-theater-muted">—</p>
            </div>

            <div>
              <h3 class="mb-2 text-xs font-medium uppercase tracking-wider text-theater-muted">
                Per baris
                <span v-if="favoriteRow" class="normal-case tracking-normal">· favorit {{ favoriteRow }}</span>
              </h3>
              <ul class="space-y-1">
                <li v-for="r in dashboard.rowCounts" :key="r.row" class="flex items-center gap-2 text-xs">
                  <span class="w-3 text-theater-muted">{{ r.row }}</span>
                  <div class="h-2 flex-1 rounded-full bg-theater-line">
                    <div
                      v-if="r.count"
                      class="h-full rounded-full bg-theater-accent"
                      :style="{ width: `${(r.count / maxRowCount) * 100}%` }"
                    />
                  </div>
                  <span class="w-5 text-right tabular-nums text-theater-muted">{{ r.count }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <!-- Waktu -->
      <div class="grid gap-6 lg:grid-cols-3">
        <section class="rounded-xl border border-theater-line bg-theater-surface p-5 lg:col-span-2">
          <h2 class="font-semibold">{{ dashboard.year ? 'Per bulan' : 'Per tahun' }}</h2>
          <p class="mb-4 text-sm text-theater-muted">Jumlah nonton {{ periodLabel }}.</p>
          <div v-if="dashboard.total" class="h-56">
            <Bar :data="chartData" :options="chartOptions" />
          </div>
          <p v-else class="py-14 text-center text-sm text-theater-muted">Belum ada data untuk periode ini.</p>
        </section>

        <section class="rounded-xl border border-theater-line bg-theater-surface p-5">
          <h2 class="font-semibold">Hari favorit</h2>
          <p class="mb-4 text-sm text-theater-muted">{{ favoriteWeekday ?? 'Belum ada data' }}</p>
          <div class="flex gap-2">
            <div v-for="(count, i) in dashboard.weekdayCounts" :key="i" class="flex flex-1 flex-col items-center">
              <!-- Angka menempel di atas batangnya, bukan di garis atas kartu -->
              <div class="flex h-44 w-full flex-col items-center justify-end">
                <span class="mb-1 text-[11px] tabular-nums text-theater-muted">{{ count || '' }}</span>
                <div
                  class="w-full rounded-t"
                  :class="count ? 'bg-theater-accent' : 'bg-theater-line'"
                  :style="{ height: count ? `${(count / maxWeekdayCount) * 85}%` : '3px' }"
                  :title="`${WEEKDAY_NAMES[i]} · ${count}×`"
                />
              </div>
              <span class="mt-1.5 text-[11px] text-theater-muted">{{ WEEKDAYS[i] }}</span>
            </div>
          </div>
        </section>
      </div>

      <!-- Setlist & terbaru -->
      <div class="grid gap-6 lg:grid-cols-2">
        <section class="rounded-xl border border-theater-line bg-theater-surface p-5">
          <h2 class="mb-4 font-semibold">Setlist</h2>
          <ul v-if="dashboard.perSetlist.length" class="space-y-3">
            <li v-for="(s, i) in dashboard.perSetlist" :key="s.setlistId">
              <div class="flex items-center justify-between gap-3 text-sm">
                <span class="flex min-w-0 items-center gap-2">
                  <span class="w-4 text-right text-xs tabular-nums text-theater-muted">{{ i + 1 }}</span>
                  <span class="truncate">{{ s.name }}</span>
                </span>
                <span class="tabular-nums text-theater-muted">{{ s.count }}×</span>
              </div>
              <div class="ml-6 mt-1.5 h-1.5 rounded-full bg-theater-line">
                <div class="h-full rounded-full bg-theater-accent" :style="{ width: `${(s.count / maxSetlistCount) * 100}%` }" />
              </div>
            </li>
          </ul>
          <p v-else class="text-sm text-theater-muted">Belum ada data untuk periode ini.</p>
        </section>

        <section class="rounded-xl border border-theater-line bg-theater-surface p-5">
          <div class="mb-4 flex items-center justify-between">
            <h2 class="font-semibold">Terakhir nonton</h2>
            <NuxtLink to="/theater/visits" class="text-sm text-theater-muted hover:text-theater-text">Semua →</NuxtLink>
          </div>
          <ul v-if="dashboard.recent.length" class="divide-y divide-theater-line">
            <li v-for="v in dashboard.recent" :key="v.id" class="flex items-center justify-between gap-3 py-2.5 text-sm">
              <div class="min-w-0">
                <p class="truncate">{{ v.setlistName }}</p>
                <p class="text-xs text-theater-muted">{{ formatDate(v.date) }}</p>
              </div>
              <span class="rounded-md bg-theater-line px-2 py-0.5 font-mono text-xs font-semibold">
                {{ formatSeat(v.seatNumber) }}
              </span>
            </li>
          </ul>
          <p v-else class="text-sm text-theater-muted">Belum ada riwayat nonton.</p>
        </section>
      </div>
    </template>

    <TheaterVisitFormModal v-if="showVisitModal" @close="showVisitModal = false" />
  </div>
</template>
