import { eq } from 'drizzle-orm'
import { useDb } from '../../../db/client'
import { theaterVisits } from '../../../db/schema'
import { theaterVisitPatchSchema } from '../../../utils/schemas'
import { assertSetlistExists } from '../../../utils/theater'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const body = await readValidatedBody(event, theaterVisitPatchSchema.parse)
  const db = useDb()

  if (body.setlistId !== undefined) await assertSetlistExists(body.setlistId)

  const [visit] = await db.update(theaterVisits).set(body).where(eq(theaterVisits.id, id)).returning()
  if (!visit) {
    throw createError({ statusCode: 404, statusMessage: 'Riwayat nonton tidak ditemukan' })
  }
  return visit
})
