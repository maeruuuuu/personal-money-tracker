import { count, eq } from 'drizzle-orm'
import { useDb } from '../../../db/client'
import { setlists, theaterVisits } from '../../../db/schema'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const db = useDb()

  const [{ visitCount }] = await db
    .select({ visitCount: count() })
    .from(theaterVisits)
    .where(eq(theaterVisits.setlistId, id))
  if (visitCount > 0) {
    throw createError({
      statusCode: 409,
      statusMessage: `Setlist sudah dipakai di ${visitCount} riwayat nonton. Nonaktifkan saja.`
    })
  }

  const [setlist] = await db.delete(setlists).where(eq(setlists.id, id)).returning()
  if (!setlist) {
    throw createError({ statusCode: 404, statusMessage: 'Setlist tidak ditemukan' })
  }
  return { success: true }
})
