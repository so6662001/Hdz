/* 客户跟进：/followups/** */
import { db, state, saveState } from '../db'
import { MockError } from '../index'
import { M, Period, IDX, createScope, NOW, DAY, RULES } from '../engine'
import { fmt } from '../text'
import { ts, r, int, periodDto, paginate, sortRows, csvBlob, repName } from '../dto'

const C = db
const R = RULES

/* 跟进对象：线索 / 商机 / 成交客户 */
const TARGET = {
  lead: { code: 'LEAD', name: '线索', trendName: '线索' },
  opp: { code: 'OPP', name: '商机', trendName: '商机' },
  cust: { code: 'CUSTOMER', name: '客户', trendName: '成交客户回访' },
}
const TARGET_KEYS = ['lead', 'opp', 'cust']

/* 派回访任务后要求完成的天数 */
const VISIT_TASK_DUE_DAYS = 3

/* 面访 = 拜访 + 会议 */
const isVisit = (f) => f.type === '拜访' || f.type === '会议'
const visitRate = (xs) => M.rate(xs.filter(isVisit).length, xs.length)
const nextPlanRate = (xs) => M.rate(xs.filter((f) => f.hasNext).length, xs.length)
const covered7 = (o) => NOW - (o.lastFuAt || 0) <= 7 * DAY

/* 区间内的工作日天数（周一至周五，不扣法定节假日），至少为 1 */
const workdays = (p) => {
  let n = 0
  for (let t = p.a; t < p.b; t += DAY) {
    const d = new Date(t).getDay()
    if (d !== 0 && d !== 6) n++
  }
  return Math.max(1, n)
}

const weekDto = (w) => ({ label: w.label, current: w.cur })

/* ---------- 逾期未回访的成交客户（快照） ---------- */
const TIER_ORDER = { A: 0, B: 1, C: 2 }

/* 默认顺序：等级 A → C，同级按逾期天数从长到短 */
const overdueCusts = (Q) =>
  Q.custs()
    .filter((x) => x.overdue)
    .sort((a, b) => TIER_ORDER[a.c.tier] - TIER_ORDER[b.c.tier] || b.over - a.over)

const TAGS = [
  ['all', '全部逾期', () => true],
  ['A', 'A 级', (x) => x.c.tier === 'A'],
  ['B', 'B 级', (x) => x.c.tier === 'B'],
  ['C', 'C 级', (x) => x.c.tier === 'C'],
  ['x2', '超过要求 2 倍', (x) => x.gap > x.limit * 2],
  ['never', '成交后从未回访', (x) => !x.last],
]

const filterOverdue = (Q, query) => overdueCusts(Q).filter((TAGS.find((x) => x[0] === query.tag) || TAGS[0])[2])

const OVERDUE_SORTERS = {
  tier: (x) => x.c.tier,
  company: (x) => x.c.company,
  ownerName: (x) => repName(x.c.owner),
  wonAmount: (x) => x.c.wonAmt,
  // 从未触达视为最久，降序时排在最前
  lastTouch: (x) => -(x.last || 0),
  gapRatio: (x) => x.gap / x.limit,
  overdueDays: (x) => x.over,
}

const overdueRow = (x) => ({
  id: x.c.id,
  company: x.c.company,
  tier: x.c.tier,
  industry: x.c.industry,
  region: x.c.region,
  ownerId: x.c.owner,
  ownerName: repName(x.c.owner),
  wonAmount: r(x.c.wonAmt, 2),
  wonCount: x.c.wonCount,
  lastTouchAt: ts(x.last),
  gapDays: Math.floor(x.gap),
  touchLimitDays: x.limit,
  overdueDays: Math.floor(x.over),
  severe: x.gap > x.limit * 2,
  visitTaskAt: ts(state.visitTasks[x.c.id]),
})

