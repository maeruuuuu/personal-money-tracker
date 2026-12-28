<script setup lang="ts">
import type { Setlist, SetlistKind } from '~/stores/theater'
import { SETLIST_KINDS } from '~~/shared/utils/shows'

const props = defineProps<{ setlist?: Setlist | null }>()
const emit = defineEmits<{ close: [] }>()

const theaterStore = useTheaterStore()

const isEditing = computed(() => Boolean(props.setlist))
const submitting = ref(false)
const errorMessage = ref('')

const form = reactive({
  name: props.setlist?.name ?? '',
  kind: props.setlist?.kind ?? 'theater',
  status: props.setlist?.status ?? 'active'
})

async function submit() {
  submitting.value = true
  errorMessage.value = ''
  try {
    const payload = {
      name: form.name.trim(),
      kind: form.kind as SetlistKind,
      status: form.status as 'active' | 'inactive'
    }
    if (isEditing.value && props.setlist) {
      await theaterStore.updateSetlist(props.setlist.id, payload)
    } else {
      await theaterStore.createSetlist(payload)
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
  <TheaterModal :title="isEditing ? 'Edit Setlist' : 'Tambah Setlist'" @close="emit('close')">
    <form class="space-y-4" @submit.prevent="submit">
      <TheaterInput v-model="form.name" label="Nama Setlist" required />
      <TheaterSelect
        v-model="form.kind"
        label="Tipe"
        :options="SETLIST_KINDS.map((k) => ({ label: k.label, value: k.value }))"
      />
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
