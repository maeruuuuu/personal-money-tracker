import { asc, count, eq, max } from 'drizzle-orm'
import { useDb } from '../../../db/client'
import { teams, theaterVisits } from '../../../db/schema'

export default defineEventHandler(async () => {
  const db = useDb()

  return db
    .select({
      id: teams.id,
      name: teams.name,
      status: teams.status,
      createdAt: teams.createdAt,
      visitCount: count(theaterVisits.id),
      lastVisitDate: max(theaterVisits.date)
    })
    .from(teams)
    .leftJoin(theaterVisits, eq(theaterVisits.teamId, teams.id))
    .groupBy(teams.id)
    .orderBy(asc(teams.status), asc(teams.name))
})
