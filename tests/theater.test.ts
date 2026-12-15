import { describe, it, expect } from 'vitest'
import {
  buildDashboard,
  buildTimeline,
  countBySeat,
  countBySetlist,
  countByRow,
  countByWeekday,
  listYears,
  rankSeats,
  weekdayIndex,
  type TheaterVisitRow
} from '../server/utils/theater'
import { formatSeat, parseSeat, rowBlocks, seatsInRow, seatLevel, SEAT_LEVELS, SEAT_ROWS, TOTAL_SEATS } from '../shared/utils/seats'
import { setlistBodySchema, theaterVisitBodySchema, theaterVisitPatchSchema } from '../server/utils/schemas'

function visit(id: number, setlistId: number, setlistName: string, date: string, seatNumber = 'A1'): TheaterVisitRow {
  return { id, setlistId, setlistName, date, seatNumber }
}

// Urutan sama seperti hasil query: tanggal terbaru dulu
const visits: TheaterVisitRow[] = [
  visit(5, 1, 'Pajama Drive', '2026-03-10'),
  visit(4, 2, 'Aitakatta', '2026-03-02'),
  visit(3, 1, 'Pajama Drive', '2026-01-15'),
  visit(2, 3, 'Boku no Taiyou', '2025-12-20'),
  visit(1, 1, 'Pajama Drive', '2025-06-01')
]

describe('countBySetlist', () => {
  it('counts per setlist, most watched first', () => {
    expect(countBySetlist(visits).map((s) => [s.name, s.count])).toEqual([
      ['Pajama Drive', 3],
      ['Aitakatta', 1],
      ['Boku no Taiyou', 1]
    ])
  })

  it('breaks ties alphabetically', () => {
    const tied = [visit(1, 2, 'B', '2026-01-01'), visit(2, 1, 'A', '2026-01-02')]
    expect(countBySetlist(tied).map((s) => s.name)).toEqual(['A', 'B'])
  })

  it('returns empty for no visits', () => {
    expect(countBySetlist([])).toEqual([])
  })
})

describe('listYears', () => {
  it('lists years newest first and always includes the current year', () => {
    expect(listYears(visits, 2026)).toEqual([2026, 2025])
    expect(listYears([], 2026)).toEqual([2026])
    expect(listYears(visits, 2027)).toEqual([2027, 2026, 2025])
  })
})

