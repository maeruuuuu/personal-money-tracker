<script setup lang="ts">
import { formatSeat, isValidSeat, normalizeSeat } from '~~/shared/utils/seats'
import { SHOW_TYPES } from '~~/shared/utils/shows'
import { normalizeDateInput, normalizeTimeInput, parseBulkText } from '~~/shared/utils/theaterBulk'

definePageMeta({ layout: 'theater' })

interface BulkRow {
  key: number
  date: string
  setlistId: number
  seat: string
  showTime: string
  teamId: number
  showType: string
  problems: string[]
  duplicateNote: string
}

const MAX_ROWS = 200
const NO_TEAM = 0

const theaterStore = useTheaterStore()
await Promise.all([theaterStore.fetchSetlists(), theaterStore.fetchTeams()])

const setlistOptions = computed(() => [
  { label: '— Pilih setlist —', value: 0 },
  ...theaterStore.activeSetlists.map((s) => ({ label: `${s.name}${s.kind === 'event' ? ' · Event' : ''}`, value: s.id }))
])
const teamOptions = computed(() => [
  { label: '— Tidak dicatat —', value: NO_TEAM },
  ...theaterStore.activeTeams.map((t) => ({ label: t.name, value: t.id }))
])
const showTypeOptions = SHOW_TYPES.map((t) => ({ label: t.label, value: t.value }))

let nextKey = 1

function suggestedTeam(setlistId: number) {
  const lastTeamId = theaterStore.setlists.find((s) => s.id === setlistId)?.lastTeamId
  return theaterStore.activeTeams.some((t) => t.id === lastTeamId) ? lastTeamId! : null
}

function blankRow(base?: Partial<BulkRow>): BulkRow {
  return {
    key: nextKey++,
    date: base?.date ?? '',
    setlistId: base?.setlistId ?? 0,
    seat: '',
    showTime: base?.showTime ?? '',
    teamId: base?.teamId ?? NO_TEAM,
    showType: 'regular',
    problems: [],
    duplicateNote: ''
  }
}

const rows = ref<BulkRow[]>([blankRow()])
const submitting = ref(false)
const savedCount = ref<number | null>(null)
const duplicateCount = ref(0)
const serverError = ref('')

const pasteOpen = ref(false)
const pasteText = ref('')
const pasteSummary = ref('')

function isUntouched(row: BulkRow) {
  return !row.date && !row.setlistId && !row.seat && !row.showTime
}

// Baris baru menyalin tanggal, setlist, jam, dan team dari baris terakhir: cocok untuk mengisi beberapa show sekaligus
function addRow() {
  if (rows.value.length >= MAX_ROWS) return
  const last = rows.value.at(-1)
  rows.value.push(blankRow(last && { date: last.date, setlistId: last.setlistId, showTime: last.showTime, teamId: last.teamId }))
}

function removeRow(index: number) {
  rows.value.splice(index, 1)
  if (!rows.value.length) rows.value.push(blankRow())
}

function onSetlistChange(row: BulkRow) {
  const team = suggestedTeam(Number(row.setlistId))
  if (team) row.teamId = team
}

function clearNotes() {
  duplicateCount.value = 0
  serverError.value = ''
  for (const row of rows.value) row.duplicateNote = ''
}

function importPasted() {
  const parsed = parseBulkText(pasteText.value, { setlists: theaterStore.activeSetlists, teams: theaterStore.activeTeams })
  if (!parsed.length) {
    pasteSummary.value = 'Tidak ada baris yang bisa dibaca.'
    return
  }
  const room = MAX_ROWS - rows.value.filter((r) => !isUntouched(r)).length
  const taken = parsed.slice(0, room)
  const newRows = taken.map((p) => ({
    ...blankRow(),
    date: p.date,
    setlistId: p.setlistId,
    seat: p.seatNumber,
    showTime: p.showTime,
    // Data tempelan dipakai apa adanya: team kosong berarti tidak dicatat, tidak diisi dari show lain
    teamId: p.teamId || NO_TEAM,
    showType: p.showType,
    problems: p.problems
  }))
  rows.value = [...rows.value.filter((r) => !isUntouched(r)), ...newRows]
  const withProblems = newRows.filter((r) => r.problems.length).length
  pasteSummary.value =
    `${taken.length} baris dimasukkan` +
    (withProblems ? `, ${withProblems} perlu diperbaiki` : '') +
    (parsed.length > taken.length ? `. ${parsed.length - taken.length} baris dilewati (maks ${MAX_ROWS}).` : '.')
  pasteText.value = ''
  clearNotes()
}

