<script setup lang="ts">
import type { TheaterVisit } from '~/stores/theater'
import { isValidSeat } from '~~/shared/utils/seats'

const props = defineProps<{ visit?: TheaterVisit | null }>()
const emit = defineEmits<{ close: [] }>()

const theaterStore = useTheaterStore()

const isEditing = computed(() => Boolean(props.visit))
const submitting = ref(false)
const errorMessage = ref('')

// Setlist nonaktif tetap muncul kalau sedang dipakai oleh riwayat yang diedit
const setlistOptions = computed(() =>
  theaterStore.setlists
    .filter((s) => s.status === 'active' || s.id === props.visit?.setlistId)
    .map((s) => ({ label: s.status === 'inactive' ? `${s.name} (nonaktif)` : s.name, value: s.id }))
)

const form = reactive({
  setlistId: props.visit?.setlistId ?? theaterStore.activeSetlists[0]?.id ?? 0,
  date: props.visit?.date ?? todayInputDate(),
  seatNumber: props.visit?.seatNumber ?? ''
})

async function submit() {
  submitting.value = true
  errorMessage.value = ''
  try {
    const payload = { setlistId: Number(form.setlistId), date: form.date, seatNumber: form.seatNumber.trim() }
    if (isEditing.value && props.visit) {
      await theaterStore.updateVisit(props.visit.id, payload)
    } else {
      await theaterStore.createVisit(payload)
    }
    emit('close')
  } catch (error: any) {
    errorMessage.value = error?.data?.statusMessage || 'Gagal menyimpan, coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <TheaterModal :title="isEditing ? 'Edit Riwayat Nonton' : 'Tambah Riwayat Nonton'" @close="emit('close')">
    <form class="space-y-4" @submit.prevent="submit">
      <TheaterSelect v-model="form.setlistId" label="Setlist" :options="setlistOptions" required />
      <TheaterInput v-model="form.date" type="date" label="Tanggal" required />
      <TheaterSeatPicker v-model="form.seatNumber" />
      <p v-if="errorMessage" class="text-sm text-red-400">{{ errorMessage }}</p>
      <TheaterButton type="submit" class="w-full" :disabled="submitting || !form.setlistId || !isValidSeat(form.seatNumber)">
        {{ submitting ? 'Menyimpan...' : 'Simpan' }}
      </TheaterButton>
    </form>
  </TheaterModal>
</template>
