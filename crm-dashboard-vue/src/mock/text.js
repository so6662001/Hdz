/* 模拟后端内部用的文本格式化：拼接「风险原因」「系统结论」这类由后端生成的文案。
 * 入参时间是毫秒时间戳。前端展示用的格式化在 src/utils/format.js。 */
import { db } from './db'

const p2 = (n) => String(n).padStart(2, '0')

export const fmt = {
  n: (v, d) =>
    v == null || isNaN(v)
      ? '—'
      : Number(v).toLocaleString('zh-CN', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }),
  wan: (v) => (v == null || isNaN(v) ? '—' : fmt.n(v, Math.abs(v) < 100 ? 1 : 0)),
  pct: (v, d) => (v == null || isNaN(v) ? '—' : (v * 100).toFixed(d == null ? 1 : d) + '%'),
  date: (t) => {
    if (!t) return '—'
    const d = new Date(t)
    return p2(d.getMonth() + 1) + '-' + p2(d.getDate())
  },
  ymd: (t) => {
    if (!t) return '—'
    const d = new Date(t)
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate())
  },
  dt: (t) => {
    if (!t) return '—'
    const d = new Date(t)
    return p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes())
  },
  dur: (h) =>
    h == null || isNaN(h)
      ? '—'
      : h < 1
        ? Math.max(1, Math.round(h * 60)) + ' 分钟'
        : h < 48
          ? h.toFixed(1) + ' 小时'
          : (h / 24).toFixed(1) + ' 天',
  days: (d) => (d == null || isNaN(d) ? '—' : Math.floor(d) + ' 天'),
  ago: (t) => {
    if (!t) return '从未'
    const d = Math.floor((db.NOW - t) / db.DAY)
    return d <= 0 ? '今天' : d + ' 天前'
  },
}
