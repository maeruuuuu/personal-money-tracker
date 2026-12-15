import { desc, eq } from 'drizzle-orm'
import { useDb } from '../db/client'
import { setlists, theaterVisits } from '../db/schema'
import { SEAT_ROWS, type SeatRow, parseSeat } from '../../shared/utils/seats'

export interface TheaterVisitRow {
  id: number
  setlistId: number
  setlistName: string
  date: string
  seatNumber: string
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function yearOf(date: string) {
  return Number(date.slice(0, 4))
}

function monthOf(date: string) {
  return Number(date.slice(5, 7))
}

// Senin = 0 ... Minggu = 6. Dihitung dari tanggal kalender, tidak bergantung zona waktu server.
export function weekdayIndex(date: string) {
  const day = new Date(Date.UTC(yearOf(date), monthOf(date) - 1, Number(date.slice(8, 10)))).getUTCDay()
  return (day + 6) % 7
}

export function filterByYear<T extends { date: string }>(visits: T[], year?: number) {
  return year ? visits.filter((v) => yearOf(v.date) === year) : visits
}

export function countBySetlist(visits: TheaterVisitRow[]) {
  const map = new Map<number, { setlistId: number; name: string; count: number }>()
  for (const v of visits) {
    const entry = map.get(v.setlistId) ?? { setlistId: v.setlistId, name: v.setlistName, count: 0 }
    entry.count += 1
    map.set(v.setlistId, entry)
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

// Kursi di luar denah A1-J22 (data lama) tidak dihitung di peta, tapi tetap masuk total
export function countBySeat(visits: { seatNumber: string }[]) {
  const counts: Record<string, number> = {}
  for (const v of visits) {
    const seat = parseSeat(v.seatNumber)
    if (seat) counts[seat.code] = (counts[seat.code] ?? 0) + 1
  }
  return counts
}

function seatOrder(code: string) {
  return SEAT_ROWS.indexOf(code[0] as SeatRow) * 100 + Number(code.slice(1))
}

export function rankSeats(seatCounts: Record<string, number>, limit = 5) {
  return Object.entries(seatCounts)
    .map(([seat, count]) => ({ seat, count }))
    .sort((a, b) => b.count - a.count || seatOrder(a.seat) - seatOrder(b.seat))
    .slice(0, limit)
}

export function countByRow(seatCounts: Record<string, number>) {
  return SEAT_ROWS.map((row) => ({
    row,
    count: Object.entries(seatCounts)
      .filter(([seat]) => seat[0] === row)
      .reduce((sum, [, count]) => sum + count, 0)
  }))
}

export function countByWeekday(visits: { date: string }[]) {
  const counts = Array<number>(7).fill(0)
  for (const v of visits) counts[weekdayIndex(v.date)] += 1
  return counts
}

export function listYears(visits: { date: string }[], currentYear: number) {
  const years = new Set<number>([currentYear])
  for (const v of visits) years.add(yearOf(v.date))
  return [...years].sort((a, b) => b - a)
}

// Dengan tahun: 12 bulan di tahun itu. Tanpa tahun: satu batang per tahun, dari tahun pertama sampai sekarang.
export function buildTimeline(visits: { date: string }[], currentYear: number, year?: number) {
  if (year) {
    const counts = Array<number>(12).fill(0)
    for (const v of visits) {
      if (yearOf(v.date) === year) counts[monthOf(v.date) - 1] += 1
    }
    return { labels: MONTH_LABELS, counts }
  }

  const years = listYears(visits, currentYear).reverse()
  const first = years[0]
  const labels: string[] = []
  const counts: number[] = []
  for (let y = first; y <= currentYear; y++) {
    labels.push(String(y))
    counts.push(visits.filter((v) => yearOf(v.date) === y).length)
  }
  return { labels, counts }
}

export function buildDashboard(visits: TheaterVisitRow[], currentYear: number, year?: number) {
  const scoped = filterByYear(visits, year)
  const perSetlist = countBySetlist(scoped)
  const seatCounts = countBySeat(scoped)

  return {
    year: year ?? null,
    years: listYears(visits, currentYear),
    total: scoped.length,
    uniqueSetlists: perSetlist.length,
    uniqueSeats: Object.keys(seatCounts).length,
    lastVisitDate: visits[0]?.date ?? null,
    perSetlist,
    seatCounts,
    topSeats: rankSeats(seatCounts),
    rowCounts: countByRow(seatCounts),
    weekdayCounts: countByWeekday(scoped),
    timeline: buildTimeline(visits, currentYear, year),
    recent: visits.slice(0, 5)
  }
}

export async function getAllTheaterVisits(): Promise<TheaterVisitRow[]> {
  const db = useDb()

  return db
    .select({
      id: theaterVisits.id,
      setlistId: theaterVisits.setlistId,
      setlistName: setlists.name,
      date: theaterVisits.date,
      seatNumber: theaterVisits.seatNumber
    })
    .from(theaterVisits)
    .innerJoin(setlists, eq(theaterVisits.setlistId, setlists.id))
    .orderBy(desc(theaterVisits.date), desc(theaterVisits.id))
}

export async function assertSetlistExists(setlistId: number) {
  const db = useDb()
  const [setlist] = await db.select({ id: setlists.id }).from(setlists).where(eq(setlists.id, setlistId))
  if (!setlist) {
    throw createError({ statusCode: 400, statusMessage: 'Setlist tidak ditemukan' })
  }
}

export async function assertSetlistNameAvailable(name: string, exceptId?: number) {
  const db = useDb()
  const rows = await db.select({ id: setlists.id, name: setlists.name }).from(setlists)
  const taken = rows.some((r) => r.id !== exceptId && r.name.toLowerCase() === name.toLowerCase())
  if (taken) {
    throw createError({ statusCode: 409, statusMessage: 'Nama setlist sudah ada' })
  }
}
