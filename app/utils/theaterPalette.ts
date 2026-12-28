// Ramp heatmap: satu hue ungu, gelap ke terang (kecerahan naik rata ~0.12 OKLCH L per tingkat)
export const HEAT_COLORS = ['#3b2f63', '#5a45a0', '#7f64d2', '#a68cf1', '#cfbefc']

// Sama dengan token --color-theater-* di main.css, untuk tempat yang tidak bisa memakai CSS (canvas, Chart.js)
export const THEATER_COLORS = {
  bg: '#0f0e15',
  surface: '#18161f',
  line: '#2b2836',
  lineStrong: '#3d3950',
  text: '#ececf2',
  muted: '#9b98aa',
  accent: '#b79cf5',
  highlight: '#f4d35e'
}
