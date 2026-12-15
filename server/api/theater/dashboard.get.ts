import { buildDashboard, getAllTheaterVisits } from '../../utils/theater'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const year = typeof query.year === 'string' && /^\d{4}$/.test(query.year) ? Number(query.year) : undefined

  const visits = await getAllTheaterVisits()
  return buildDashboard(visits, new Date().getFullYear(), year)
})
