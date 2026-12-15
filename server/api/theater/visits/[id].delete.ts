import { eq } from 'drizzle-orm'
import { useDb } from '../../../db/client'
import { theaterVisits } from '../../../db/schema'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const db = useDb()

  const [visit] = await db.delete(theaterVisits).where(eq(theaterVisits.id, id)).returning()
  if (!visit) {
    throw createError({ statusCode: 404, statusMessage: 'Riwayat nonton tidak ditemukan' })
  }
  return { success: true }
})
