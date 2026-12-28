// Jenis show; urutan ini juga urutan tampil di form dan recap
export const SHOW_TYPES = [
  { value: 'regular', label: 'Reguler' },
  { value: 'birthday', label: 'Ulang tahun member' },
  { value: 'premiere', label: 'Show perdana' },
  { value: 'final', label: 'Show terakhir' },
  { value: 'graduation', label: 'Kelulusan' },
  { value: 'special', label: 'Spesial' }
] as const

export type ShowType = (typeof SHOW_TYPES)[number]['value']

export function showTypeLabel(value: string) {
  return SHOW_TYPES.find((t) => t.value === value)?.label ?? value
}

export const SHOW_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

// Kemungkinan duplikat: tanggal sama, dan jam sama atau salah satunya tidak dicatat
export function isPossibleDuplicate(
  a: { date: string; showTime: string | null },
  b: { date: string; showTime: string | null }
) {
  if (a.date !== b.date) return false
  return !a.showTime || !b.showTime || a.showTime === b.showTime
}

// Tipe setlist: show theater reguler atau event
export const SETLIST_KINDS = [
  { value: 'theater', label: 'Theater show' },
  { value: 'event', label: 'Event' }
] as const

export type SetlistKind = (typeof SETLIST_KINDS)[number]['value']

export function setlistKindLabel(value: string) {
  return SETLIST_KINDS.find((k) => k.value === value)?.label ?? value
}