describe('buildTimeline', () => {
  it('returns 12 months for a given year', () => {
    const t = buildTimeline(visits, 2026, 2026)
    expect(t.labels).toHaveLength(12)
    expect(t.counts).toEqual([1, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  })

  it('returns all zeros for a year without visits', () => {
    expect(buildTimeline(visits, 2026, 2024).counts.every((c) => c === 0)).toBe(true)
  })

  it('returns one bar per year, including empty years in between', () => {
    const sparse = [visit(2, 1, 'A', '2026-01-01'), visit(1, 1, 'A', '2024-05-05')]
    const t = buildTimeline(sparse, 2026)
    expect(t.labels).toEqual(['2024', '2025', '2026'])
    expect(t.counts).toEqual([1, 0, 1])
  })

  it('handles no visits at all', () => {
    expect(buildTimeline([], 2026)).toEqual({ labels: ['2026'], counts: [0] })
  })
})

describe('buildDashboard', () => {
  it('summarizes all time when no year is given', () => {
    const d = buildDashboard(visits, 2026)
    expect(d.total).toBe(5)
    expect(d.uniqueSetlists).toBe(3)
    expect(d.lastVisitDate).toBe('2026-03-10')
    expect(d.year).toBeNull()
    expect(d.recent).toHaveLength(5)
  })

  it('scopes totals and per-setlist counts to the chosen year, but keeps last visit and recent global', () => {
    const d = buildDashboard(visits, 2026, 2025)
    expect(d.total).toBe(2)
    expect(d.uniqueSetlists).toBe(2)
    expect(d.perSetlist.map((s) => s.name).sort()).toEqual(['Boku no Taiyou', 'Pajama Drive'])
    expect(d.lastVisitDate).toBe('2026-03-10')
    expect(d.years).toEqual([2026, 2025])
  })

  it('works with no data', () => {
    const d = buildDashboard([], 2026, 2026)
    expect(d.total).toBe(0)
    expect(d.lastVisitDate).toBeNull()
    expect(d.recent).toEqual([])
  })
})

describe('input schemas', () => {
  it('accepts a valid visit, trims and uppercases the seat number', () => {
    const parsed = theaterVisitBodySchema.parse({ setlistId: 1, date: '2026-03-10', seatNumber: '  c14 ' })
    expect(parsed.seatNumber).toBe('C14')
  })

  it('only accepts seats that exist on the theater map', () => {
    const parse = (seatNumber: string) => () => theaterVisitBodySchema.parse({ setlistId: 1, date: '2026-03-10', seatNumber })
    for (const ok of ['A1', 'A22', 'B23', 'C25', 'D26', 'F28', 'G28', 'H27', 'I26', 'J26', 'E10']) {
      expect(parse(ok)).not.toThrow()
    }
    for (const bad of ['', '  ', 'A0', 'A23', 'B24', 'C26', 'F29', 'H28', 'J27', 'K1', 'A01', '1A', 'AA1', 'A1B']) {
      expect(parse(bad)).toThrow()
    }
  })

  it('accepts the dashed notation from the seat map', () => {
    const parsed = theaterVisitBodySchema.parse({ setlistId: 1, date: '2026-03-10', seatNumber: 'f-28' })
    expect(parsed.seatNumber).toBe('F28')
  })

  it('rejects a visit without a setlist', () => {
    expect(() => theaterVisitBodySchema.parse({ date: '2026-03-10', seatNumber: 'A1' })).toThrow()
  })

  it('allows partial updates for a visit', () => {
    expect(theaterVisitPatchSchema.parse({ seatNumber: 'B2' })).toEqual({ seatNumber: 'B2' })
  })

  it('defaults a new setlist to active and rejects blank names', () => {
    expect(setlistBodySchema.parse({ name: ' Pajama Drive ' })).toEqual({ name: 'Pajama Drive', status: 'active' })
    expect(() => setlistBodySchema.parse({ name: '   ' })).toThrow()
  })
})

describe('seats', () => {
  it('matches the JKT48 theater seat counts per row', () => {
    expect(SEAT_ROWS.map(seatsInRow)).toEqual([22, 23, 25, 26, 26, 28, 28, 27, 26, 26])
    expect(TOTAL_SEATS).toBe(257)
  })

  it('parses valid seats and rejects ones that are not on the map', () => {
    expect(parseSeat(' j-22 ')).toEqual({ code: 'J22', row: 'J', number: 22 })
    expect(parseSeat('F28')).toEqual({ code: 'F28', row: 'F', number: 28 })
    expect(parseSeat('K1')).toBeNull()
    expect(parseSeat('A23')).toBeNull()
    expect(parseSeat('H28')).toBeNull()
  })

  it('lays out blocks with the left block aligned right and the right block aligned left', () => {
    const a = rowBlocks('A')
    expect(a.map((b) => b.length)).toEqual([8, 6, 6, 8])
    expect(a[0]).toEqual([null, null, null, null, 1, 2, 3, 4])
    expect(a[1]).toEqual([5, 6, 7, 8, 9, 10])
    expect(a[3]).toEqual([17, 18, 19, 20, 21, 22, null, null])
    const f = rowBlocks('F')
    expect(f[0][0]).toBe(1)
    expect(f[3]).toEqual([21, 22, 23, 24, 25, 26, 27, 28])
  })

  it('spreads heat levels evenly from 1x to the max', () => {
    expect(seatLevel(0, 5)).toBe(0)
    expect(seatLevel(1, 5)).toBe(1)
    expect(seatLevel(3, 5)).toBe(3)
    expect(seatLevel(5, 5)).toBe(SEAT_LEVELS)
    expect(seatLevel(1, 1)).toBe(SEAT_LEVELS)
    expect(seatLevel(1, 100)).toBe(1)
    expect(seatLevel(100, 100)).toBe(SEAT_LEVELS)
  })
})

describe('seat aggregation', () => {
  const seated = [
    { seatNumber: 'B12' },
    { seatNumber: 'b12' },
    { seatNumber: 'A1' },
    { seatNumber: 'A3' },
    { seatNumber: 'K99' }
  ]

  it('counts per seat, normalizing case and skipping seats outside the map', () => {
    expect(countBySeat(seated)).toEqual({ B12: 2, A1: 1, A3: 1 })
  })

  it('ranks seats by count, then by position on the map', () => {
    expect(rankSeats(countBySeat(seated))).toEqual([
      { seat: 'B12', count: 2 },
      { seat: 'A1', count: 1 },
      { seat: 'A3', count: 1 }
    ])
  })

  it('sums counts per row for all ten rows', () => {
    const rows = countByRow(countBySeat(seated))
    expect(rows).toHaveLength(10)
    expect(rows.slice(0, 3)).toEqual([
      { row: 'A', count: 2 },
      { row: 'B', count: 2 },
      { row: 'C', count: 0 }
    ])
  })
})

describe('weekday', () => {
  it('uses Monday as the first day', () => {
    expect(weekdayIndex('2026-12-14')).toBe(0) // Senin
    expect(weekdayIndex('2026-12-19')).toBe(5) // Sabtu
    expect(weekdayIndex('2026-12-20')).toBe(6) // Minggu
  })

  it('counts visits per weekday', () => {
    expect(countByWeekday([{ date: '2026-12-19' }, { date: '2026-12-12' }, { date: '2026-12-14' }])).toEqual([
      1, 0, 0, 0, 0, 2, 0
    ])
  })

  it('includes seat stats in the dashboard', () => {
    const d = buildDashboard(visits, 2026)
    expect(d.uniqueSeats).toBe(1)
    expect(d.seatCounts).toEqual({ A1: 5 })
    expect(d.topSeats).toEqual([{ seat: 'A1', count: 5 }])
    expect(d.weekdayCounts.reduce((a, b) => a + b, 0)).toBe(5)
  })
})

describe('formatSeat', () => {
  it('shows seats with a dash like the official map', () => {
    expect(formatSeat('D11')).toBe('D-11')
    expect(formatSeat('f28')).toBe('F-28')
    expect(formatSeat('Z99')).toBe('Z99')
  })
})
