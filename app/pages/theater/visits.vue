<script setup lang="ts">
import type { TheaterVisit } from '~/stores/theater'
import { formatSeat } from '~~/shared/utils/seats'

definePageMeta({ layout: 'theater' })

const theaterStore = useTheaterStore()

const PAGE_SIZE = 20

await Promise.all([theaterStore.fetchSetlists(), theaterStore.fetchPage(1, PAGE_SIZE)])

const showModal = ref(false)
const editingVisit = ref<TheaterVisit | null>(null)

// Tanggal disimpan sebagai YYYY-MM-DD; diformat sebagai UTC supaya tidak bergeser hari
const monthFormat = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const monthShort = new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' })
const weekdayFormat = new Intl.DateTimeFormat('id-ID', { weekday: 'long', timeZone: 'UTC' })

function asDate(date: string) {
  return new Date(`${date}T00:00:00Z`)
}

const groups = computed(() => {
  const result: { key: string; label: string; items: TheaterVisit[] }[] = []
  for (const v of theaterStore.pageItems) {
    const key = v.date.slice(0, 7)
    let group = result.at(-1)
    if (!group || group.key !== key) {
      group = { key, label: monthFormat.format(asDate(v.date)), items: [] }
      result.push(group)
    }
    group.items.push(v)
  }
  return result
})

function openCreate() {
  editingVisit.value = null
  showModal.value = true
}

function openEdit(visit: TheaterVisit) {
  editingVisit.value = visit
  showModal.value = true
}

async function remove(id: number) {
  if (!confirm('Hapus riwayat nonton ini?')) return
  await theaterStore.removeVisit(id)
  if (!theaterStore.pageItems.length && theaterStore.pageNumber > 1) {
    await theaterStore.fetchPage(theaterStore.pageNumber - 1, PAGE_SIZE)
  }
}

function goToPage(page: number) {
  if (page < 1 || page > theaterStore.pageTotalPages) return
  theaterStore.fetchPage(page, PAGE_SIZE)
}
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6">
    <div class="flex items-end justify-between">
      <div>
        <p class="text-xs uppercase tracking-[0.25em] text-theater-muted">Riwayat</p>
        <h1 class="mt-1 text-2xl font-semibold">{{ theaterStore.pageTotal }} kali nonton</h1>
      </div>
      <TheaterButton :disabled="!theaterStore.activeSetlists.length" @click="openCreate">+ Catat nonton</TheaterButton>
    </div>

    <p v-if="!theaterStore.setlists.length" class="text-sm text-theater-muted">
      Belum ada setlist.
      <NuxtLink to="/theater/setlists" class="font-medium text-theater-accent hover:underline">Tambahkan dulu →</NuxtLink>
    </p>

    <section v-for="g in groups" :key="g.key">
      <h2 class="mb-2 flex items-baseline justify-between px-1 text-sm">
        <span class="font-medium capitalize">{{ g.label }}</span>
        <span class="text-xs text-theater-muted">{{ g.items.length }} nonton</span>
      </h2>
      <ul class="divide-y divide-theater-line overflow-hidden rounded-xl border border-theater-line bg-theater-surface">
        <li v-for="v in g.items" :key="v.id" class="group flex items-center gap-4 px-4 py-3">
          <div class="w-10 shrink-0 text-center">
            <p class="text-lg font-semibold leading-none tabular-nums">{{ Number(v.date.slice(8, 10)) }}</p>
            <p class="mt-1 text-[10px] uppercase tracking-wider text-theater-muted">
              {{ monthShort.format(asDate(v.date)) }}
            </p>
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm">{{ v.setlistName }}</p>
            <p class="mt-0.5 text-xs capitalize text-theater-muted">{{ weekdayFormat.format(asDate(v.date)) }}</p>
          </div>
          <span class="rounded-md bg-theater-accent/15 px-2 py-0.5 font-mono text-sm font-semibold text-theater-accent">
            {{ formatSeat(v.seatNumber) }}
          </span>
          <div class="flex shrink-0 gap-3 text-xs text-theater-muted">
            <button class="hover:text-theater-text" @click="openEdit(v)">Edit</button>
            <button class="hover:text-red-400" @click="remove(v.id)">Hapus</button>
          </div>
        </li>
      </ul>
    </section>

    <div
      v-if="!theaterStore.pageItems.length"
      class="rounded-xl border border-dashed border-theater-line-strong p-8 text-center text-sm text-theater-muted"
    >
      Belum ada riwayat nonton.
    </div>

    <div v-if="theaterStore.pageTotalPages > 1" class="flex items-center justify-between gap-3">
      <TheaterButton
        variant="ghost"
        :disabled="theaterStore.pageNumber <= 1"
        @click="goToPage(theaterStore.pageNumber - 1)"
      >
        ← Sebelumnya
      </TheaterButton>
      <p class="text-xs text-theater-muted">
        Halaman {{ theaterStore.pageNumber }} dari {{ theaterStore.pageTotalPages }}
      </p>
      <TheaterButton
        variant="ghost"
        :disabled="theaterStore.pageNumber >= theaterStore.pageTotalPages"
        @click="goToPage(theaterStore.pageNumber + 1)"
      >
        Berikutnya →
      </TheaterButton>
    </div>

    <TheaterVisitFormModal v-if="showModal" :visit="editingVisit" @close="showModal = false" />
  </div>
</template>
