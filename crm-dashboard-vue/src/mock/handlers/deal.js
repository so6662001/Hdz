/* 成交分析：/deals/** */
import { db } from '../db'
import { M, Period, createScope, DAY } from '../engine'
import { fmt } from '../text'
import { ts, r, periodDto, paginate, sortRows, csvBlob, repName, sourceName } from '../dto'

const C = db
const amt = M.amt

/* 大单门槛（万元） */
const BIG_AMOUNT = 30

/* 金额分段（万元）与成交周期分段（天），均为左闭右开 */
const AMOUNT_BANDS = [
  ['5 万以下', 0, 5],
  ['5–10 万', 5, 10],
  ['10–20 万', 10, 20],
  ['20–50 万', 20, 50],
  ['50 万以上', 50, 1e9],
]
const CYCLE_BANDS = [
  ['30 天内', 0, 30],
  ['31–45', 30, 45],
  ['46–60', 45, 60],
  ['61–90', 60, 90],
  ['90 天以上', 90, 1e9],
]

/* 成交周期：线索创建 → 赢单 */
const cycleOf = (o) => (o.closedAt - C.lead(o.lead).createdAt) / DAY
const leadToOpp = (o) => (o.createdAt - C.lead(o.lead).createdAt) / DAY
const oppToWon = (o) => (o.closedAt - o.createdAt) / DAY

/* 新客户 / 老客户分组：won、lost 为该类客户本期的赢单、输单，totalAmount 为本期全部成交额，prevWon 为上期赢单 */
const customerSeg = (won, lost, totalAmount, prevWon) => ({
  wonCount: won.length,
  wonAmount: r(amt(won), 2),
  wonAmountPrev: r(prevWon ? amt(prevWon) : null, 2),
  wonShare: r(M.rate(amt(won), totalAmount)),
  avgAmount: r(won.length ? amt(won) / won.length : null, 4),
  winRate: r(M.rate(won.length, won.length + lost.length)),
  cycleDays: r(M.cycle(won), 4),
})

/* 按维度汇总成交，成交额从高到低 */
const groupBy = (won, key) =>
  Array.from(M.group(won, key))
    .map(([name, xs]) => ({ name, count: xs.length, amount: r(amt(xs), 2) }))
    .sort((a, b) => b.amount - a.amount)

