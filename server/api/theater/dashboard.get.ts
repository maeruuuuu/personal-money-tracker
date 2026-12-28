import { buildDashboard, getAllTheaterVisits } from '../../utils/theater'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const year = typeof query.year === 'string' && /^\d{4}$/.test(query.year) ? Number(query.year) : undefined

  const visits = await getAllTheaterVisits()
  const kind = query.kind === 'theater' || query.kind === 'event' ? query.kind : undefined
  return buildDashboard(visits, new Date().getFullYear(), year, kind)
})
