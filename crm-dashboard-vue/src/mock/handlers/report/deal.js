/* 成交类报表：D1 成交明细、D2 营销渠道投入产出 */
import { db } from '../../db'
import { M, Period, DAY } from '../../engine'
import { text, int, amount, ratio, date } from './columns'
import { rn, tn } from './common'

const C = db
const cycleDays = (o) => (o.closedAt - C.lead(o.lead).createdAt) / DAY

/* 渠道在区间 P 内的投放额：投放按自然月登记，区间只覆盖某月一部分时按天数折算 */
function spendOf(channel, P) {
  let total = 0
  for (const m of Period.months(15)) {
    const overlap = Math.min(m.end, P.b) - Math.max(m.a, P.a)
    if (overlap > 0)
      total += ((C.spend[channel][m.y + '-' + String(m.m + 1).padStart(2, '0')] || 0) * overlap) / (m.end - m.a)
  }
  return total
}

export default [
  {
    group: '成交',
    id: 'D1',
    name: '成交明细表',
    audience: '财务、销售运营',
    frequency: '每月',
    scope: '期间',
    usesRange: true,
    description: '期间内赢单商机逐条明细，含来源和成交周期。',
    detailType: 'opp',
    rowId: (o) => o.id,
    columns: [
      date('closedAt', '成交日期', (o) => o.closedAt),
      text('id', '商机编号', (o) => o.id),
      text('company', '客户', (o) => o.company),
      text('customerType', '客户类型', (o) => (o.isOldCust ? '老客户' : '新客户')),
      text('industry', '行业', (o) => o.industry),
      text('region', '区域', (o) => o.region),
      text('sourceName', '来源', (o) => C.SOURCES[o.source].name),
      text('sub', '子来源', (o) => o.sub),
      text('product', '产品', (o) => o.product),
      text('ownerName', '销售', (o) => rn(o.owner)),
      text('teamName', '团队', (o) => tn(o.owner)),
      amount('amount', '金额（万元）', (o) => o.amount),
      int('cycleDays', '成交周期（天）', (o) => Number(cycleDays(o).toFixed(0)), '线索创建 → 赢单'),
      int('followups', '跟进次数', (o) => o.fuCount),
    ],
    /* 最近成交的在前 */
    rows: ({ Q, P }) =>
      Q.won(P)
        .slice()
        .sort((a, b) => b.closedAt - a.closedAt),
  },
  {
    group: '成交',
    id: 'D2',
    name: '营销渠道投入产出报表',
    audience: '营销负责人',
    frequency: '每月',
    scope: '期间（建议选季度 / 年）',
    usesRange: true,
    description: '每个线上渠道花了多少钱、买来多少有效线索、最后成交多少。',
    columns: [
      text('channel', '渠道', (x) => x.name),
      amount('spend', '投放（万元）', (x) => x.sp),
      int('leads', '线索数', (x) => x.f.n),
      int('validLeads', '有效线索', (x) => x.f.valid),
      int('leadCost', '线索成本（元）', (x) => (x.f.n ? Math.round((x.sp * 1e4) / x.f.n) : null), '投放额 ÷ 线索数'),
      int('validLeadCost', '有效线索成本（元）', (x) => (x.f.valid ? Math.round((x.sp * 1e4) / x.f.valid) : null)),
      int('newOpps', '新增商机', (x) => x.f.conv),
      int('wonCount', '成交单数', (x) => x.w.length),
      amount('wonAmount', '成交额（万元）', (x) => M.amt(x.w), '期间内该渠道来源的赢单金额'),
      ratio('roi', '投入产出', (x) => (x.sp ? M.amt(x.w) / x.sp : null), '成交额 ÷ 投放额'),
    ],
    /* 每个线上营销渠道一行。线索按创建时间、成交按赢单时间归属到期间 */
    rows: ({ Q, P }) => {
      const L = Q.leads(P).filter((l) => l.source === 'MKT')
      const won = Q.won(P).filter((o) => o.source === 'MKT')
      return C.SUBS.MKT.map((x) => ({
        name: x[0],
        sp: spendOf(x[0], P),
        f: M.funnel(L.filter((l) => l.sub === x[0])),
        w: won.filter((o) => o.sub === x[0]),
      }))
    },
  },
]
