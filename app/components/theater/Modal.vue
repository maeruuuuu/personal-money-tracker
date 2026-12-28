<script setup lang="ts">
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 [color-scheme:dark]"
      @click.self="emit('close')"
    >
      <div
        class="max-h-[90vh] w-full min-w-0 max-w-md overflow-y-auto rounded-lg border border-theater-line bg-theater-surface p-5 text-theater-text shadow-2xl"
      >
        <div class="mb-4 flex items-center justify-between">
          <h2 class="text-base font-semibold">{{ title }}</h2>
          <button
            class="rounded-md px-2 text-xl leading-none text-theater-muted hover:text-theater-text"
            aria-label="Tutup"
            @click="emit('close')"
          >
            ×
          </button>
        </div>
        <slot />
      </div>
    </div>
  </Teleport>
</template>
