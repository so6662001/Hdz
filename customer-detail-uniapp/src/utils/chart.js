/* 轻量图表：算出 SVG 字符串和各元素的位置，由组件用 <image> 显示。不依赖第三方库，三端通用。 */
import { svgUri } from './icons'

const niceStep = (x) => {
  if (x <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(x)))
  const n = x / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}
const axis = (max) => {
  const step = niceStep(max / 4)
  return { step, max: step * 4 }
}
const tick = (v) =>
  Math.abs(v) >= 100 || Number.isInteger(v)
    ? String(Math.round(v * 100) / 100)
    : v.toFixed(v < 1 ? 2 : 1).replace(/\.?0+$/, '')

// 单调三次插值：曲线不会在两个点之间冲到 0 以下
function mono(pts) {
  const n = pts.length
  if (n < 3) return 'M' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L')
  const dx = [],
    s = [],
    t = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1][0] - pts[i][0]
    s[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]
  }
  t[0] = s[0]
  t[n - 1] = s[n - 2]
  for (let i = 1; i < n - 1; i++)
    t[i] =
      s[i - 1] * s[i] <= 0
        ? 0
        : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / s[i - 1] + (dx[i] + 2 * dx[i - 1]) / s[i])
  let d = 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1)
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i],
      b = pts[i + 1],
      h = dx[i] / 3
    d += `C${(a[0] + h).toFixed(1)},${(a[1] + t[i] * h).toFixed(1)} ${(b[0] - h).toFixed(1)},${(b[1] - t[i + 1] * h).toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}`
  }
  return d
}

const LINE = '#eceef1',
  LINE2 = '#dfe2e7',
  INK = '#1b1e25',
  BAR = '#9db8f5'

/** 柱 + 线双轴组合图。返回图片地址和坐标信息；刻度文字、高亮条、提示框由组件叠在图片上 */
export function comboChart({ width, height = 196, labels, bar, line }) {
  const W = width,
    H = height
  const m = { l: 34, r: 34, t: 10, b: 24 }
  const iw = W - m.l - m.r,
    ih = H - m.t - m.b
  const n = labels.length
  const ab = axis(Math.max(0, ...bar)),
    al = axis(Math.max(0, ...line))
  const x = (i) => m.l + (iw * (i + 0.5)) / n
  const bw = Math.max(5, Math.min(20, (iw / n) * 0.46))
  const yb = (v) => m.t + ih * (1 - v / ab.max),
    yl = (v) => m.t + ih * (1 - v / al.max)
  let g = ''
  const yTicks = []
  for (let i = 0; i <= 4; i++) {
    const y = m.t + (ih * i) / 4
    g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}" stroke="${i === 4 ? LINE2 : LINE}"${i === 4 ? '' : ' stroke-dasharray="2 3"'}/>`
    yTicks.push({ y, left: tick(ab.step * (4 - i)), right: tick(al.step * (4 - i)) })
  }
  const every = Math.ceil(n / 6)
  let bars = '',
    dots = ''
  const xTicks = []
  bar.forEach((v, i) => {
    const y = yb(v),
      h = Math.max(0, m.t + ih - y)
    if (h > 0)
      bars += `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(3, bw / 2, h)}" fill="${BAR}"/>`
    dots += `<circle cx="${x(i).toFixed(1)}" cy="${yl(line[i]).toFixed(1)}" r="2.6" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`
    if (i % every === 0) xTicks.push({ x: x(i), text: labels[i] })
  })
  const path = mono(line.map((v, i) => [x(i), yl(v)]))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${g}${bars}<path d="${path}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg>`
  return {
    src: svgUri(svg),
    width: W,
    height: H,
    n,
    plot: { left: m.l, top: m.t, width: iw, height: ih, col: iw / n },
    x,
    yTicks,
    xTicks,
    /** 手指的横坐标（相对图表左边）落在第几根柱子上，不在绘图区返回 -1 */
    indexAt(px) {
      if (px < m.l || px > W - m.r) return -1
      return Math.max(0, Math.min(n - 1, Math.floor(((px - m.l) / iw) * n)))
    },
  }
}

/** 迷你折线 */
export function sparkline(vals, w = 68, h = 24, color = '#2158e8') {
  const v = vals.filter((x) => x != null)
  if (v.length < 2) return ''
  const mn = Math.min(...v),
    mx = Math.max(...v),
    sp = mx - mn || 1
  const pts = v.map((y, i) => [2 + ((w - 4) * i) / (v.length - 1), 3 + (h - 6) * (1 - (y - mn) / sp)])
  const last = pts[pts.length - 1]
  return svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${mono(pts)}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.2" fill="${color}"/></svg>`,
  )
}
