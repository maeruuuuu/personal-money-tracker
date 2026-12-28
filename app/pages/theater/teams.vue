<script setup lang="ts">
import type { Team } from '~/stores/theater'

definePageMeta({ layout: 'theater' })

const theaterStore = useTheaterStore()

await theaterStore.fetchTeams()

const showModal = ref(false)
const editingTeam = ref<Team | null>(null)

const maxVisitCount = computed(() => Math.max(1, ...theaterStore.teams.map((s) => s.visitCount)))

function openCreate() {
  editingTeam.value = null
  showModal.value = true
}

function openEdit(team: Team) {
  editingTeam.value = team
  showModal.value = true
}

async function toggleStatus(team: Team) {
  await theaterStore.updateTeam(team.id, { status: team.status === 'active' ? 'inactive' : 'active' })
}

async function remove(team: Team) {
  if (!confirm(`Hapus team "${team.name}"?`)) return
  try {
    await theaterStore.removeTeam(team.id)
  } catch (error: any) {
    alert(error?.data?.statusMessage || 'Team tidak bisa dihapus.')
  }
}
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6">
    <div class="flex items-end justify-between">
      <div>
        <p class="text-xs uppercase tracking-[0.25em] text-theater-muted">Team</p>
        <h1 class="mt-1 text-2xl font-semibold">{{ theaterStore.activeTeams.length }} team aktif</h1>
      </div>
      <TheaterButton @click="openCreate">+ Tambah</TheaterButton>
    </div>

    <ul
      v-if="theaterStore.teams.length"
      class="divide-y divide-theater-line overflow-hidden rounded-xl border border-theater-line bg-theater-surface"
    >
      <li
        v-for="s in theaterStore.teams"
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
    <div
      v-else
      class="rounded-xl border border-dashed border-theater-line-strong p-8 text-center text-sm text-theater-muted"
    >
      Belum ada team. Tambahkan team yang tampil di theater.
    </div>

    <TheaterTeamFormModal v-if="showModal" :team="editingTeam" @close="showModal = false" />
  </div>
</template>
