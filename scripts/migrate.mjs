// Menjalankan migration Drizzle tanpa drizzle-kit, supaya bisa dipakai di server produksi.
// Di repo: node scripts/migrate.mjs. Di server, deploy.sh menyalinnya ke <release>/server/migrate.mjs
// dan folder migration ada di <release>/drizzle, jadi path relatif '../drizzle' berlaku di keduanya.
import { fileURLToPath } from 'node:url'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'

const url = process.env.NUXT_DATABASE_URL || process.env.DATABASE_URL || 'file:./data/db.sqlite'
const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url))

const client = createClient({ url })

try {
  await migrate(drizzle(client), { migrationsFolder })
  console.log(`Migration selesai: ${url}`)
} finally {
  client.close()
}
