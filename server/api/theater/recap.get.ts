import { buildRecap, getAllTheaterVisits } from '../../utils/theater'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const currentYear = new Date().getFullYear()
  const year = typeof query.year === 'string' && /^\d{4}$/.test(query.year) ? Number(query.year) : currentYear

  const visits = await getAllTheaterVisits()
  return buildRecap(visits, currentYear, year)
})
