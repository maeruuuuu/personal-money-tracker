import { desc, sql } from 'drizzle-orm'
import { useDb } from '../../db/client'
import { theaterVisits } from '../../db/schema'
import { theaterVisitsQuery } from '../../utils/theater'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const db = useDb()

  const page = Math.max(1, Number(query.page) || 1)
  const pageSize = Math.max(1, Math.min(100, Number(query.pageSize) || 20))

  const [items, [{ count }]] = await Promise.all([
    theaterVisitsQuery()
      .orderBy(desc(theaterVisits.date), desc(theaterVisits.showTime), desc(theaterVisits.id))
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
