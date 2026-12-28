import { describe, it, expect } from 'vitest'
import {
  findBulkDuplicates,
  normalizeDateInput,
  normalizeTimeInput,
  parseBulkText,
  parseShowTypeInput
} from '../shared/utils/theaterBulk'
import { theaterVisitBulkSchema } from '../server/utils/schemas'

const lookup = {
  setlists: [
    { id: 1, name: 'Pajama Drive' },
    { id: 2, name: 'Aitakatta' }
  ],
  teams: [{ id: 7, name: 'Team Love' }]
}

describe('normalizeDateInput', () => {
  it('accepts ISO and day-first dates', () => {
    expect(normalizeDateInput('2026-03-10')).toBe('2026-03-10')
    expect(normalizeDateInput('10/03/2026')).toBe('2026-03-10')
    expect(normalizeDateInput('1-3-2026')).toBe('2026-03-01')
    expect(normalizeDateInput(' 10.03.2026 ')).toBe('2026-03-10')
  })

  it('rejects dates that do not exist or are not dates', () => {
    for (const bad of ['31/02/2026', '2026-13-01', '10/03/26', 'kemarin', '']) expect(normalizeDateInput(bad)).toBeNull()
  })
})

describe('normalizeTimeInput', () => {
  it('normalizes common time formats and allows empty', () => {
    expect(normalizeTimeInput('19:00')).toBe('19:00')
    expect(normalizeTimeInput('19.00')).toBe('19:00')
    expect(normalizeTimeInput('9:30')).toBe('09:30')
    expect(normalizeTimeInput('  ')).toBeNull()
  })

  it('marks invalid times as undefined', () => {
    for (const bad of ['7pm', '24:00', '19:60', '1900']) expect(normalizeTimeInput(bad)).toBeUndefined()
  })
})

describe('parseShowTypeInput', () => {
  it('matches values and labels case-insensitively, defaulting to regular', () => {
    expect(parseShowTypeInput('')).toBe('regular')
    expect(parseShowTypeInput('birthday')).toBe('birthday')
    expect(parseShowTypeInput('ulang tahun member')).toBe('birthday')
    expect(parseShowTypeInput('KELULUSAN')).toBe('graduation')
    expect(parseShowTypeInput('konser')).toBeNull()
  })
})

describe('parseBulkText', () => {
  it('reads comma, semicolon and tab separated lines, skipping a header', () => {
    const rows = parseBulkText(
      [
        'Tanggal\tSetlist\tKursi',
        '10/01/2026, pajama drive, d-13, 19:00, team love',
        '24/01/2026; Aitakatta; E5; 14.00; ; Ulang tahun member',
        '2026-02-07\tPajama Drive\tF28',
        ''
      ].join('\n'),
      lookup
    )
    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatchObject({ date: '2026-01-10', setlistId: 1, seatNumber: 'D-13', showTime: '19:00', teamId: 7, showType: 'regular', problems: [] })
    expect(rows[1]).toMatchObject({ date: '2026-01-24', setlistId: 2, seatNumber: 'E-5', showTime: '14:00', teamId: 0, showType: 'birthday', problems: [] })
    expect(rows[2]).toMatchObject({ date: '2026-02-07', seatNumber: 'F-28', showTime: '', problems: [] })
  })

  it('keeps problem rows with a clear reason so they can be fixed', () => {
    const [row] = parseBulkText('31/02/2026, Setlist Baru, A23, 7pm, Team X, konser', lookup)
    expect(row.setlistId).toBe(0)
    expect(row.seatNumber).toBe('A23')
    expect(row.problems).toEqual([
      'Tanggal "31/02/2026" tidak dikenali',
      'Setlist "Setlist Baru" belum ada',
      'Kursi "A23" tidak ada di denah',
      'Jam "7pm" tidak dikenali',
      'Team "Team X" belum ada',
      'Jenis show "konser" tidak dikenali'
    ])
  })
})

describe('findBulkDuplicates', () => {
  const existing = [{ id: 1, date: '2026-01-10', showTime: '19:00', setlistName: 'Pajama Drive' }]

  it('flags rows that match existing visits or earlier rows in the same batch', () => {
    const items = [
      { date: '2026-01-10', showTime: '19:00' }, // bentrok dengan riwayat
      { date: '2026-01-10', showTime: '14:00' }, // jam berbeda: aman
      { date: '2026-02-01', showTime: null },
      { date: '2026-02-01', showTime: '19:00' } // bentrok dengan baris 2 (tanpa jam)
    ]
    const result = findBulkDuplicates(items, existing)
    expect(result.map((r) => [r.index, r.existing.length, r.batchRows])).toEqual([
      [0, 1, []],
      [3, 0, [2]]
    ])
  })

  it('returns nothing when all rows are distinct', () => {
    expect(findBulkDuplicates([{ date: '2026-03-01', showTime: '19:00' }], existing)).toEqual([])
  })
})

describe('bulk schema', () => {
  it('validates every item and limits the batch size', () => {
    const item = { setlistId: 1, date: '2026-01-10', seatNumber: 'd-13' }
    const parsed = theaterVisitBulkSchema.parse({ items: [item] })
    expect(parsed.items[0]).toEqual({ setlistId: 1, teamId: null, showType: 'regular', showTime: null, date: '2026-01-10', seatNumber: 'D13' })
    expect(parsed.confirmDuplicate).toBe(false)
    expect(() => theaterVisitBulkSchema.parse({ items: [] })).toThrow()
    expect(() => theaterVisitBulkSchema.parse({ items: Array(201).fill(item) })).toThrow()
    expect(() => theaterVisitBulkSchema.parse({ items: [{ ...item, seatNumber: 'A23' }] })).toThrow()
  })
})
