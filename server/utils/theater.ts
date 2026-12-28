import { desc, eq } from 'drizzle-orm'
import { useDb } from '../db/client'
import { setlists, teams, theaterVisits } from '../db/schema'
import { SEAT_ROWS, TOTAL_SEATS, type SeatRow, parseSeat, seatBlock, seatZone } from '../../shared/utils/seats'
import { SHOW_TYPES, isPossibleDuplicate } from '../../shared/utils/shows'

export interface TheaterVisitRow {
  id: number
  setlistId: number
  setlistName: string
  setlistKind: string
  teamId: number | null
  teamName: string | null
  showType: string
  showTime: string | null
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

export function countByKind(visits: { setlistKind: string }[]) {
  return {
    theater: visits.filter((v) => v.setlistKind === 'theater').length,
    event: visits.filter((v) => v.setlistKind === 'event').length
  }
}

// kind membatasi semua angka ke theater show atau event; rincian kindCounts dan daftar tahun tetap dari semua show
export function buildDashboard(allVisits: TheaterVisitRow[], currentYear: number, year?: number, kind?: string) {
  const kindCounts = countByKind(filterByYear(allVisits, year))
  const visits = kind ? allVisits.filter((v) => v.setlistKind === kind) : allVisits
  const scoped = filterByYear(visits, year)
  const perSetlist = countBySetlist(scoped)
  const seatCounts = countBySeat(scoped)

  return {
    year: year ?? null,
    kind: kind ?? null,
    kindCounts,
    years: listYears(allVisits, currentYear),
    total: scoped.length,
    uniqueSetlists: perSetlist.length,
    uniqueSeats: Object.keys(seatCounts).length,
    // Untuk mode "belum pernah": selalu sepanjang waktu, tidak ikut filter tahun
    seenSeats: Object.keys(countBySeat(visits)),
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

export const theaterVisitColumns = {
  id: theaterVisits.id,
  setlistId: theaterVisits.setlistId,
  setlistName: setlists.name,
  setlistKind: setlists.kind,
  teamId: theaterVisits.teamId,
  teamName: teams.name,
  showType: theaterVisits.showType,
  showTime: theaterVisits.showTime,
  date: theaterVisits.date,
  seatNumber: theaterVisits.seatNumber
}

export function theaterVisitsQuery() {
  return useDb()
    .select(theaterVisitColumns)
    .from(theaterVisits)
    .innerJoin(setlists, eq(theaterVisits.setlistId, setlists.id))
    .leftJoin(teams, eq(theaterVisits.teamId, teams.id))
}

export async function getAllTheaterVisits(): Promise<TheaterVisitRow[]> {
  return theaterVisitsQuery().orderBy(desc(theaterVisits.date), desc(theaterVisits.showTime), desc(theaterVisits.id))
}

export async function findPossibleDuplicates(candidate: { date: string; showTime: string | null }, excludeId?: number) {
  const rows = await theaterVisitsQuery().where(eq(theaterVisits.date, candidate.date))
  return rows.filter((r) => r.id !== excludeId && isPossibleDuplicate(candidate, r))
}

export function duplicateVisitError(duplicates: TheaterVisitRow[]) {
  return createError({
    statusCode: 409,
    statusMessage: 'Kemungkinan duplikat',
    data: { code: 'DUPLICATE_VISIT', duplicates }
  })
}

export async function assertSetlistExists(setlistId: number) {
  const db = useDb()
  const [setlist] = await db.select({ id: setlists.id }).from(setlists).where(eq(setlists.id, setlistId))
  if (!setlist) {
    throw createError({ statusCode: 400, statusMessage: 'Setlist tidak ditemukan' })
  }
}

export async function assertTeamExists(teamId: number) {
  const db = useDb()
  const [team] = await db.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId))
  if (!team) {
    throw createError({ statusCode: 400, statusMessage: 'Team tidak ditemukan' })
  }
}

export async function assertTeamNameAvailable(name: string, exceptId?: number) {
  const db = useDb()
  const rows = await db.select({ id: teams.id, name: teams.name }).from(teams)
  const taken = rows.some((r) => r.id !== exceptId && r.name.toLowerCase() === name.toLowerCase())
  if (taken) {
    throw createError({ statusCode: 409, statusMessage: 'Nama team sudah ada' })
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

// ---------- Recap tahunan ----------

const MILESTONES_BASE = [1, 10, 25, 50]

export function milestoneNumbers(upTo: number) {
  const result = MILESTONES_BASE.filter((n) => n <= upTo)
  for (let n = 100; n <= upTo; n += 50) result.push(n)
  return result
}

function dayNumber(date: string) {
  return Date.UTC(yearOf(date), monthOf(date) - 1, Number(date.slice(8, 10))) / 86_400_000
}

function byTimeAsc(a: TheaterVisitRow, b: TheaterVisitRow) {
  return a.date.localeCompare(b.date) || (a.showTime ?? '').localeCompare(b.showTime ?? '') || a.id - b.id
}

function topBy<T>(items: T[], key: (item: T) => string | null) {
  const counts = new Map<string, number>()
  for (const item of items) {
    const k = key(item)
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

export function longestMonthStreak(monthCounts: number[]) {
  let best = 0
  let run = 0
  for (const c of monthCounts) {
    run = c > 0 ? run + 1 : 0
    best = Math.max(best, run)
  }
  return best
}

export function longestGap(visits: { date: string }[]) {
  const dates = [...new Set(visits.map((v) => v.date))].sort()
  let best: { days: number; from: string; to: string } | null = null
  for (let i = 1; i < dates.length; i++) {
    const days = dayNumber(dates[i]) - dayNumber(dates[i - 1])
    if (!best || days > best.days) best = { days, from: dates[i - 1], to: dates[i] }
  }
  return best
}

// Hal yang pertama kali terjadi di tahun ini (setlist atau kursi yang belum pernah sebelumnya)
function firstTimesInYear<T>(asc: TheaterVisitRow[], year: number, key: (v: TheaterVisitRow) => T | null) {
  const seen = new Set<T>()
  const firsts: { value: T; date: string }[] = []
  for (const v of asc) {
    const k = key(v)
    if (k === null || seen.has(k)) continue
    seen.add(k)
    if (yearOf(v.date) === year) firsts.push({ value: k, date: v.date })
  }
  return firsts
}

export function buildRecap(visits: TheaterVisitRow[], currentYear: number, year: number) {
  const asc = [...visits].sort(byTimeAsc)
  const scoped = asc.filter((v) => yearOf(v.date) === year)
  const previous = asc.filter((v) => yearOf(v.date) === year - 1)
  const seatCounts = countBySeat(scoped)
  const parsedSeats = scoped.map((v) => parseSeat(v.seatNumber)).filter((s) => s !== null)

  const monthCounts = Array<number>(12).fill(0)
  for (const v of scoped) monthCounts[monthOf(v.date) - 1] += 1
  const busiest = Math.max(0, ...monthCounts)

  const weekdayCounts = countByWeekday(scoped)
  const bestWeekday = Math.max(0, ...weekdayCounts)

  const zoneCounts = [0, 0, 0]
  const blockCounts = [0, 0, 0, 0]
  for (const seat of parsedSeats) {
    zoneCounts[seatZone(seat.row)] += 1
    blockCounts[seatBlock(seat.row, seat.number)] += 1
  }
  const averageRow = parsedSeats.length
    ? parsedSeats.reduce((sum, s) => sum + SEAT_ROWS.indexOf(s.row) + 1, 0) / parsedSeats.length
    : null

  // Kursi yang pernah diduduki sepanjang waktu sampai akhir tahun ini
  const seatsUpToYear = Object.keys(countBySeat(asc.filter((v) => yearOf(v.date) <= year)))

  const milestones = milestoneNumbers(asc.length)
    .map((n) => ({ number: n, visit: asc[n - 1] }))
    .filter((m) => yearOf(m.visit.date) === year)
    .map((m) => ({ number: m.number, date: m.visit.date, setlistName: m.visit.setlistName }))

  return {
    year,
    years: listYears(visits, currentYear),
    total: scoped.length,
    kindCounts: countByKind(scoped),
    previousTotal: previous.length,
    firstShow: scoped[0] ?? null,
    lastShow: scoped.at(-1) ?? null,
    perSetlist: countBySetlist(scoped),
    newSetlists: firstTimesInYear(asc, year, (v) => v.setlistName).map((f) => ({ name: f.value, date: f.date })),
    teams: topBy(scoped, (v) => v.teamName),
    unknownTeamCount: scoped.filter((v) => !v.teamName).length,
    showTypes: SHOW_TYPES.map((t) => ({ ...t, count: scoped.filter((v) => v.showType === t.value).length })).filter(
      (t) => t.count > 0
    ),
    specialShows: scoped.filter((v) => v.showType !== 'regular'),
    times: topBy(scoped, (v) => v.showTime),
    seatCounts,
    topSeats: rankSeats(seatCounts),
    uniqueSeats: Object.keys(seatCounts).length,
    newSeats: firstTimesInYear(asc, year, (v) => parseSeat(v.seatNumber)?.code ?? null).length,
    seenSeats: seatsUpToYear,
    unseenSeats: TOTAL_SEATS - seatsUpToYear.length,
    zoneCounts,
    blockCounts,
    averageRow,
    monthCounts,
    busiestMonth: busiest ? monthCounts.indexOf(busiest) : null,
    weekdayCounts,
    favoriteWeekday: bestWeekday ? weekdayCounts.indexOf(bestWeekday) : null,
    longestMonthStreak: longestMonthStreak(monthCounts),
    longestGap: longestGap(scoped),
    milestones
  }
}
