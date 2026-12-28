<script setup lang="ts">
defineProps<{
  label?: string
  options: { label: string; value: string | number }[]
  required?: boolean
}>()

const model = defineModel<string | number>()
</script>

<template>
  <label class="block">
    <span v-if="label" class="mb-1 block text-xs font-medium text-theater-muted">{{ label }}</span>
    <select
      v-model="model"
      :required="required"
      class="w-full rounded-md border border-theater-line-strong bg-theater-surface px-3 py-2 text-sm text-theater-text focus:border-theater-accent focus:outline-none"
    >
      <option v-for="opt in options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
    </select>
  </label>
</template>