/* ---------- 汇总 ---------- */
function summary(query) {
  const Q = createScope(query)
  const P = Period.of(query.range)
  const reps = Q.reps()
  const fus = Q.fus(P)
  const pf = P.prev ? Q.fus(P.prev) : null
  const wd = workdays(P)

  const open = Q.open()
  const covered = open.filter(covered7).length
  const custs = Q.custs()
  const late = overdueCusts(Q)

  const leads = Q.leads(P)
  const pl = P.prev ? Q.leads(P.prev) : null
  const respOf = (xs, src, sla) =>
    xs
      ? M.resp(
          xs.filter((l) => l.source === src),
          sla,
        )
      : {}
  const rM = respOf(leads, 'MKT', R.mktSlaH)
  const rC = respOf(leads, 'CS', R.csSlaH)
  const prM = respOf(pl, 'MKT', R.mktSlaH)
  const prC = respOf(pl, 'CS', R.csSlaH)

  /* 赢单 / 输单商机的跟进强度：跟进间隔 = 商机存续天数 ÷ 跟进次数（没有跟进记录的商机不参与） */
  const intensity = (xs) => {
    const rows = xs.map((o) => {
      const fl = IDX.fuOf(o.id)
      return {
        n: fl.length,
        v: fl.filter(isVisit).length,
        gap: fl.length ? (o.closedAt - o.createdAt) / DAY / fl.length : null,
        resp: C.lead(o.lead).respH,
      }
    })
    return {
      count: xs.length,
      avgFollowups: r(M.avg(rows, (x) => x.n)),
      avgVisits: r(M.avg(rows, (x) => x.v)),
      avgGapDays: r(
        M.avg(
          rows.filter((x) => x.gap != null),
          (x) => x.gap,
        ),
      ),
      medianRespHours: r(
        M.median(
          rows.filter((x) => x.resp != null && x.resp > 0),
          (x) => x.resp,
        ),
      ),
    }
  }

  const wk12 = Period.weeks(12)
  const wf = wk12.map((w) => Q.fus(w))
  const wk8 = Period.weeks(8)
  const heatRows = reps.map((rep) => ({
    repId: rep.id,
    repName: rep.name,
    data: wk8.map((w) => C.fus.filter((f) => f.owner === rep.id && f.at >= w.a && f.at < w.b).length),
  }))

  const repRows = reps.map((rep) => {
    const xs = fus.filter((f) => f.owner === rep.id)
    const op = open.filter((o) => o.owner === rep.id)
    const lc = late.filter((x) => x.c.owner === rep.id)
    return {
      repId: rep.id,
      repName: rep.name,
      teamId: rep.team,
      teamName: C.team(rep.team).name,
      followups: xs.length,
      perWorkday: xs.length / wd,
      visitRate: r(visitRate(xs)),
      nextPlanRate: r(nextPlanRate(xs)),
      leadFollowups: xs.filter((f) => f.obj === 'lead').length,
      oppFollowups: xs.filter((f) => f.obj === 'opp').length,
      customerFollowups: xs.filter((f) => f.obj === 'cust').length,
      oppCoverRate: r(M.rate(op.filter(covered7).length, op.length)),
      overdueCustomers: lc.length,
      overdueA: lc.filter((x) => x.c.tier === 'A').length,
    }
  })
  const avgDay = M.avg(repRows, (x) => x.perWorkday)

  return {
    period: periodDto(P),
    scopeName: Q.scopeName,
    kpi: {
      followups: fus.length,
      followupsPrev: pf ? pf.length : null,
      workdays: wd,
      perRepWorkday: r(fus.length / wd / (reps.length || 1)),
      visitRate: r(visitRate(fus)),
      visitRatePrev: pf ? r(visitRate(pf)) : null,
      nextPlanRate: r(nextPlanRate(fus)),
      nextPlanRatePrev: pf ? r(nextPlanRate(pf)) : null,
      openOpps: open.length,
      oppCoverRate: r(M.rate(covered, open.length)),
      oppUncovered: open.length - covered,
      customers: custs.length,
      customerOnTimeRate: r(M.rate(custs.length - late.length, custs.length)),
      overdueCustomers: late.length,
      mktRespRate: r(rM.rate),
      mktRespRatePrev: r(prM.rate),
      mktMedianRespHours: r(rM.median),
      csRespRate: r(rC.rate),
      csRespRatePrev: r(prC.rate),
      csMedianRespHours: r(rC.median),
    },
    trend: {
      weeks: wk12.map(weekDto),
      byTarget: TARGET_KEYS.map((k) => ({
        targetType: TARGET[k].code,
        name: TARGET[k].trendName,
        data: wf.map((xs) => xs.filter((f) => f.obj === k).length),
      })),
      byType: C.FU_TYPES.map((t) => ({ type: t, data: wf.map((xs) => xs.filter((f) => f.type === t).length) })),
    },
    typeDist: C.FU_TYPES.map((t) => ({ type: t, count: fus.filter((f) => f.type === t).length })),
    heat: {
      weeks: wk8.map(weekDto),
      reps: heatRows,
      max: Math.max(1, ...heatRows.map((x) => Math.max(...x.data))),
    },
    outcome: { won: intensity(Q.won(P)), lost: intensity(Q.lost(P)) },
    tiers: ['A', 'B', 'C'].map((t) => {
      const xs = custs.filter((x) => x.c.tier === t)
      const ok = xs.filter((x) => !x.overdue).length
      return {
        tier: t,
        touchLimitDays: R.custTouch[t],
        customers: xs.length,
        onTime: ok,
        onTimeRate: r(M.rate(ok, xs.length)),
      }
    }),
    overdue: {
      total: late.length,
      tags: TAGS.map((x) => ({ key: x[0], name: x[1], count: late.filter(x[2]).length })),
    },
    byRep: repRows.map((x) => ({
      ...x,
      perWorkday: r(x.perWorkday),
      perWorkdayLow: x.perWorkday < avgDay * 0.7,
    })),
  }
}

