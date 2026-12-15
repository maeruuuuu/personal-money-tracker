<script setup lang="ts">
defineProps<{
  label?: string
  type?: string
  placeholder?: string
  required?: boolean
}>()

const model = defineModel<string | number>()
</script>

<template>
  <label class="block">
    <span v-if="label" class="mb-1 block text-xs font-medium text-theater-muted">{{ label }}</span>
    <input
      v-model="model"
      :type="type || 'text'"
      :placeholder="placeholder"
      :required="required"
      class="w-full rounded-md border border-theater-line-strong bg-theater-surface px-3 py-2 text-sm text-theater-text placeholder:text-theater-muted/60 focus:border-theater-accent focus:outline-none"
    />
  </label>
</template>
