/* 报表列的构造器。
 * 报表是定稿的表格输出：每一列按这里声明的类型和精度取值，页面展示、排序、导出用的是同一个值。
 *   text      文字
 *   int       整数
 *   amount    金额（万元），保留 digits 位小数
 *   rate      比率（0–1），百分数保留 digits 位小数
 *   duration  时长（小时）
 *   ratio     投入产出比（1 : N 里的 N），保留 digits 位小数
 *   date      日期（当天 00:00:00）
 *   datetime  时间（精确到分钟）
 *   bool      是 / 否
 * 取值为 null 表示没有内容；非文字列的取值也可以是一段文字，表示该行在这一列是一个状态而不是数值
 * （如「未联系」「未约定」），原样展示。 */
import { r, ts } from '../../dto'
import { fmt } from '../../text'

const num = (v) => typeof v === 'number' && isFinite(v)
/* 非数值：文字状态原样保留，其余视为空 */
const other = (v) => (typeof v === 'string' && v !== '' ? v : null)

const NORMALIZE = {
  text: (v) => (v == null || v === '' ? null : String(v)),
  int: (v) => (num(v) ? v : other(v)),
  amount: (v, d) => (num(v) ? Math.round(v * 10 ** d) / 10 ** d : other(v)),
  rate: (v, d) => (num(v) ? r(Number((v * 100).toFixed(d)) / 100, d + 2) : other(v)),
  duration: (v) => (num(v) ? r(v, 8) : other(v)),
  ratio: (v, d) => (num(v) ? Number(v.toFixed(d)) : other(v)),
  date: (v) => (num(v) ? ts(v).slice(0, 10) + ' 00:00:00' : other(v)),
  datetime: (v) => (num(v) ? ts(v).slice(0, 16) + ':00' : other(v)),
  bool: (v) => (v == null ? null : !!v),
}
const RIGHT = ['int', 'amount', 'rate', 'duration', 'ratio']

/* get(row) 返回原始值：金额、比率不必先舍入，日期传毫秒时间戳。
 * opts.blank：取值为 null 表示「不适用」而不是「算不出来」，导出为空而不是「—」 */
const make =
  (type, digits = null) =>
  (key, title, get, description = null, opts = {}) => ({
    key,
    title,
    type,
    digits,
    align: RIGHT.includes(type) ? 'right' : 'left',
    description,
    blank: !!opts.blank,
    value: (row) => NORMALIZE[type](get(row), digits),
  })

export const text = make('text')
export const int = make('int')
export const amount = make('amount', 1)
export const rate = make('rate', 0)
export const rate1 = make('rate', 1)
export const duration = make('duration')
export const ratio = make('ratio', 1)
export const date = make('date')
export const datetime = make('datetime')
export const bool = make('bool')

/* 接口返回的列定义 */
export const columnDto = (c) => ({
  key: c.key,
  title: c.title,
  type: c.type,
  digits: c.digits,
  align: c.align,
  description: c.description,
})

const TIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/

/* 导出文件里的单元格：与页面上显示的文字一致（比率带 %，算不出来的比率、时长为「—」） */
export function exportValue(c, v) {
  if (v == null) return !c.blank && (c.type === 'rate' || c.type === 'duration') ? '—' : ''
  if (c.type === 'bool') return v ? '是' : '否'
  if (typeof v === 'string') {
    if (c.type === 'date' && TIME.test(v)) return v.slice(0, 10)
    if (c.type === 'datetime' && TIME.test(v)) return v.slice(0, 16)
    return v
  }
  if (c.type === 'rate') return fmt.pct(v, c.digits)
  if (c.type === 'duration') return fmt.dur(v)
  if (c.type === 'ratio') return '1 : ' + v.toFixed(c.digits)
  return v
}
