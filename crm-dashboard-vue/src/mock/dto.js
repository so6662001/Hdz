/* 模拟后端 · 出参转换
 * 接口约定（真实后端保持一致即可直接替换）：
 * - 时间：字符串 'YYYY-MM-DD HH:mm:ss'，没有则为 null
 * - 金额：万元；比率：0–1 的小数；时长：字段名带单位（xxxDays / xxxHours）
 * - 枚举：返回编码，同时给出中文名（xxxName），前端不需要自己维护字典
 * - 分页：入参 page（从 1 起）/ size / sortBy / order（asc | desc），出参 { list, total, page, size } */
import { db } from './db'
import { NOW, DAY, health } from './engine'

const C = db
const p2 = (n) => String(n).padStart(2, '0')

/* 毫秒时间戳 → 'YYYY-MM-DD HH:mm:ss' */
export const ts = (t) => {
  if (!t) return null
  const d = new Date(t)
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`
}

/* 小数保留位数，空值统一成 null */
export const r = (v, d = 6) => {
  if (v == null || typeof v !== 'number' || !isFinite(v)) return null
  const k = 10 ** d
  return Math.round(v * k) / k
}

export const int = (v, dft) => {
  const n = parseInt(v, 10)
  return isNaN(n) ? dft : n
}

export const repName = (id) => (id && C.rep(id) ? C.rep(id).name : null)
export const teamNameOf = (repId) => (repId && C.rep(repId) ? C.team(C.rep(repId).team).name : null)
export const csName = (id) => (id && C.csr(id) ? C.csr(id).name : null)
export const sourceName = (id) => (C.SOURCES[id] ? C.SOURCES[id].name : null)
export const stageName = (id) => (id && C.stage(id) ? C.stage(id).name : null)

/* 统计区间 */
export const periodDto = (P) => ({
  key: P.key,
  label: P.label,
  short: P.short,
  compareLabel: P.cmp,
  start: ts(P.a),
  end: ts(P.b),
  progress: r(P.progress),
  closed: P.closed,
  hasPrev: !!P.prev,
})

/* 排序。sorters：{ 排序字段: (row) => 排序值 }；空值排最后 */
export function sortRows(rows, query, { sorters = {}, defaultSort } = {}) {
  const custom = query.sortBy && sorters[query.sortBy]
  const sortBy = custom ? query.sortBy : defaultSort && defaultSort.sortBy
  const dir = (custom ? query.order : defaultSort && defaultSort.order) === 'asc' ? 1 : -1
  const list = rows.slice()
  if (!sortBy || !sorters[sortBy]) return list
  const f = sorters[sortBy]
  return list.sort((a, b) => {
    const x = f(a)
    const y = f(b)
    if (x == null && y == null) return 0
    if (x == null) return 1
    if (y == null) return -1
    return (
      (typeof x === 'number' && typeof y === 'number'
        ? x - y
        : String(x).localeCompare(String(y), 'zh', { numeric: true })) * dir
    )
  })
}

/* 排序 + 分页。toDto：行转换 */
export function paginate(rows, query, { sorters, defaultSort, toDto } = {}) {
  const page = Math.max(1, int(query.page, 1))
  const size = Math.min(200, Math.max(1, int(query.size, 20)))
  const sorted = sortRows(rows, query, { sorters, defaultSort })
  const list = sorted.slice((page - 1) * size, page * size)
  return { list: toDto ? list.map(toDto) : list, total: sorted.length, page, size }
}

/* 导出文件。columns：[{ title, value: (row) => 文本 }]。真实后端返回 text/csv 或 xlsx 文件流 */
export function csvBlob(columns, rows) {
  const q = (v) => {
    v = v == null ? '' : String(v)
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v
  }
  const txt =
    '\ufeff' +
    [columns.map((c) => q(c.title)).join(',')]
      .concat(rows.map((row) => columns.map((c) => q(c.value(row))).join(',')))
      .join('\r\n')
  return new Blob([txt], { type: 'text/csv;charset=utf-8' })
}

/* 跟进记录 */
export const followupDto = (f) => ({
  id: f.id,
  at: ts(f.at),
  ownerId: f.owner,
  ownerName: repName(f.owner),
  type: f.type,
  note: f.note,
  hasNext: !!f.hasNext,
  nextAt: ts(f.nextAt),
})

export const followupList = (list, n = 10) =>
  list
    .slice()
    .sort((a, b) => b.at - a.at)
    .slice(0, n)
    .map(followupDto)

/* 商机健康度 */
export const healthDto = (hl) =>
  hl
    ? {
        level: hl.level,
        levelName: { stall: '停滞', over: '超期', ok: '正常' }[hl.level],
        dwellDays: r(hl.dwell, 2),
        stdDays: hl.std,
        noFollowDays: r(hl.noFu, 2),
        planLate: hl.planLate,
        reasons: hl.reasons,
      }
    : null

/* 商机阶段轨迹：每个阶段一个节点。state：done 已走过 / cur 当前 / todo 未到 */
export function stageTrack(o) {
  const ci = o.status === 'OPEN' ? C.stageIdx(o.stage) : -1
  const hl = o.status === 'OPEN' ? health(o) : null
  return C.STAGES.map((s, i) => {
    const h = o.hist[i]
    const nx = o.hist[i + 1]
    const end = nx ? nx.at : o.closedAt || NOW
    return {
      stageId: s.id,
      stageName: s.name,
      stdDays: s.std,
      enteredAt: h ? ts(h.at) : null,
      stayDays: h ? Math.max(0, Math.floor((end - h.at) / DAY)) : null,
      state: !h ? 'todo' : i === ci ? 'cur' : 'done',
      level: i === ci && hl ? hl.level : null,
    }
  })
}

/* 商机状态：OPEN 在手 / WON 已赢单 / LOST 已输单 */
export const oppStatusName = (o) =>
  o.status === 'WON' ? '已赢单' : o.status === 'LOST' ? '已输单' : stageName(o.stage)

/* 转介绍状态编码 */
export const REF_STATUS = {
  待分配: 'UNASSIGNED',
  待首联: 'UNCONTACTED',
  线索跟进中: 'LEAD_FOLLOWING',
  商机推进中: 'OPP_OPEN',
  已成交: 'WON',
  已输单: 'LOST',
  未转化关闭: 'UNCONVERTED',
  无效关闭: 'INVALID',
  超期回收: 'RECYCLED',
}
