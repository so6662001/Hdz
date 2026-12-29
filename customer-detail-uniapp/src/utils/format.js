/* 格式化。接口返回的是原始数字和 YYYY-MM-DD 日期，页面上的千分位、单位、相对日期都在这里处理 */
const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export const toTime = (s) => {
  const a = String(s).split('-').map(Number)
  return Date.UTC(a[0], a[1] - 1, a[2])
}

// 不用 toLocaleString：部分小程序基础库和旧安卓内核不支持带参数的写法
export const num = (v, d = 2) => {
  const n = Number(v) || 0
  const [i, f] = Math.abs(n).toFixed(d).split('.')
  const neg = n < 0 && Number(Math.abs(n).toFixed(d)) !== 0
  return (neg ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f ? '.' + f : '')
}

export const fmt = {
  num,
  /** 2026-12-15 → 12-15 */
  md: (s) => String(s).slice(5),
  /** 2026-12-15 → 15 */
  dd: (s) => String(s).slice(8),
  /** 2026-12-15 → 12 */
  mm: (s) => String(s).slice(5, 7),
  /** 2026-12 或 2026-12-15 → 2026 年 12 月 */
  month: (s) => String(s).slice(0, 4) + ' 年 ' + Number(String(s).slice(5, 7)) + ' 月',
  week: (s) => WEEK[new Date(toTime(s)).getUTCDay()],
  tons: (v, d = 3) => num(v, d),
  /** 吨数没有小数就不显示小数位 */
  tonsAuto: (v) => num(v, v % 1 ? 3 : 0),
  yuan: (v) => num(v, 2),
  /** 与 PC 一致：满 1 万按「万」显示，否则显示到分 */
  wan: (v) => (Math.abs(v) >= 1e4 ? num(v / 1e4, 2) + '万' : num(v, 2)),
  pct: (v, d = 1) => (v * 100).toFixed(d) + '%',
  ppt: (v) => (v == null ? '—' : Number(v).toFixed(2)),
  /** 相对今天。n = 今天 − 那一天，单位天；负数表示将来 */
  rel(n) {
    if (n === 0) return '今天'
    if (n === 1) return '昨天'
    if (n === 2) return '前天'
    if (n === -1) return '明天'
    if (n === -2) return '后天'
    return n > 0 ? n + ' 天前' : -n + ' 天后'
  },
}

/* 价差 = 价格 − 挂牌价：负数是低于挂牌（让了多少），正数是高于挂牌 */
export const diffNum = (n) => (n === 0 ? '0' : (n > 0 ? '+' : '−') + num(Math.abs(n), 0))
export const diffTone = (n) => (n < 0 ? 'low' : n > 0 ? 'high' : 'flat')
export const diffWord = (n) => (n < 0 ? '低于挂牌' : n > 0 ? '高于挂牌' : '与挂牌持平')
export const diffText = (n) => (n === 0 ? '与挂牌持平' : '较挂牌 ' + diffNum(n))

/* 标签颜色只表达状态 */
export const ORDER_TONE = { 执行中: 'brand', 已完成: 'ok' }
export const QUOTE_TONE = { 待报价: 'warn', 已成交: 'ok', 未成交: 'mute' }
// 没列出来的结论按中性灰显示
export const RESULT_TONE = {
  有意向: 'ok',
  已成交: 'ok',
  小单恢复: 'ok',
  承诺回款: 'ok',
  约定拜访: '',
  已报价: '',
  需求确认: '',
  对账完成: '',
  无明确结论: 'mute',
  无需求: 'mute',
}
export const resultTone = (r) => (r in RESULT_TONE ? RESULT_TONE[r] : 'mute')
const WAY_ICON = { 电话: 'phone', 企微: 'chat', 上门拜访: 'pin', 客户来电: 'phone', 客户到访: 'home', 其他: 'edit' }
export const wayIcon = (w, d = 'edit') => WAY_ICON[w] || d
