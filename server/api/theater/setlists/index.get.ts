import { asc, count, eq, max, sql } from 'drizzle-orm'
import { useDb } from '../../../db/client'
import { setlists, theaterVisits } from '../../../db/schema'

export default defineEventHandler(async () => {
  const db = useDb()

  return db
    .select({
      id: setlists.id,
      name: setlists.name,
      kind: setlists.kind,
      status: setlists.status,
      createdAt: setlists.createdAt,
      visitCount: count(theaterVisits.id),
      lastVisitDate: max(theaterVisits.date),
      // Team dari show terakhir setlist ini yang mencatat team, untuk mengisi form otomatis
      lastTeamId: sql<number | null>`(
        select tv.team_id from theater_visits tv
        where tv.setlist_id = ${setlists.id} and tv.team_id is not null
        order by tv.date desc, tv.show_time desc, tv.id desc
        limit 1
      )`
    })
    .from(setlists)
    .leftJoin(theaterVisits, eq(theaterVisits.setlistId, setlists.id))
    .groupBy(setlists.id)
    .orderBy(asc(setlists.status), asc(setlists.name))
})
