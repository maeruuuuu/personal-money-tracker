<script setup lang="ts">
import type { Team } from '~/stores/theater'

const props = defineProps<{ team?: Team | null }>()
const emit = defineEmits<{ close: [] }>()

const theaterStore = useTheaterStore()

const isEditing = computed(() => Boolean(props.team))
const submitting = ref(false)
const errorMessage = ref('')

const form = reactive({
  name: props.team?.name ?? '',
  status: props.team?.status ?? 'active'
})

async function submit() {
  submitting.value = true
  errorMessage.value = ''
  try {
    const payload = { name: form.name.trim(), status: form.status as 'active' | 'inactive' }
    if (isEditing.value && props.team) {
      await theaterStore.updateTeam(props.team.id, payload)
    } else {
      await theaterStore.createTeam(payload)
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
  <TheaterModal :title="isEditing ? 'Edit Team' : 'Tambah Team'" @close="emit('close')">
    <form class="space-y-4" @submit.prevent="submit">
      <TheaterInput v-model="form.name" label="Nama Team" required />
      <TheaterSelect
        v-model="form.status"
        label="Status"
        :options="[
          { label: 'Aktif', value: 'active' },
          { label: 'Nonaktif', value: 'inactive' }
        ]"
      />
      <p v-if="errorMessage" class="text-sm text-red-400">{{ errorMessage }}</p>
      <TheaterButton type="submit" class="w-full" :disabled="submitting">
        {{ submitting ? 'Menyimpan...' : 'Simpan' }}
      </TheaterButton>
    </form>
  </TheaterModal>
</template>
