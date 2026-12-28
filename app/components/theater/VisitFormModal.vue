<script setup lang="ts">
import type { TheaterVisit, TheaterVisitPayload } from '~/stores/theater'
import { formatSeat, isValidSeat } from '~~/shared/utils/seats'
import { SHOW_TIME_PATTERN, SHOW_TYPES } from '~~/shared/utils/shows'

const props = defineProps<{ visit?: TheaterVisit | null }>()
const emit = defineEmits<{ close: [] }>()

const theaterStore = useTheaterStore()

const NO_TEAM = 0

const isEditing = computed(() => Boolean(props.visit))
const submitting = ref(false)
const errorMessage = ref('')
const duplicates = ref<TheaterVisit[]>([])

// Setlist/team nonaktif tetap muncul kalau sedang dipakai oleh riwayat yang diedit
const setlistOptions = computed(() =>
  theaterStore.setlists
    .filter((s) => s.status === 'active' || s.id === props.visit?.setlistId)
    .map((s) => ({
      label: `${s.name}${s.kind === 'event' ? ' · Event' : ''}${s.status === 'inactive' ? ' (nonaktif)' : ''}`,
      value: s.id
    }))
)

const teamOptions = computed(() => [
  { label: '— Tidak dicatat —', value: NO_TEAM },
  ...theaterStore.teams
    .filter((t) => t.status === 'active' || t.id === props.visit?.teamId)
    .map((t) => ({ label: t.status === 'inactive' ? `${t.name} (nonaktif)` : t.name, value: t.id }))
])

const showTypeOptions = SHOW_TYPES.map((t) => ({ label: t.label, value: t.value }))

// Pintasan jam: jam yang paling sering dicatat, atau jam umum kalau belum ada data
const quickTimes = computed(() => {
  const counts = new Map<string, number>()
  for (const v of theaterStore.dashboard?.recent ?? []) {
    if (v.showTime) counts.set(v.showTime, (counts.get(v.showTime) ?? 0) + 1)
  }
  const used = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t)
  return [...new Set([...used, '14:00', '19:00'])].slice(0, 3).sort()
})

const form = reactive({
  setlistId: props.visit?.setlistId ?? theaterStore.activeSetlists[0]?.id ?? 0,
  teamId: props.visit?.teamId ?? NO_TEAM,
  showType: props.visit?.showType ?? 'regular',
  showTime: props.visit?.showTime ?? '',
  date: props.visit?.date ?? todayInputDate(),
  seatNumber: props.visit?.seatNumber ?? ''
})

// Ubah tanggal/jam: peringatan lama tidak berlaku lagi
watch(() => [form.date, form.showTime], () => (duplicates.value = []))

// Saat mencatat baru, isi team dari show terakhir setlist yang dipilih (masih bisa diganti)
const suggestedTeamId = computed(() => {
  const lastTeamId = theaterStore.setlists.find((s) => s.id === Number(form.setlistId))?.lastTeamId
  return theaterStore.activeTeams.some((t) => t.id === lastTeamId) ? lastTeamId! : null
})

if (!isEditing.value) {
  watch(
    suggestedTeamId,
    (teamId) => {
      if (teamId) form.teamId = teamId
    },
    { immediate: true }
  )
}

const canSubmit = computed(
  () =>
    !submitting.value &&
    Boolean(form.setlistId) &&
    isValidSeat(form.seatNumber) &&
    (!form.showTime || SHOW_TIME_PATTERN.test(form.showTime))
)

