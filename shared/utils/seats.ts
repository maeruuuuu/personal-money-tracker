// Denah JKT48 Theater: baris A-J (A paling dekat panggung), 4 blok dipisah 3 lorong.
// Blok kiri rata kanan (menempel lorong), blok kanan rata kiri; nomor kursi berurutan dari kiri ke kanan.
export const SEAT_ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] as const
export type SeatRow = (typeof SEAT_ROWS)[number]

// Lebar maksimum tiap blok (dalam kolom), kiri ke kanan
export const BLOCK_WIDTHS = [8, 6, 6, 8] as const

// Jumlah kursi per blok untuk tiap baris
export const SEAT_LAYOUT: Record<SeatRow, readonly [number, number, number, number]> = {
  A: [4, 6, 6, 6],
  B: [5, 6, 6, 6],
  C: [6, 6, 6, 7],
  D: [7, 6, 6, 7],
  E: [7, 6, 6, 7],
  F: [8, 6, 6, 8],
  G: [8, 6, 6, 8],
  H: [8, 6, 6, 7],
  I: [8, 6, 6, 6],
  J: [8, 6, 6, 6]
}

export function seatsInRow(row: SeatRow) {
  return SEAT_LAYOUT[row].reduce((sum, n) => sum + n, 0)
}

export const TOTAL_SEATS = SEAT_ROWS.reduce((sum, row) => sum + seatsInRow(row), 0)

// Jumlah tingkat warna heatmap (di luar "belum pernah")
export const SEAT_LEVELS = 5

// Posisi kursi per blok untuk menggambar denah; null = tidak ada kursi di slot itu
export function rowBlocks(row: SeatRow) {
  let next = 1
  return SEAT_LAYOUT[row].map((count, block) => {
    const seats = Array.from({ length: count }, () => next++)
    const padding = Array<null>(BLOCK_WIDTHS[block] - count).fill(null)
    // Blok paling kiri rata kanan, blok paling kanan rata kiri
    return block === 0 ? [...padding, ...seats] : [...seats, ...padding]
  })
}

// Terima "a12", "A-12", " A 12 " → "A12"
export function normalizeSeat(seat: string) {
  return seat.trim().toUpperCase().replace(/[\s-]/g, '')
}

export function parseSeat(seat: string) {
  const code = normalizeSeat(seat)
  const match = /^([A-J])([1-9]\d?)$/.exec(code)
  if (!match) return null
  const row = match[1] as SeatRow
  const number = Number(match[2])
  if (number > seatsInRow(row)) return null
  return { code, row, number }
}

export function isValidSeat(seat: string) {
  return parseSeat(seat) !== null
}

// 0 = belum pernah; 1..SEAT_LEVELS dibagi rata dari 1x sampai jumlah terbanyak
export function seatLevel(count: number, max: number) {
  if (count <= 0) return 0
  if (max <= 1) return SEAT_LEVELS
  return 1 + Math.round(((count - 1) / (max - 1)) * (SEAT_LEVELS - 1))
}

// Tampilan mengikuti denah resmi: "D11" → "D-11". Kode di luar denah ditampilkan apa adanya.
export function formatSeat(seat: string) {
  const parsed = parseSeat(seat)
  return parsed ? `${parsed.row}-${parsed.number}` : seat
}

export const BLOCK_NAMES = ['Kiri', 'Tengah kiri', 'Tengah kanan', 'Kanan'] as const

// Zona jarak dari panggung
export const SEAT_ZONES = [
  { name: 'Depan', rows: ['A', 'B', 'C'] },
  { name: 'Tengah', rows: ['D', 'E', 'F', 'G'] },
  { name: 'Belakang', rows: ['H', 'I', 'J'] }
] as const

// Indeks blok (0-3) tempat sebuah kursi berada
export function seatBlock(row: SeatRow, number: number) {
  let last = 0
  const counts = SEAT_LAYOUT[row]
  for (let block = 0; block < counts.length; block++) {
    last += counts[block]
    if (number <= last) return block
  }
  return counts.length - 1
}

export function seatZone(row: SeatRow) {
  return SEAT_ZONES.findIndex((z) => (z.rows as readonly string[]).includes(row))
}

export function allSeatCodes() {
  return SEAT_ROWS.flatMap((row) => Array.from({ length: seatsInRow(row) }, (_, i) => `${row}${i + 1}`))
}