function validateRow(row: BulkRow) {
  const problems: string[] = []
  if (!normalizeDateInput(row.date)) problems.push('Tanggal wajib diisi')
  if (!row.setlistId) problems.push('Setlist wajib dipilih')
  if (!isValidSeat(normalizeSeat(row.seat))) problems.push(row.seat ? `Kursi "${row.seat}" tidak ada di denah` : 'Kursi wajib diisi')
  if (normalizeTimeInput(row.showTime) === undefined) problems.push('Jam tidak valid')
  row.problems = problems
  return problems.length === 0
}

const filledRows = computed(() => rows.value.filter((r) => !isUntouched(r)))

async function submit(confirmDuplicate = false) {
  savedCount.value = null
  clearNotes()
  const candidates = filledRows.value
  const allValid = candidates.map(validateRow).every(Boolean)
  if (!candidates.length || !allValid) return

  submitting.value = true
  try {
    const items = candidates.map((r) => ({
      setlistId: Number(r.setlistId),
      teamId: Number(r.teamId) || null,
      showType: r.showType,
      showTime: normalizeTimeInput(r.showTime) ?? null,
      date: normalizeDateInput(r.date)!,
      seatNumber: normalizeSeat(r.seat)
    }))
    savedCount.value = await theaterStore.createVisitsBulk(items, confirmDuplicate)
    rows.value = [blankRow()]
  } catch (error: any) {
    if (error?.data?.data?.code === 'DUPLICATE_BULK') {
      for (const d of error.data.data.duplicates) {
        const notes = [
          ...d.existing.map((e: any) => `sudah tercatat: ${e.setlistName}${e.showTime ? ` · ${e.showTime}` : ''} (${formatSeat(e.seatNumber)})`),
          ...d.batchRows.map((j: number) => `sama dengan baris ${rows.value.indexOf(candidates[j]) + 1}`)
        ]
        candidates[d.index].duplicateNote = `Mungkin duplikat: ${notes.join('; ')}`
      }
      duplicateCount.value = error.data.data.duplicates.length
    } else {
      serverError.value = error?.data?.statusMessage || 'Gagal menyimpan, coba lagi.'
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-xs uppercase tracking-[0.25em] text-theater-muted">Riwayat</p>
        <h1 class="mt-1 text-2xl font-semibold">Input banyak</h1>
        <p class="mt-1 text-sm text-theater-muted">Untuk mengisi riwayat lama sekaligus. Maksimal {{ MAX_ROWS }} show per simpan.</p>
      </div>
      <NuxtLink to="/theater/visits" class="text-sm text-theater-muted hover:text-theater-text">← Kembali ke Riwayat</NuxtLink>
    </div>

    <p v-if="!theaterStore.activeSetlists.length" class="text-sm text-theater-muted">
      Belum ada setlist aktif.
      <NuxtLink to="/theater/setlists" class="font-medium text-theater-accent hover:underline">Tambahkan dulu →</NuxtLink>
    </p>

    <div
      v-if="savedCount !== null"
      class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-theater-accent/40 bg-theater-accent/10 p-4 text-sm"
    >
      <span>{{ savedCount }} show tersimpan.</span>
      <NuxtLink to="/theater/visits" class="font-medium text-theater-accent hover:underline">Lihat riwayat →</NuxtLink>
    </div>

    <template v-if="theaterStore.activeSetlists.length">
      <!-- Tempel dari catatan -->
      <section class="rounded-xl border border-theater-line bg-theater-surface">
        <button
          type="button"
          class="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium"
          :aria-expanded="pasteOpen"
          @click="pasteOpen = !pasteOpen"
        >
          Tempel dari catatan atau spreadsheet
          <span class="text-theater-muted">{{ pasteOpen ? '−' : '+' }}</span>
        </button>
        <div v-if="pasteOpen" class="space-y-3 border-t border-theater-line px-4 py-4">
          <p class="text-xs text-theater-muted">
            Satu show per baris, urutan kolom:
            <span class="font-mono text-theater-text">tanggal, setlist, kursi, jam, team, jenis</span>. Tiga kolom
            terakhir boleh kosong. Pemisah: tab (tempel dari spreadsheet), titik koma, atau koma.
          </p>
          <textarea
            v-model="pasteText"
            rows="5"
            class="w-full rounded-md border border-theater-line-strong bg-theater-bg px-3 py-2 font-mono text-xs text-theater-text placeholder:text-theater-muted/50 focus:border-theater-accent focus:outline-none"
            placeholder="10/01/2026, Pajama Drive, D-13, 19:00, Team Love&#10;24/01/2026; Aitakatta; E-5; 14:00; ; Ulang tahun member"
          />
          <div class="flex flex-wrap items-center gap-3">
            <TheaterButton :disabled="!pasteText.trim()" @click="importPasted">Masukkan ke tabel</TheaterButton>
            <span v-if="pasteSummary" class="text-xs text-theater-muted">{{ pasteSummary }}</span>
          </div>
        </div>
      </section>

      <!-- Baris -->
      <ol class="space-y-2">
        <li
          v-for="(row, i) in rows"
          :key="row.key"
          class="rounded-xl border bg-theater-surface p-3"
          :class="row.problems.length ? 'border-red-400/50' : row.duplicateNote ? 'border-theater-highlight/50' : 'border-theater-line'"
        >
          <div class="mb-2 flex items-center justify-between text-xs text-theater-muted">
            <span>Baris {{ i + 1 }}</span>
            <button type="button" class="hover:text-red-400" @click="removeRow(i)">Hapus</button>
          </div>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <TheaterInput v-model="row.date" type="date" label="Tanggal" />
            <div class="col-span-2 sm:col-span-1 lg:col-span-1">
              <TheaterSelect v-model="row.setlistId" label="Setlist" :options="setlistOptions" @change="onSetlistChange(row)" />
            </div>
            <div>
              <TheaterInput v-model="row.seat" label="Kursi" placeholder="D-13" />
              <p
                v-if="row.seat && isValidSeat(normalizeSeat(row.seat))"
                class="mt-1 font-mono text-[11px] text-theater-accent"
              >
                {{ formatSeat(normalizeSeat(row.seat)) }}
              </p>
            </div>
            <TheaterInput v-model="row.showTime" type="time" label="Jam" />
            <TheaterSelect v-model="row.teamId" label="Team" :options="teamOptions" />
            <TheaterSelect v-model="row.showType" label="Jenis" :options="showTypeOptions" />
          </div>
          <ul v-if="row.problems.length" class="mt-2 space-y-0.5 text-xs text-red-400">
            <li v-for="p in row.problems" :key="p">{{ p }}</li>
          </ul>
          <p v-if="row.duplicateNote" class="mt-2 text-xs text-theater-highlight">{{ row.duplicateNote }}</p>
        </li>
      </ol>

      <div
        v-if="duplicateCount"
        class="rounded-xl border border-theater-highlight/40 bg-theater-highlight/10 p-4 text-sm"
        role="alert"
      >
        <p class="font-medium text-theater-highlight">{{ duplicateCount }} baris mungkin sudah tercatat</p>
        <p class="mt-1 text-xs text-theater-muted">Hapus baris yang memang dobel, atau simpan semua kalau itu show yang berbeda.</p>
        <TheaterButton class="mt-3" :disabled="submitting" @click="submit(true)">Tetap simpan semua</TheaterButton>
      </div>
      <p v-if="serverError" class="text-sm text-red-400">{{ serverError }}</p>

      <div class="flex flex-wrap items-center gap-3">
        <TheaterButton variant="ghost" :disabled="rows.length >= MAX_ROWS" @click="addRow">+ Tambah baris</TheaterButton>
        <TheaterButton :disabled="submitting || !filledRows.length" @click="submit()">
          {{ submitting ? 'Menyimpan...' : `Simpan ${filledRows.length} show` }}
        </TheaterButton>
      </div>
    </template>
  </div>
</template>
