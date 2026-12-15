import { desc, eq, sql } from 'drizzle-orm'
import { useDb } from '../../db/client'
import { setlists, theaterVisits } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const db = useDb()

  const page = Math.max(1, Number(query.page) || 1)
  const pageSize = Math.max(1, Math.min(100, Number(query.pageSize) || 20))

  const [items, [{ count }]] = await Promise.all([
    db
      .select({
        id: theaterVisits.id,
        setlistId: theaterVisits.setlistId,
        setlistName: setlists.name,
        date: theaterVisits.date,
        seatNumber: theaterVisits.seatNumber,
        createdAt: theaterVisits.createdAt
      })
      .from(theaterVisits)
      .innerJoin(setlists, eq(theaterVisits.setlistId, setlists.id))
      .orderBy(desc(theaterVisits.date), desc(theaterVisits.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ count: sql<number>`count(*)` }).from(theaterVisits)
  ])

  const total = Number(count)

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize))
  }
})
