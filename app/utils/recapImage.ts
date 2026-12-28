import type { TheaterRecap } from '~/stores/theater'
import { BLOCK_WIDTHS, SEAT_ROWS, formatSeat, rowBlocks, seatLevel } from '~~/shared/utils/seats'

const WIDTH = 1080
const HEIGHT = 1350
const PAD = 84
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text
  let cut = text
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1)
  return `${cut}…`
}

function drawSeatMap(ctx: CanvasRenderingContext2D, recap: TheaterRecap, x: number, y: number, width: number) {
  const aisle = 0.8
  const units = BLOCK_WIDTHS.reduce((sum, w) => sum + w, 0) + aisle * (BLOCK_WIDTHS.length - 1)
  const cell = width / units
  const gap = Math.max(2, cell * 0.14)
  const max = Math.max(0, ...Object.values(recap.seatCounts))
  const favorite = recap.topSeats[0]?.seat

  ctx.fillStyle = THEATER_COLORS.lineStrong
  ctx.fillRect(x + width * 0.15, y, width * 0.7, 6)

  SEAT_ROWS.forEach((row, r) => {
    let col = 0
    const top = y + 30 + r * cell
    rowBlocks(row).forEach((block, b) => {
      if (b > 0) col += aisle
      for (const n of block) {
        if (n !== null) {
          const code = `${row}${n}`
          const level = seatLevel(recap.seatCounts[code] ?? 0, max)
          ctx.fillStyle = level ? HEAT_COLORS[level - 1] : THEATER_COLORS.line
          ctx.beginPath()
          ctx.roundRect(x + col * cell + gap / 2, top + gap / 2, cell - gap, cell - gap, 3)
          ctx.fill()
          if (code === favorite) {
            ctx.strokeStyle = THEATER_COLORS.highlight
            ctx.lineWidth = 3
            ctx.beginPath()
            ctx.roundRect(x + col * cell - 1, top - 1, cell + 2, cell + 2, 5)
            ctx.stroke()
          }
        }
        col += 1
      }
    })
  })
  return 30 + SEAT_ROWS.length * cell
}

export function drawRecapImage(recap: TheaterRecap) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = THEATER_COLORS.bg
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  const glow = ctx.createRadialGradient(WIDTH * 0.85, 0, 0, WIDTH * 0.85, 0, WIDTH)
  glow.addColorStop(0, 'rgba(183, 156, 245, 0.28)')
  glow.addColorStop(1, 'rgba(183, 156, 245, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = THEATER_COLORS.muted
  ctx.font = `600 28px ${FONT}`
  ctx.letterSpacing = '8px'
  ctx.fillText('THEATER RECAP', PAD, PAD + 20)
  ctx.letterSpacing = '0px'

  ctx.fillStyle = THEATER_COLORS.text
  ctx.font = `700 64px ${FONT}`
  ctx.fillText(String(recap.year), PAD, PAD + 100)

  ctx.fillStyle = THEATER_COLORS.highlight
  ctx.font = `800 210px ${FONT}`
  ctx.fillText(String(recap.total), PAD - 6, PAD + 320)
  const totalWidth = ctx.measureText(String(recap.total)).width
  ctx.fillStyle = THEATER_COLORS.text
  ctx.font = `600 40px ${FONT}`
  ctx.fillText('kali nonton', PAD + totalWidth + 20, PAD + 260)
  ctx.fillStyle = THEATER_COLORS.muted
  ctx.font = `400 30px ${FONT}`
  ctx.fillText(`${recap.perSetlist.length} setlist · ${recap.uniqueSeats} kursi`, PAD + totalWidth + 20, PAD + 310)

  const facts = [
    ['Setlist favorit', recap.perSetlist[0] ? `${recap.perSetlist[0].name} · ${recap.perSetlist[0].count}×` : '—'],
    ['Kursi favorit', recap.topSeats[0] ? `${formatSeat(recap.topSeats[0].seat)} · ${recap.topSeats[0].count}×` : '—'],
    ['Team favorit', recap.teams[0] ? `${recap.teams[0].name} · ${recap.teams[0].count}×` : '—'],
    ['Bulan tersibuk', recap.busiestMonth !== null ? MONTHS[recap.busiestMonth] : '—']
  ]
  let y = PAD + 420
  for (const [label, value] of facts) {
    ctx.fillStyle = THEATER_COLORS.muted
    ctx.font = `500 28px ${FONT}`
    ctx.fillText(label, PAD, y)
    ctx.fillStyle = THEATER_COLORS.text
    ctx.font = `600 40px ${FONT}`
    ctx.fillText(fitText(ctx, value, WIDTH - PAD * 2), PAD, y + 50)
    y += 100
  }

  drawSeatMap(ctx, recap, PAD, y, WIDTH - PAD * 2)

  ctx.fillStyle = THEATER_COLORS.muted
  ctx.font = `400 24px ${FONT}`
  ctx.fillText('Peta kursi · makin terang makin sering', PAD, HEIGHT - 48)
  return canvas
}

// Bagikan lewat menu share HP kalau tersedia, kalau tidak unduh sebagai file
export async function shareRecapImage(recap: TheaterRecap) {
  const canvas = drawRecapImage(recap)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Gagal membuat gambar')
  const file = new File([blob], `theater-recap-${recap.year}.png`, { type: 'image/png' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `Theater Recap ${recap.year}` })
      return
    } catch (error: any) {
      if (error?.name === 'AbortError') return
    }
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  URL.revokeObjectURL(url)
}
