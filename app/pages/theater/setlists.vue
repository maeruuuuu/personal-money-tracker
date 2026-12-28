<script setup lang="ts">
import type { Setlist } from '~/stores/theater'
import { SETLIST_KINDS } from '~~/shared/utils/shows'

definePageMeta({ layout: 'theater' })

const theaterStore = useTheaterStore()

await theaterStore.fetchSetlists()

const showModal = ref(false)
const editingSetlist = ref<Setlist | null>(null)

const maxVisitCount = computed(() => Math.max(1, ...theaterStore.setlists.map((s) => s.visitCount)))

// Dikelompokkan per tipe; kelompok tanpa setlist tidak ditampilkan
const groups = computed(() =>
  SETLIST_KINDS.map((k) => ({ ...k, items: theaterStore.setlists.filter((s) => s.kind === k.value) })).filter(
    (g) => g.items.length
  )
)

function openCreate() {
  editingSetlist.value = null
  showModal.value = true
}

function openEdit(setlist: Setlist) {
  editingSetlist.value = setlist
  showModal.value = true
}

async function toggleStatus(setlist: Setlist) {
  await theaterStore.updateSetlist(setlist.id, { status: setlist.status === 'active' ? 'inactive' : 'active' })
}

async function remove(setlist: Setlist) {
  if (!confirm(`Hapus setlist "${setlist.name}"?`)) return
  try {
    await theaterStore.removeSetlist(setlist.id)
  } catch (error: any) {
    alert(error?.data?.statusMessage || 'Setlist tidak bisa dihapus.')
  }
}
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6">
    <div class="flex items-end justify-between">
      <div>
        <p class="text-xs uppercase tracking-[0.25em] text-theater-muted">Setlist</p>
        <h1 class="mt-1 text-2xl font-semibold">{{ theaterStore.activeSetlists.length }} setlist aktif</h1>
      </div>
      <TheaterButton @click="openCreate">+ Tambah</TheaterButton>
    </div>

    <section v-for="g in groups" :key="g.value">
      <h2 class="mb-2 flex items-baseline justify-between px-1 text-sm">
        <span class="font-medium">{{ g.label }}</span>
        <span class="text-xs text-theater-muted">{{ g.items.length }} setlist</span>
      </h2>
      <ul
        class="divide-y divide-theater-line overflow-hidden rounded-xl border border-theater-line bg-theater-surface"
      >
        <li
          v-for="s in g.items"
          :key="s.id"
          class="px-4 py-3"
          :class="{ 'opacity-50': s.status === 'inactive' }"
        >
          <div class="flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="flex items-center gap-2 truncate text-sm">
                {{ s.name }}
                <span v-if="s.status === 'inactive'" class="rounded-full bg-theater-line px-2 py-0.5 text-[10px]">
                  Nonaktif
                </span>
              </p>
              <p class="mt-0.5 text-xs text-theater-muted">
                {{ s.visitCount }}× ditonton
                <template v-if="s.lastVisitDate"> · terakhir {{ formatDate(s.lastVisitDate) }}</template>
              </p>
            </div>
            <div class="flex shrink-0 gap-3 text-xs text-theater-muted">
              <button class="hover:text-theater-text" @click="openEdit(s)">Edit</button>
              <button class="hover:text-theater-text" @click="toggleStatus(s)">
                {{ s.status === 'active' ? 'Nonaktifkan' : 'Aktifkan' }}
              </button>
              <button class="hover:text-red-400" @click="remove(s)">Hapus</button>
            </div>
          </div>
          <div class="mt-2 h-1 rounded-full bg-theater-line">
            <div
              v-if="s.visitCount"
              class="h-full rounded-full bg-theater-accent"
              :style="{ width: `${(s.visitCount / maxVisitCount) * 100}%` }"
            />
          </div>
        </li>
      </ul>
    </section>
    <div
      v-if="!theaterStore.setlists.length"
      class="rounded-xl border border-dashed border-theater-line-strong p-8 text-center text-sm text-theater-muted"
    >
      Belum ada setlist. Tambahkan setlist pertama, misalnya "Pajama Drive".
    </div>

    <TheaterSetlistFormModal v-if="showModal" :setlist="editingSetlist" @close="showModal = false" />
  </div>
</template>
