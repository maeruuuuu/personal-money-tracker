import { inArray } from 'drizzle-orm'
import { useDb } from '../../../db/client'
import { setlists, teams, theaterVisits } from '../../../db/schema'
import { theaterVisitBulkSchema } from '../../../utils/schemas'
import { theaterVisitsQuery } from '../../../utils/theater'
import { findBulkDuplicates } from '../../../../shared/utils/theaterBulk'

const CHUNK_SIZE = 100

export default defineEventHandler(async (event) => {
  const { items, confirmDuplicate } = await readValidatedBody(event, theaterVisitBulkSchema.parse)
  const db = useDb()

  const setlistIds = [...new Set(items.map((i) => i.setlistId))]
  const teamIds = [...new Set(items.map((i) => i.teamId).filter((id) => id !== null))]
  const [foundSetlists, foundTeams] = await Promise.all([
    db.select({ id: setlists.id }).from(setlists).where(inArray(setlists.id, setlistIds)),
    teamIds.length ? db.select({ id: teams.id }).from(teams).where(inArray(teams.id, teamIds)) : []
  ])
  if (foundSetlists.length !== setlistIds.length) {
    throw createError({ statusCode: 400, statusMessage: 'Ada setlist yang tidak ditemukan' })
  }
  if (foundTeams.length !== teamIds.length) {
    throw createError({ statusCode: 400, statusMessage: 'Ada team yang tidak ditemukan' })
  }

  if (!confirmDuplicate) {
    const dates = [...new Set(items.map((i) => i.date))]
    const existing = await theaterVisitsQuery().where(inArray(theaterVisits.date, dates))
    const duplicates = findBulkDuplicates(items, existing)
    if (duplicates.length) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Kemungkinan duplikat',
        data: { code: 'DUPLICATE_BULK', duplicates }
      })
    }
  }

  await db.transaction(async (tx) => {
    for (let i = 0; i < items.length; i += CHUNK_SIZE) {
      await tx.insert(theaterVisits).values(items.slice(i, i + CHUNK_SIZE))
    }
  })

  return { inserted: items.length }
})
