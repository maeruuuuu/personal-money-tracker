import { formatSeat, isValidSeat, normalizeSeat } from './seats'
import { SHOW_TIME_PATTERN, SHOW_TYPES, type ShowType, isPossibleDuplicate } from './shows'

// Terima "2026-03-10", "10/03/2026", "10-3-2026", "10.03.2026" → "2026-03-10"; tanggal yang tidak ada → null
export function normalizeDateInput(input: string) {
  const s = input.trim()
  let parts: [string, string, string] | null = null
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  const local = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s)
  if (iso) parts = [iso[1], iso[2], iso[3]]
  else if (local) parts = [local[3], local[2], local[1]]
  if (!parts) return null

  const [y, m, d] = parts.map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null
  return date.toISOString().slice(0, 10)
}

// "" → null (tidak dicatat); "19:00", "19.00", "9:30" → "HH:MM"; selain itu undefined (tidak valid)
export function normalizeTimeInput(input: string) {
  const s = input.trim()
  if (!s) return null
  const match = /^(\d{1,2})[:.](\d{2})$/.exec(s)
  if (!match) return undefined
  const time = `${match[1].padStart(2, '0')}:${match[2]}`
  return SHOW_TIME_PATTERN.test(time) ? time : undefined
}

// "" → reguler; cocokkan value atau label, tanpa membedakan huruf besar kecil; tidak dikenal → null
export function parseShowTypeInput(input: string): ShowType | null {
  const s = input.trim().toLowerCase()
  if (!s) return 'regular'
  const found = SHOW_TYPES.find((t) => t.value === s || t.label.toLowerCase() === s)
  return found?.value ?? null
}

function findByName<T extends { name: string }>(items: T[], name: string) {
  const key = name.trim().toLowerCase()
  return items.find((item) => item.name.trim().toLowerCase() === key)
}

export interface BulkTextRow {
  date: string
  setlistId: number
  seatNumber: string
  showTime: string
  teamId: number
  showType: ShowType
  problems: string[]
}

const HEADER_WORDS = ['tanggal', 'date']

// Satu show per baris: tanggal, setlist, kursi, jam, team, jenis (tiga terakhir opsional).
// Pemisah: tab (tempelan spreadsheet), titik koma, atau koma.
export function parseBulkText(
  text: string,
  lookup: { setlists: { id: number; name: string }[]; teams: { id: number; name: string }[] }
) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim())
  const rows: BulkTextRow[] = []

  for (const line of lines) {
    const separator = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ','
    const [rawDate = '', rawSetlist = '', rawSeat = '', rawTime = '', rawTeam = '', rawType = ''] = line
      .split(separator)
      .map((cell) => cell.trim())
    if (!rows.length && HEADER_WORDS.includes(rawDate.toLowerCase())) continue

    const problems: string[] = []
    const date = normalizeDateInput(rawDate)
    if (!date) problems.push(`Tanggal "${rawDate}" tidak dikenali`)

    const setlist = findByName(lookup.setlists, rawSetlist)
    if (!setlist) problems.push(`Setlist "${rawSetlist}" belum ada`)

    const seatNumber = normalizeSeat(rawSeat)
    if (!isValidSeat(seatNumber)) problems.push(`Kursi "${rawSeat}" tidak ada di denah`)

    const time = normalizeTimeInput(rawTime)
    if (time === undefined) problems.push(`Jam "${rawTime}" tidak dikenali`)

    const team = rawTeam ? findByName(lookup.teams, rawTeam) : null
    if (rawTeam && !team) problems.push(`Team "${rawTeam}" belum ada`)

    const showType = parseShowTypeInput(rawType)
    if (!showType) problems.push(`Jenis show "${rawType}" tidak dikenali`)

    rows.push({
      date: date ?? '',
      setlistId: setlist?.id ?? 0,
      seatNumber: isValidSeat(seatNumber) ? formatSeat(seatNumber) : rawSeat,
      showTime: time ?? '',
      teamId: team?.id ?? 0,
      showType: showType ?? 'regular',
      problems
    })
  }

  return rows
}

export interface BulkDuplicate<T> {
  index: number
  existing: T[]
  // Nomor baris (mulai 0) di batch yang sama yang bentrok dengan baris ini
  batchRows: number[]
}

// Cek tiap baris terhadap riwayat yang sudah ada, dan terhadap baris sebelumnya di batch yang sama
export function findBulkDuplicates<T extends { date: string; showTime: string | null }>(
  items: { date: string; showTime: string | null }[],
  existing: T[]
) {
  const result: BulkDuplicate<T>[] = []
  items.forEach((item, index) => {
    const existingMatches = existing.filter((e) => isPossibleDuplicate(item, e))
    const batchRows = items
      .slice(0, index)
      .map((other, j) => (isPossibleDuplicate(item, other) ? j : -1))
      .filter((j) => j >= 0)
    if (existingMatches.length || batchRows.length) result.push({ index, existing: existingMatches, batchRows })
  })
  return result
}