async function submit(confirmDuplicate = false) {
  submitting.value = true
  errorMessage.value = ''
  try {
    const payload: TheaterVisitPayload = {
      setlistId: Number(form.setlistId),
      teamId: Number(form.teamId) || null,
      showType: form.showType,
      showTime: form.showTime || null,
      date: form.date,
      seatNumber: form.seatNumber.trim(),
      confirmDuplicate
    }
    if (isEditing.value && props.visit) {
      await theaterStore.updateVisit(props.visit.id, payload)
    } else {
      await theaterStore.createVisit(payload)
    }
    emit('close')
  } catch (error: any) {
    if (error?.data?.data?.code === 'DUPLICATE_VISIT') {
      duplicates.value = error.data.data.duplicates
    } else {
      errorMessage.value = error?.data?.statusMessage || 'Gagal menyimpan, coba lagi.'
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <TheaterModal :title="isEditing ? 'Edit Riwayat Nonton' : 'Catat Nonton'" @close="emit('close')">
    <form class="space-y-4" @submit.prevent="submit()">
      <TheaterSelect v-model="form.setlistId" label="Setlist" :options="setlistOptions" required />

      <div class="grid grid-cols-2 gap-3">
        <TheaterSelect v-model="form.showType" label="Jenis show" :options="showTypeOptions" />
        <TheaterSelect v-model="form.teamId" label="Team" :options="teamOptions" />
      </div>
      <p
        v-if="!isEditing && suggestedTeamId && Number(form.teamId) === suggestedTeamId"
        class="-mt-2 text-[11px] text-theater-muted"
      >
        Team diisi dari show terakhir setlist ini.
      </p>
      <p v-if="!theaterStore.teams.length" class="-mt-2 text-[11px] text-theater-muted">
        Belum ada team.
        <NuxtLink to="/theater/teams" class="text-theater-accent hover:underline" @click="emit('close')">
          Tambah team →
        </NuxtLink>
      </p>

      <div class="grid grid-cols-2 gap-3">
        <TheaterInput v-model="form.date" type="date" label="Tanggal" required />
        <div>
          <TheaterInput v-model="form.showTime" type="time" label="Jam show (opsional)" />
          <div class="mt-1.5 flex gap-1">
            <button
              v-for="t in quickTimes"
              :key="t"
              type="button"
              class="rounded-md border px-2 py-0.5 text-[11px] tabular-nums transition"
              :class="
                form.showTime === t
                  ? 'border-theater-accent bg-theater-accent text-theater-bg'
                  : 'border-theater-line-strong text-theater-muted hover:text-theater-text'
              "
              @click="form.showTime = form.showTime === t ? '' : t"
            >
              {{ t }}
            </button>
          </div>
        </div>
      </div>

      <TheaterSeatPicker v-model="form.seatNumber" />

      <div
        v-if="duplicates.length"
        class="rounded-lg border border-theater-highlight/40 bg-theater-highlight/10 p-3 text-sm"
        role="alert"
      >
        <p class="font-medium text-theater-highlight">Mungkin sudah tercatat</p>
        <p class="mt-1 text-xs text-theater-muted">
          Sudah ada riwayat di tanggal {{ formatDate(form.date) }}{{ form.showTime ? ` jam ${form.showTime}` : '' }}:
        </p>
        <ul class="mt-2 space-y-1 text-xs">
          <li v-for="d in duplicates" :key="d.id" class="flex justify-between gap-2">
            <span class="truncate">{{ d.setlistName }}{{ d.showTime ? ` · ${d.showTime}` : '' }}</span>
            <span class="font-mono">{{ formatSeat(d.seatNumber) }}</span>
          </li>
        </ul>
        <div class="mt-3 flex gap-2">
          <TheaterButton :disabled="!canSubmit" @click="submit(true)">Tetap simpan</TheaterButton>
          <TheaterButton variant="ghost" @click="duplicates = []">Periksa lagi</TheaterButton>
        </div>
      </div>

      <p v-if="errorMessage" class="text-sm text-red-400">{{ errorMessage }}</p>
      <TheaterButton v-if="!duplicates.length" type="submit" class="w-full" :disabled="!canSubmit">
        {{ submitting ? 'Menyimpan...' : 'Simpan' }}
      </TheaterButton>
    </form>
  </TheaterModal>
</template>
