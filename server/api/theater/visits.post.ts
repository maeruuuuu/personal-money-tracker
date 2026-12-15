import { useDb } from '../../db/client'
import { theaterVisits } from '../../db/schema'
import { theaterVisitBodySchema } from '../../utils/schemas'
import { assertSetlistExists } from '../../utils/theater'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, theaterVisitBodySchema.parse)
  const db = useDb()

  await assertSetlistExists(body.setlistId)

  const [visit] = await db.insert(theaterVisits).values(body).returning()
  return visit
})
