import { count, eq } from 'drizzle-orm'
import { useDb } from '../../../db/client'
import { teams, theaterVisits } from '../../../db/schema'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const db = useDb()

  const [{ visitCount }] = await db
    .select({ visitCount: count() })
    .from(theaterVisits)
    .where(eq(theaterVisits.teamId, id))
  if (visitCount > 0) {
    throw createError({
      statusCode: 409,
      statusMessage: `Team sudah dipakai di ${visitCount} riwayat nonton. Nonaktifkan saja.`
    })
  }

  const [team] = await db.delete(teams).where(eq(teams.id, id)).returning()
  if (!team) {
    throw createError({ statusCode: 404, statusMessage: 'Team tidak ditemukan' })
  }
  return { success: true }
})
