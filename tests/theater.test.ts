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
  buildRecap,
  longestGap,
  longestMonthStreak,
  milestoneNumbers,
  type TheaterVisitRow
} from '../server/utils/theater'
import { formatSeat, parseSeat, rowBlocks, seatBlock, seatZone, allSeatCodes, seatsInRow, seatLevel, SEAT_LEVELS, SEAT_ROWS, TOTAL_SEATS } from '../shared/utils/seats'
import { isPossibleDuplicate } from '../shared/utils/shows'
import { teamBodySchema, setlistBodySchema, theaterVisitBodySchema, theaterVisitPatchSchema } from '../server/utils/schemas'

function visit(
  id: number,
  setlistId: number,
  setlistName: string,
  date: string,
  seatNumber = 'A1',
  extra: Partial<TheaterVisitRow> = {}
): TheaterVisitRow {
  return { id, setlistId, setlistName, setlistKind: 'theater', date, seatNumber, teamId: null, teamName: null, showType: 'regular', showTime: null, ...extra }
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

  it('allows partial updates without filling in defaults for missing fields', () => {
    expect(theaterVisitPatchSchema.parse({ seatNumber: 'B2' })).toEqual({ seatNumber: 'B2', confirmDuplicate: false })
  })

  it('defaults a new visit to a regular show without time or team', () => {
    const parsed = theaterVisitBodySchema.parse({ setlistId: 1, date: '2026-03-10', seatNumber: 'A1' })
    expect(parsed).toMatchObject({ showType: 'regular', showTime: null, teamId: null, confirmDuplicate: false })
  })

  it('validates show time and type', () => {
    const base = { setlistId: 1, date: '2026-03-10', seatNumber: 'A1' }
    expect(theaterVisitBodySchema.parse({ ...base, showTime: '19:00' }).showTime).toBe('19:00')
    expect(theaterVisitBodySchema.parse({ ...base, showTime: '' }).showTime).toBeNull()
    for (const bad of ['7pm', '24:00', '19:60', '9:00']) {
      expect(() => theaterVisitBodySchema.parse({ ...base, showTime: bad })).toThrow()
    }
    expect(theaterVisitBodySchema.parse({ ...base, showType: 'birthday' }).showType).toBe('birthday')
    expect(() => theaterVisitBodySchema.parse({ ...base, showType: 'konser' })).toThrow()
  })

  it('defaults a new setlist to active and rejects blank names', () => {
    expect(setlistBodySchema.parse({ name: ' Pajama Drive ' })).toEqual({ name: 'Pajama Drive', kind: 'theater', status: 'active' })
    expect(setlistBodySchema.parse({ name: 'Request Hour', kind: 'event' }).kind).toBe('event')
    expect(() => setlistBodySchema.parse({ name: 'X', kind: 'konser' })).toThrow()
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

describe('seat blocks and zones', () => {
  it('finds the block of a seat, following each row layout', () => {
    expect(seatBlock('A', 4)).toBe(0)
    expect(seatBlock('A', 5)).toBe(1)
    expect(seatBlock('A', 17)).toBe(3)
    expect(seatBlock('F', 8)).toBe(0)
    expect(seatBlock('F', 9)).toBe(1)
    expect(seatBlock('F', 28)).toBe(3)
  })

  it('groups rows into front, middle and back', () => {
    expect(['A', 'C', 'D', 'G', 'H', 'J'].map((r) => seatZone(r as 'A'))).toEqual([0, 0, 1, 1, 2, 2])
  })

  it('lists every seat on the map exactly once', () => {
    const codes = allSeatCodes()
    expect(codes).toHaveLength(257)
    expect(new Set(codes).size).toBe(257)
    expect(codes).toContain('F28')
    expect(codes).not.toContain('A23')
  })
})

describe('duplicate detection', () => {
  it('flags the same date when times match or one of them is missing', () => {
    expect(isPossibleDuplicate({ date: '2026-12-13', showTime: '19:00' }, { date: '2026-12-13', showTime: '19:00' })).toBe(true)
    expect(isPossibleDuplicate({ date: '2026-12-13', showTime: null }, { date: '2026-12-13', showTime: '14:00' })).toBe(true)
    expect(isPossibleDuplicate({ date: '2026-12-13', showTime: '14:00' }, { date: '2026-12-13', showTime: '19:00' })).toBe(false)
    expect(isPossibleDuplicate({ date: '2026-12-13', showTime: '19:00' }, { date: '2026-12-14', showTime: '19:00' })).toBe(false)
  })
})

describe('recap helpers', () => {
  it('finds the longest run of consecutive months with a show', () => {
    expect(longestMonthStreak([1, 1, 0, 2, 3, 1, 0, 0, 0, 0, 0, 1])).toBe(3)
    expect(longestMonthStreak(Array(12).fill(0))).toBe(0)
  })

  it('finds the longest gap between show days', () => {
    expect(longestGap([{ date: '2026-01-01' }, { date: '2026-01-05' }, { date: '2026-03-01' }, { date: '2026-03-01' }])).toEqual({
      days: 55,
      from: '2026-01-05',
      to: '2026-03-01'
    })
    expect(longestGap([{ date: '2026-01-01' }])).toBeNull()
  })

  it('lists milestone show numbers', () => {
    expect(milestoneNumbers(9)).toEqual([1])
    expect(milestoneNumbers(120)).toEqual([1, 10, 25, 50, 100])
    expect(milestoneNumbers(260)).toEqual([1, 10, 25, 50, 100, 150, 200, 250])
  })
})

describe('buildRecap', () => {
  const history: TheaterVisitRow[] = [
    visit(1, 1, 'Pajama Drive', '2025-11-01', 'J1'),
    visit(2, 2, 'Aitakatta', '2026-01-10', 'D13', { teamName: 'Team Love', showTime: '19:00' }),
    visit(3, 1, 'Pajama Drive', '2026-01-24', 'D13', { teamName: 'Team Love', showType: 'birthday', showTime: '14:00' }),
    visit(4, 3, 'Ingin Bertemu', '2026-02-07', 'A1', { teamName: 'Team Dream', showTime: '19:00' }),
    visit(5, 1, 'Pajama Drive', '2026-05-02', 'J1', { showTime: '19:00' })
  ].reverse() // urutan dari query: terbaru dulu

  const recap = buildRecap(history, 2026, 2026)

  it('summarizes the chosen year and compares with the previous one', () => {
    expect(recap.total).toBe(4)
    expect(recap.previousTotal).toBe(1)
    expect(recap.firstShow?.date).toBe('2026-01-10')
    expect(recap.lastShow?.date).toBe('2026-05-02')
  })

  it('only counts setlists and seats as new when first seen this year', () => {
    expect(recap.newSetlists.map((s) => s.name)).toEqual(['Aitakatta', 'Ingin Bertemu'])
    expect(recap.newSeats).toBe(2) // D13 dan A1; J1 sudah pernah di 2025
    expect(recap.uniqueSeats).toBe(3)
    expect(recap.unseenSeats).toBe(257 - 3)
  })

  it('counts teams, show types, times and seat zones', () => {
    expect(recap.teams).toEqual([
      { name: 'Team Love', count: 2 },
      { name: 'Team Dream', count: 1 }
    ])
    expect(recap.unknownTeamCount).toBe(1)
    expect(recap.showTypes.map((t) => [t.value, t.count])).toEqual([
      ['regular', 3],
      ['birthday', 1]
    ])
    expect(recap.specialShows.map((v) => v.id)).toEqual([3])
    expect(recap.times[0]).toEqual({ name: '19:00', count: 3 })
    expect(recap.zoneCounts).toEqual([1, 2, 1])
    expect(recap.busiestMonth).toBe(0)
    expect(recap.longestMonthStreak).toBe(2)
  })

  it('marks milestones reached during the year', () => {
    expect(recap.milestones).toEqual([])
    const tenth = Array.from({ length: 10 }, (_, i) => visit(i + 1, 1, 'Pajama Drive', `2026-03-${String(i + 1).padStart(2, '0')}`))
    expect(buildRecap(tenth, 2026, 2026).milestones.map((m) => [m.number, m.date])).toEqual([
      [1, '2026-03-01'],
      [10, '2026-03-10']
    ])
  })

  it('handles a year without shows', () => {
    const empty = buildRecap(history, 2026, 2024)
    expect(empty.total).toBe(0)
    expect(empty.firstShow).toBeNull()
    expect(empty.longestGap).toBeNull()
    expect(empty.busiestMonth).toBeNull()
    expect(empty.averageRow).toBeNull()
  })
})

describe('seen seats for the "never sat" view', () => {
  const history: TheaterVisitRow[] = [
    visit(3, 1, 'Pajama Drive', '2027-02-01', 'B2'),
    visit(2, 1, 'Pajama Drive', '2026-05-01', 'D13'),
    visit(1, 1, 'Pajama Drive', '2025-01-01', 'J1')
  ]

  it('ignores the year filter on the dashboard', () => {
    expect(buildDashboard(history, 2027, 2026).seenSeats.sort()).toEqual(['B2', 'D13', 'J1'])
  })

  it('counts up to the end of the recap year in the recap', () => {
    const recap = buildRecap(history, 2027, 2026)
    expect(recap.seenSeats.sort()).toEqual(['D13', 'J1'])
    expect(recap.unseenSeats).toBe(257 - 2)
  })
})

describe('setlist kinds', () => {
  const history: TheaterVisitRow[] = [
    visit(4, 3, 'Request Hour', '2026-06-01', 'B2', { setlistKind: 'event' }),
    visit(3, 1, 'Pajama Drive', '2026-05-01', 'D13'),
    visit(2, 1, 'Pajama Drive', '2026-02-01', 'D13'),
    visit(1, 3, 'Request Hour', '2025-06-01', 'J1', { setlistKind: 'event' })
  ]

  it('breaks the total down into theater shows and events', () => {
    const d = buildDashboard(history, 2026, 2026)
    expect(d.total).toBe(3)
    expect(d.kindCounts).toEqual({ theater: 2, event: 1 })
    expect(buildRecap(history, 2026, 2026).kindCounts).toEqual({ theater: 2, event: 1 })
  })

  it('filters every dashboard number by kind but keeps the breakdown and year list', () => {
    const events = buildDashboard(history, 2026, undefined, 'event')
    expect(events.kind).toBe('event')
    expect(events.total).toBe(2)
    expect(events.perSetlist.map((s) => s.name)).toEqual(['Request Hour'])
    expect(events.seatCounts).toEqual({ B2: 1, J1: 1 })
    expect(events.kindCounts).toEqual({ theater: 2, event: 2 })
    expect(events.recent.every((v) => v.setlistKind === 'event')).toBe(true)
    expect(buildDashboard(history, 2026, 2026, 'theater').years).toEqual([2026, 2025])
  })

  it('does not accept a kind for teams', () => {
    expect(teamBodySchema.parse({ name: 'Team Love', kind: 'event' })).toEqual({ name: 'Team Love', status: 'active' })
  })
})
