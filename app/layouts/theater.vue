<script setup lang="ts">
const route = useRoute()

const navItems = [
  { to: '/theater', label: 'Dashboard' },
  { to: '/theater/recap', label: 'Recap' },
  { to: '/theater/visits', label: 'Riwayat' },
  { to: '/theater/setlists', label: 'Setlist' },
  { to: '/theater/teams', label: 'Team' }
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
      <!-- HP: merek + tautan di baris atas, menu di bawah (bisa digeser). Layar lebar: satu baris. -->
      <div class="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 px-4 pt-3 sm:flex-nowrap sm:py-3">
        <span class="order-1 flex items-center gap-2 text-sm font-semibold tracking-wide">
          <span class="h-2 w-2 rounded-full bg-theater-accent" />
          Theater
        </span>
        <nav
          class="order-3 -mx-4 flex w-[calc(100%+2rem)] gap-5 overflow-x-auto whitespace-nowrap px-4 py-2.5 text-sm sm:order-2 sm:mx-0 sm:mr-auto sm:w-auto sm:overflow-visible sm:p-0"
        >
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
        <div class="order-2 flex items-center gap-4 text-sm text-theater-muted sm:order-3">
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
