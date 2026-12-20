/* 前端展示用的格式化。接口返回的时间是 'YYYY-MM-DD HH:mm:ss' 字符串，金额单位万元，比率是 0–1 的小数。 */

const p2 = (n) => String(n).padStart(2, '0')

/* 接口时间字符串 → 毫秒时间戳 */
export const toMs = (t) => {
  if (t == null || t === '') return null
  if (typeof t === 'number') return t
  const v = new Date(String(t).replace(' ', 'T')).getTime()
  return isNaN(v) ? null : v
}

/* 数据截止时间（由 /meta 接口返回），用于「N 天前」这类相对时间 */
let serverNow = Date.now()
export const setServerNow = (t) => {
  serverNow = toMs(t) || Date.now()
}
export const getServerNow = () => serverNow

const DAY = 24 * 3600e3

export const fmt = {
  /* 千分位数字，d 为小数位 */
  n: (v, d) =>
    v == null || isNaN(v)
      ? '—'
      : Number(v).toLocaleString('zh-CN', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }),
  /* 金额（万元）：小于 100 保留 1 位小数 */
  wan: (v) => (v == null || isNaN(v) ? '—' : fmt.n(v, Math.abs(v) < 100 ? 1 : 0)),
  /* 比率 → 百分比 */
  pct: (v, d) => (v == null || isNaN(v) ? '—' : (v * 100).toFixed(d == null ? 1 : d) + '%'),
  /* MM-DD */
  date: (t) => {
    const v = toMs(t)
    if (!v) return '—'
    const d = new Date(v)
    return p2(d.getMonth() + 1) + '-' + p2(d.getDate())
  },
  /* YYYY-MM-DD */
  ymd: (t) => {
    const v = toMs(t)
    if (!v) return '—'
    const d = new Date(v)
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate())
  },
  /* MM-DD HH:mm */
  dt: (t) => {
    const v = toMs(t)
    if (!v) return '—'
    const d = new Date(v)
    return p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes())
  },
  /* 小时数 → 「35 分钟 / 3.5 小时 / 2.1 天」 */
  dur: (h) =>
    h == null || isNaN(h)
      ? '—'
      : h < 1
        ? Math.max(1, Math.round(h * 60)) + ' 分钟'
        : h < 48
          ? h.toFixed(1) + ' 小时'
          : (h / 24).toFixed(1) + ' 天',
  /* 天数（向下取整） */
  days: (d) => (d == null || isNaN(d) ? '—' : Math.floor(d) + ' 天'),
  /* 相对时间：今天 / N 天前 */
  ago: (t) => {
    const v = toMs(t)
    if (!v) return '从未'
    const d = Math.floor((serverNow - v) / DAY)
    return d <= 0 ? '今天' : d + ' 天前'
  },
}

/* 环比。返回 { text, tone } 或 null。
 * 默认相对变化；pp = 百分点差；abs = 直接相减并带单位；inv = 数值越低越好；neutral = 不区分好坏 */
export function delta(cur, prev, o = {}) {
  if (cur == null || prev == null || isNaN(cur) || isNaN(prev)) return null
  let d
  let txt
  if (o.pp) {
    d = (cur - prev) * 100
    txt = Math.abs(d).toFixed(1) + 'pp'
  } else if (o.abs) {
    d = cur - prev
    txt = fmt.n(Math.abs(d), o.d == null ? 1 : o.d) + (o.unit || '')
  } else {
    if (!prev) return null
    d = ((cur - prev) / prev) * 100
    txt = Math.abs(d).toFixed(1) + '%'
  }
  if (Math.abs(d) < 0.05) return { text: '持平', tone: 'flat' }
  const good = o.inv ? d < 0 : d > 0
  return { text: `${d > 0 ? '▲' : '▼'} ${txt}`, tone: o.neutral ? 'flat' : good ? 'up' : 'down' }
}

/* 达成率 → 进度条颜色 */
export const achTone = (v) => (v >= 1 ? 'ok' : v >= 0.7 ? '' : v >= 0.5 ? 'warn' : 'bad')

/* 保存接口返回的文件 */
export function saveBlob(blob, filename) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
