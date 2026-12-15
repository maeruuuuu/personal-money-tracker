import { asc, count, eq, max } from 'drizzle-orm'
import { useDb } from '../../../db/client'
import { setlists, theaterVisits } from '../../../db/schema'

export default defineEventHandler(async () => {
  const db = useDb()

  return db
    .select({
      id: setlists.id,
      name: setlists.name,
      status: setlists.status,
      createdAt: setlists.createdAt,
      visitCount: count(theaterVisits.id),
      lastVisitDate: max(theaterVisits.date)
    })
    .from(setlists)
    .leftJoin(theaterVisits, eq(theaterVisits.setlistId, setlists.id))
    .groupBy(setlists.id)
    .orderBy(asc(setlists.status), asc(setlists.name))
})
