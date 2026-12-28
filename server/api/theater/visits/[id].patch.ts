import { eq } from 'drizzle-orm'
import { useDb } from '../../../db/client'
import { theaterVisits } from '../../../db/schema'
import { theaterVisitPatchSchema } from '../../../utils/schemas'
import {
  assertSetlistExists,
  assertTeamExists,
  duplicateVisitError,
  findPossibleDuplicates
} from '../../../utils/theater'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const { confirmDuplicate, ...data } = await readValidatedBody(event, theaterVisitPatchSchema.parse)
  const db = useDb()

  const [current] = await db.select().from(theaterVisits).where(eq(theaterVisits.id, id))
  if (!current) {
    throw createError({ statusCode: 404, statusMessage: 'Riwayat nonton tidak ditemukan' })
  }

  if (data.setlistId !== undefined) await assertSetlistExists(data.setlistId)
  if (data.teamId != null) await assertTeamExists(data.teamId)

  // Cek duplikat hanya kalau tanggal atau jamnya berubah
  const dateOrTimeChanged =
    (data.date !== undefined && data.date !== current.date) ||
    (data.showTime !== undefined && data.showTime !== current.showTime)
  if (dateOrTimeChanged && !confirmDuplicate) {
    const candidate = {
      date: data.date ?? current.date,
      showTime: data.showTime !== undefined ? data.showTime : current.showTime
    }
    const duplicates = await findPossibleDuplicates(candidate, id)
    if (duplicates.length) throw duplicateVisitError(duplicates)
  }

  const [visit] = await db.update(theaterVisits).set(data).where(eq(theaterVisits.id, id)).returning()
  return visit
})
