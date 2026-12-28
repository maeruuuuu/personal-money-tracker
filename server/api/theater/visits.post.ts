import { useDb } from '../../db/client'
import { theaterVisits } from '../../db/schema'
import { theaterVisitBodySchema } from '../../utils/schemas'
import { assertSetlistExists, assertTeamExists, duplicateVisitError, findPossibleDuplicates } from '../../utils/theater'

export default defineEventHandler(async (event) => {
  const { confirmDuplicate, ...data } = await readValidatedBody(event, theaterVisitBodySchema.parse)
  const db = useDb()

  await assertSetlistExists(data.setlistId)
  if (data.teamId !== null) await assertTeamExists(data.teamId)

  if (!confirmDuplicate) {
    const duplicates = await findPossibleDuplicates(data)
    if (duplicates.length) throw duplicateVisitError(duplicates)
  }

  const [visit] = await db.insert(theaterVisits).values(data).returning()
  return visit
})
