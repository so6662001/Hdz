/* 报表中心：/reports/**
 * 18 张标准报表的定义在 report/ 目录下，按分组拆成文件。每张报表的定义：
 *   group / id / name / audience / frequency / scope / description  目录与表头信息
 *   usesRange   是否按全局的时间范围取数（快照类、固定窗口类报表为 false）
 *   detailType  行可以打开的明细：lead / opp / customer / referral；配合 rowId(row) 给出编号
 *   columns     列定义（见 report/columns.js），value(row) 给出该列的取值
 *   rows        ({ Q, P }) => 全部行，已按报表的默认顺序排好
 * 新增报表只需要在这里加定义，页面按接口返回的列定义通用渲染。 */
import { state, saveState } from '../db'
import { MockError } from '../index'
import { M, Period, createScope } from '../engine'
import { ts, periodDto, paginate, sortRows, csvBlob } from '../dto'
import { columnDto, exportValue } from './report/columns'
import lead from './report/lead'
import opp from './report/opp'
import followup from './report/followup'
import deal from './report/deal'
import referral from './report/referral'
import team from './report/team'

const REPORTS = [...lead, ...opp, ...followup, ...deal, ...referral, ...team]
const DEFAULT_ID = 'R1'

const FREQUENCIES = ['每日', '每周一', '每周一、周四', '每月 1 日']
const TIMES = ['08:30', '09:00', '12:00', '18:00']
const CHANNELS = ['企业微信', '钉钉', '邮件']

function find(id) {
  const rp = REPORTS.find((x) => x.id === id)
  if (!rp) throw new MockError(404, '报表不存在')
  return rp
}

const info = (rp) => ({
  id: rp.id,
  group: rp.group,
  name: rp.name,
  description: rp.description,
  scope: rp.scope,
  audience: rp.audience,
  frequency: rp.frequency,
})

const subscriptionDto = (rp) => {
  const s = state.subs[rp.id]
  return s
    ? { frequency: s.frequency, time: s.time, channel: s.channel, recipients: s.recipients, updatedAt: ts(s.updatedAt) }
    : null
}

/* 未订阅时弹窗里的默认值：频率取最接近报表建议频率的选项，接收人取报表的主要使用者 */
const subscriptionDefaults = (rp) => ({
  frequency: rp.frequency.startsWith('每日') ? '每日' : rp.frequency.startsWith('每月') ? '每月 1 日' : '每周一',
  time: '09:00',
  channel: '企业微信',
  recipients: rp.audience,
})

/* 当前筛选下的全部行；排序字段就是列的 key，按该列的取值比较 */
function run(rp, query) {
  const Q = createScope(query)
  const P = Period.of(query.range)
  const rows = rp.rows({ Q, P })
  const sorters = Object.fromEntries(rp.columns.map((c) => [c.key, c.value]))
  return { P, rows, sorters }
}

const rowDto = (rp) => (row) => {
  const out = rp.rowId ? { id: rp.rowId(row) } : {}
  rp.columns.forEach((c) => (out[c.key] = c.value(row)))
  return out
}

export default {
  'GET /reports': () => ({
    defaultId: DEFAULT_ID,
    groups: Array.from(M.group(REPORTS, (x) => x.group)).map(([name, list]) => ({
      name,
      reports: list.map((rp) => ({ ...info(rp), subscribed: !!state.subs[rp.id] })),
    })),
    subscriptionOptions: { frequencies: FREQUENCIES, times: TIMES, channels: CHANNELS },
  }),

  'GET /reports/:id': ({ params, query }) => {
    const rp = find(params.id)
    const { P, rows, sorters } = run(rp, query)
    return {
      ...info(rp),
      period: rp.usesRange ? periodDto(P) : null,
      detailType: rp.detailType || null,
      columns: rp.columns.map(columnDto),
      ...paginate(rows, query, { sorters, toDto: rowDto(rp) }),
      summary: null,
      subscription: subscriptionDto(rp),
      subscriptionDefaults: subscriptionDefaults(rp),
    }
  },

  'GET /reports/:id/export': ({ params, query }) => {
    const rp = find(params.id)
    const { rows, sorters } = run(rp, query)
    return csvBlob(
      rp.columns.map((c) => ({ title: c.title, value: (row) => exportValue(c, c.value(row)) })),
      sortRows(rows, query, { sorters }),
    )
  },

  'POST /reports/:id/subscription': ({ params, body }) => {
    const rp = find(params.id)
    const recipients = String(body.recipients == null ? '' : body.recipients).trim()
    if (!FREQUENCIES.includes(body.frequency)) throw new MockError(400, '请选择推送频率')
    if (!TIMES.includes(body.time)) throw new MockError(400, '请选择推送时间')
    if (!CHANNELS.includes(body.channel)) throw new MockError(400, '请选择推送渠道')
    if (!recipients) throw new MockError(400, '请填写接收人')
    state.subs[rp.id] = {
      frequency: body.frequency,
      time: body.time,
      channel: body.channel,
      recipients,
      updatedAt: Date.now(),
    }
    saveState()
    return { reportId: rp.id, ...subscriptionDto(rp) }
  },

  'DELETE /reports/:id/subscription': ({ params }) => {
    const rp = find(params.id)
    delete state.subs[rp.id]
    saveState()
    return { reportId: rp.id }
  },
}
