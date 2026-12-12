const MIN_SESSION_PASSWORD_LENGTH = 32

export default defineNitroPlugin(() => {
  const config = useRuntimeConfig()
  const problems: string[] = []

  if (!config.authPassword) {
    problems.push('NUXT_AUTH_PASSWORD belum diisi')
  }
  if (config.sessionPassword.length < MIN_SESSION_PASSWORD_LENGTH) {
    problems.push(`NUXT_SESSION_PASSWORD wajib diisi minimal ${MIN_SESSION_PASSWORD_LENGTH} karakter`)
  }

  if (problems.length) {
    throw new Error(`Konfigurasi tidak valid: ${problems.join('; ')}`)
  }
})