function summary(query) {
  const Q = createScope(query)
  const P = Period.of(query.range)
  const won = Q.won(P)
  const lost = Q.lost(P)
  const d = M.deal(won, lost)
  const pw = P.prev ? Q.won(P.prev) : null
  const pd = pw ? M.deal(pw, Q.lost(P.prev)) : {}
  const isNew = (o) => !o.isOldCust
  const isOld = (o) => o.isOldCust
  const big = won.filter((o) => o.amount >= BIG_AMOUNT)

  const o2w = M.avg(won, oppToWon)
  const std = M.sum(C.STAGES, (s) => s.std)
  const sources = Object.values(C.SOURCES).filter((s) => !Q.source || s.id === Q.source)

  return {
    period: periodDto(P),
    scopeName: Q.scopeName,
    overview: {
      wonAmount: r(d.amt, 2),
      wonAmountPrev: r(pd.amt, 2),
      wonCount: d.n,
      wonCountPrev: pw ? pd.n : null,
      winRate: r(d.win),
      avgAmount: r(d.avg, 4),
      avgAmountPrev: r(pd.avg, 4),
      cycleDays: r(M.cycle(won), 4),
      cycleDaysPrev: r(pw ? M.cycle(pw) : null, 4),
    },
    newCustomer: customerSeg(won.filter(isNew), lost.filter(isNew), d.amt, pw && pw.filter(isNew)),
    oldCustomer: customerSeg(won.filter(isOld), lost.filter(isOld), d.amt, pw && pw.filter(isOld)),
    bigDeal: {
      thresholdAmount: BIG_AMOUNT,
      wonCount: big.length,
      wonAmount: r(amt(big), 2),
      wonShare: r(M.rate(amt(big), d.amt)),
    },
    monthly: Period.months(12).map((m) => {
      const xs = Q.won(m)
      return {
        label: m.label,
        current: m.cur,
        newAmount: r(amt(xs.filter(isNew)), 2),
        oldAmount: r(amt(xs.filter(isOld)), 2),
        wonCount: xs.length,
      }
    }),
    byProduct: groupBy(won, (o) => o.product),
    byIndustry: groupBy(won, (o) => o.industry),
    byRegion: groupBy(won, (o) => o.region),
    amountBands: AMOUNT_BANDS.map((b) => {
      const xs = won.filter((o) => o.amount >= b[1] && o.amount < b[2])
      return {
        name: b[0],
        count: xs.length,
        amount: r(amt(xs), 2),
        countRate: r(M.rate(xs.length, won.length)),
        amountRate: r(M.rate(amt(xs), d.amt)),
      }
    }),
    cycle: {
      oppToWonDays: r(o2w, 4),
      stageStdDays: std,
      overStdDays: o2w != null && o2w > std ? r(o2w - std, 4) : null,
      bySource: sources.map((s) => {
        const xs = won.filter((o) => o.source === s.id)
        return {
          source: s.id,
          sourceName: s.name,
          leadToOppDays: r(M.avg(xs, leadToOpp), 4),
          oppToWonDays: r(M.avg(xs, oppToWon), 4),
        }
      }),
      bands: CYCLE_BANDS.map((b) => ({
        name: b[0],
        count: won.filter((o) => cycleOf(o) >= b[1] && cycleOf(o) < b[2]).length,
      })),
    },
  }
}

/* 成交明细的一行 */
const wonRow = (o) => ({
  id: o.id,
  closedAt: ts(o.closedAt),
  company: o.company,
  industry: o.industry,
  region: o.region,
  isOldCustomer: !!o.isOldCust,
  source: o.source,
  sourceName: sourceName(o.source),
  sub: o.sub,
  product: o.product,
  ownerId: o.owner,
  ownerName: repName(o.owner),
  amount: o.amount,
  cycleDays: Math.round(cycleOf(o)),
  followupCount: o.fuCount,
})

/* 周期按未取整的天数排序，避免同一天数内顺序不稳定 */
const SORTERS = {
  closedAt: (o) => o.closedAt,
  company: (o) => o.company,
  isOldCustomer: (o) => (o.isOldCust ? 1 : 0),
  source: (o) => o.source,
  sub: (o) => o.sub,
  product: (o) => o.product,
  ownerName: (o) => repName(o.owner),
  amount: (o) => o.amount,
  cycleDays: cycleOf,
  followupCount: (o) => o.fuCount,
}
const LIST_OPTS = { sorters: SORTERS, defaultSort: { sortBy: 'amount', order: 'desc' } }

const wonOf = (query) => createScope(query).won(Period.of(query.range))

export default {
  'GET /deals/summary': ({ query }) => summary(query),

  'GET /deals/won': ({ query }) => paginate(wonOf(query), query, { ...LIST_OPTS, toDto: wonRow }),

  'GET /deals/won/export': ({ query }) =>
    csvBlob(
      [
        { title: '成交日期', value: (o) => fmt.ymd(o.closedAt) },
        { title: '客户', value: (o) => o.company },
        { title: '客户类型', value: (o) => (o.isOldCust ? '老客户' : '新客户') },
        { title: '来源', value: (o) => sourceName(o.source) },
        { title: '子来源', value: (o) => o.sub },
        { title: '产品', value: (o) => o.product },
        { title: '销售', value: (o) => repName(o.owner) },
        { title: '金额（万元）', value: (o) => o.amount },
        { title: '周期（天）', value: (o) => Math.round(cycleOf(o)) },
        { title: '跟进次数', value: (o) => o.fuCount },
      ],
      sortRows(wonOf(query), query, LIST_OPTS),
    ),
}
