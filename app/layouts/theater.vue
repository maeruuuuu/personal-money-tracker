<script setup lang="ts">
const route = useRoute()

const navItems = [
  { to: '/theater', label: 'Dashboard' },
  { to: '/theater/visits', label: 'Riwayat' },
  { to: '/theater/setlists', label: 'Setlist' }
]

// Supaya area di luar halaman (overscroll di HP) ikut gelap, dan kembali normal saat keluar dari Theater
useHead({ bodyAttrs: { style: 'background-color:#0f0e15' } })

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await navigateTo('/login')
}
</script>

<template>
  <div class="min-h-screen bg-theater-bg font-sans text-theater-text [color-scheme:dark]">
    <header class="border-b border-theater-line bg-theater-surface">
      <div class="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
        <nav class="flex items-center gap-5 text-sm">
          <span class="flex items-center gap-2 font-semibold tracking-wide">
            <span class="h-2 w-2 rounded-full bg-theater-accent" />
            Theater
          </span>
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="border-b-2 border-transparent py-0.5 text-theater-muted transition-colors hover:text-theater-text"
            :class="{ '!border-theater-highlight !text-theater-text': route.path === item.to }"
          >
            {{ item.label }}
          </NuxtLink>
        </nav>
        <div class="flex items-center gap-4 text-sm text-theater-muted">
          <NuxtLink to="/" class="transition-colors hover:text-theater-text">Money Tracker</NuxtLink>
          <button class="transition-colors hover:text-theater-text" @click="logout">Logout</button>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-5xl px-4 py-8">
      <slot />
    </main>
  </div>
</template>