/* ---------- 跟进记录抽检 ---------- */
const targetCompany = (f) =>
  f.obj === 'lead' ? C.lead(f.ref).company : f.obj === 'opp' ? C.opp(f.ref).company : C.cust(f.ref).company

const recordRow = (f) => ({
  id: f.id,
  at: ts(f.at),
  ownerId: f.owner,
  ownerName: repName(f.owner),
  targetType: TARGET[f.obj].code,
  targetTypeName: TARGET[f.obj].name,
  targetId: f.ref,
  company: targetCompany(f),
  type: f.type,
  note: f.note,
  hasNext: !!f.hasNext,
  nextAt: ts(f.nextAt),
})

/* 区间内最近的 limit 条跟进记录，从新到旧 */
function recent(query) {
  const fus = createScope(query).fus(Period.of(query.range))
  const only = query.onlyNoNext === 'true' || query.onlyNoNext === '1'
  const limit = Math.min(200, Math.max(1, int(query.limit, 60)))
  const list = []
  for (let i = fus.length - 1; i >= 0 && list.length < limit; i--) if (!only || !fus[i].hasNext) list.push(fus[i])
  return { limit, list: list.map(recordRow) }
}

export default {
  'GET /followups/summary': ({ query }) => summary(query),

  'GET /followups/overdue-customers': ({ query }) =>
    paginate(filterOverdue(createScope(query), query), query, { sorters: OVERDUE_SORTERS, toDto: overdueRow }),

  'GET /followups/overdue-customers/export': ({ query }) =>
    csvBlob(
      [
        { title: '等级', value: (x) => x.c.tier },
        { title: '客户', value: (x) => x.c.company },
        { title: '负责人', value: (x) => repName(x.c.owner) },
        { title: '累计成交（万元）', value: (x) => x.c.wonAmt },
        { title: '最近触达', value: (x) => (x.last ? fmt.ymd(x.last) : '从未') },
        { title: '间隔 / 要求', value: (x) => Math.floor(x.gap) },
        { title: '已逾期', value: (x) => Math.floor(x.over) },
      ],
      sortRows(filterOverdue(createScope(query), query), query, { sorters: OVERDUE_SORTERS }),
    ),

  'GET /followups/recent': ({ query }) => recent(query),

  /* 给客户负责人派回访任务 */
  'POST /followups/visit-tasks': ({ body }) => {
    const c = body.customerId && C.cust(body.customerId)
    if (!c) throw new MockError(404, '客户不存在')
    if (!c.firstDealAt) throw new MockError(400, '该客户尚未成交，不需要回访')
    const at = Date.now()
    state.visitTasks[c.id] = at
    saveState()
    return {
      customerId: c.id,
      company: c.company,
      ownerId: c.owner,
      ownerName: repName(c.owner),
      dueDays: VISIT_TASK_DUE_DAYS,
      createdAt: ts(at),
    }
  },
}
