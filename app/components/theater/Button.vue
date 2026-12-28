<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'ghost'
    type?: 'button' | 'submit'
  }>(),
  { variant: 'primary', type: 'button' }
)
</script>

<template>
  <button
    :type="type"
    class="rounded-md px-3 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theater-accent disabled:cursor-not-allowed disabled:opacity-40"
    :class="
      variant === 'primary'
        ? 'bg-theater-accent text-theater-bg hover:brightness-110'
        : 'border border-theater-line-strong bg-transparent text-theater-text hover:bg-theater-line'
    "
  >
    <slot />
  </button>
</template>
