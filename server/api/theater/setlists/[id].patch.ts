import { eq } from 'drizzle-orm'
import { useDb } from '../../../db/client'
import { setlists } from '../../../db/schema'
import { setlistPatchSchema } from '../../../utils/schemas'
import { assertSetlistNameAvailable } from '../../../utils/theater'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const body = await readValidatedBody(event, setlistPatchSchema.parse)
  const db = useDb()

  if (body.name) await assertSetlistNameAvailable(body.name, id)

  const [setlist] = await db.update(setlists).set(body).where(eq(setlists.id, id)).returning()
  if (!setlist) {
    throw createError({ statusCode: 404, statusMessage: 'Setlist tidak ditemukan' })
  }
  return setlist
})
