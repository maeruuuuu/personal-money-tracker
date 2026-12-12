import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  modules: ['@pinia/nuxt'],

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [tailwindcss()]
  },

  // Nilai rahasia sengaja kosong: diisi saat runtime lewat env NUXT_AUTH_PASSWORD,
  // NUXT_SESSION_PASSWORD, dan NUXT_DATABASE_URL, supaya tidak ikut terbakar ke hasil build.
  runtimeConfig: {
    authPassword: '',
    sessionPassword: '',
    databaseUrl: 'file:./data/db.sqlite'
  }
})
