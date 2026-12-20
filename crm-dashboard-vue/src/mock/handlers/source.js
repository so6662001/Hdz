/* 来源分析：/sources/** */
import { db, state, saveState } from '../db'
import { MockError } from '../index'
import { M, Period, createScope, NOW, DAY, H, RULES } from '../engine'
import { ts, r, periodDto, paginate, repName, sourceName } from '../dto'

const C = db
const R = RULES
const SRC = Object.values(C.SOURCES)

/* 本页只支持团队 / 销售筛选，来源筛选不生效 */
const scopeOf = (q) => createScope({ teamId: q.teamId, repId: q.repId })

const FUNNEL_STEPS = [
  ['leads', '新增线索', (f) => f.n],
  ['contacted', '已联系', (f) => f.contacted],
  ['valid', '有效线索', (f) => f.valid],
  ['converted', '转为商机', (f) => f.conv],
  ['won', '赢单', (f) => f.won],
]

/* 营销线索首响时长分组（小时，左闭右开） */
const RESP_BUCKETS = [
  ['30 分钟内', 0, 0.5],
  ['30 分钟–2 小时', 0.5, 2],
  ['2–24 小时', 2, 24],
  ['24 小时以上', 24, 1e9],
]

/* 「谁更擅长哪类来源」：样本少于这个条数不给转商机率 */
const FIT_MIN_LEADS = 8
/* 转商机率达到全员均值的这个倍数才算有相对优势 */
const FIT_ADVANTAGE = 1.1

function summary(query) {
  const Q = scopeOf(query)
  const P = Period.of(query.range)
  const leads = Q.leads(P)
  const pleads = P.prev ? Q.leads(P.prev) : null
  const on = Q.oppsNew(P)
  const won = Q.won(P)
  const lost = Q.lost(P)
  const open = Q.open()
  const tot = M.amt(won)

  /* 期间营销投放：按自然月投放额，跨月按天折算 */
  const spend = (ch) => {
    let t = 0
    for (const m of Period.months(15)) {
      const ov = Math.min(m.end, P.b) - Math.max(m.a, P.a)
      if (ov > 0) t += ((C.spend[ch][m.y + '-' + String(m.m + 1).padStart(2, '0')] || 0) * ov) / (m.end - m.a)
    }
    return t
  }
  const mktSpend = M.sum(C.SUBS.MKT, (x) => spend(x[0]))

  const stat = (id) => {
    const L = leads.filter((l) => l.source === id)
    const w = won.filter((o) => o.source === id)
    const lo = lost.filter((o) => o.source === id)
    return {
      id,
      L,
      f: M.funnel(L),
      d: M.deal(w, lo),
      on: on.filter((o) => o.source === id),
      cyc: M.cycle(w),
      rs: id === 'SELF' ? null : M.resp(L, id === 'MKT' ? R.mktSlaH : R.csSlaH),
      open: open.filter((o) => o.source === id),
      pL: pleads ? pleads.filter((l) => l.source === id).length : null,
    }
  }
  const ss = SRC.map((s) => stat(s.id))

  /* 量与质：各来源在线索数、有效线索、新增商机、成交额里的占比，保留 3 位小数 */
  const share = (f) => {
    const t = M.sum(ss, f)
    return ss.map((x) => (t ? +(f(x) / t).toFixed(3) : null))
  }
  const mix = [share((x) => x.L.length), share((x) => x.f.valid), share((x) => x.on.length), share((x) => x.d.amt)]

  /* 近 12 个月趋势 */
  const mons = Period.months(12)
  const monData = mons.map((m) => ({ won: Q.won(m), leads: Q.leads(m), opps: Q.oppsNew(m) }))
  const ofSrc = (xs, id) => xs.filter((x) => x.source === id)

  /* 渠道 / 子来源 */
  const channels = []
  SRC.forEach((s) =>
    C.SUBS[s.id].forEach((x) => {
      const L = leads.filter((l) => l.source === s.id && l.sub === x[0])
      const f = M.funnel(L)
      const w = won.filter((o) => o.source === s.id && o.sub === x[0])
      const lo = lost.filter((o) => o.source === s.id && o.sub === x[0])
      const d = M.deal(w, lo)
      const sp = s.id === 'MKT' ? spend(x[0]) : null
      channels.push({
        source: s.id,
        sourceName: s.name,
        sub: x[0],
        leads: L.length,
        validRate: r(f.validRate),
        convRate: r(f.convRate),
        winRate: r(d.win),
        wonCount: d.n,
        wonAmount: r(d.amt, 2),
        spendAmount: r(sp),
        leadCost: sp && L.length ? r((sp * 10000) / L.length) : null,
        validLeadCost: sp && f.valid ? r((sp * 10000) / f.valid) : null,
        roi: sp ? r(d.amt / sp) : null,
      })
    }),
  )

  /* 营销首响与转化：近 12 个月、已满 45 天的营销线索 */
  const mk = C.leads.filter(
    (l) =>
      l.source === 'MKT' && Q.byRep(l) && l.assignedAt && l.createdAt > NOW - 365 * DAY && l.createdAt < NOW - 45 * DAY,
  )
  const convOf = (xs) => M.rate(xs.filter((l) => l.opp).length, xs.length)
  const never = mk.filter((l) => !l.contactAt)

  /* 未转化原因：本期关闭且填写了原因的线索 */
  const closed = C.leads.filter((l) => Q.byRep(l) && l.closedAt >= P.a && l.closedAt < P.b && l.closeReason)
  const reasons = Array.from(M.group(closed, (l) => l.closeReason))
    .sort((a, b) => b[1].length - a[1].length)
    .map((x) => x[0])

  /* 销售 × 来源：近 180 天、已满 14 天的线索；均值按全公司算，不受筛选影响 */
  const base = C.leads.filter((l) => l.createdAt > NOW - 180 * DAY && l.createdAt < NOW - 14 * DAY)
  const avg = {}
  SRC.forEach((s) => (avg[s.id] = convOf(base.filter((l) => l.source === s.id))))
  const fit = Q.reps().map((rep) => {
    let best = null
    const sources = SRC.map((s) => {
      const xs = base.filter((l) => l.owner === rep.id && l.source === s.id)
      const rate = xs.length >= FIT_MIN_LEADS ? convOf(xs) : null
      const idx = rate == null ? null : rate / avg[s.id]
      if (idx != null && (!best || idx > best.idx)) best = { s, idx }
      return { source: s.id, sourceName: s.name, leads: xs.length, convRate: r(rate) }
    })
    return {
      repId: rep.id,
      repName: rep.name,
      teamId: rep.team,
      teamName: C.team(rep.team).name,
      sources,
      bestSource: best ? best.s.id : null,
      bestSourceName: best ? best.s.name : null,
      bestIndex: best ? r(best.idx) : null,
      advantageRate: best && best.idx >= FIT_ADVANTAGE ? r(best.idx - 1) : null,
    }
  })

  return {
    period: periodDto(P),
    scopeName: Q.scopeName,
    sources: ss.map((x) => ({
      source: x.id,
      sourceName: sourceName(x.id),
      wonAmount: r(x.d.amt, 2),
      wonCount: x.d.n,
      wonShare: r(M.rate(x.d.amt, tot)),
      leads: x.L.length,
      leadsPrev: x.pL,
      validRate: r(x.f.validRate),
      convRate: r(x.f.convRate),
      winRate: r(x.d.win),
      avgAmount: r(x.d.avg),
      cycleDays: r(x.cyc),
      customerReferralRate:
        x.id === 'SELF' ? r(M.rate(x.L.filter((l) => l.sub.startsWith('客户推荐')).length, x.L.length)) : null,
      firstContactRate: x.rs ? r(x.rs.rate) : null,
      medianRespHours: x.rs ? r(x.rs.median) : null,
      openAmount: r(M.amt(x.open), 2),
      spendAmount: x.id === 'MKT' ? r(mktSpend) : null,
      roi: x.id === 'MKT' && mktSpend ? r(x.d.amt / mktSpend) : null,
      funnel: {
        steps: FUNNEL_STEPS.map((st, i) => ({
          key: st[0],
          name: st[1],
          count: st[2](x.f),
          stepRate: i ? r(M.rate(st[2](x.f), FUNNEL_STEPS[i - 1][2](x.f))) : null,
        })),
        wonAmount: r(x.f.wonAmt, 2),
        wonRate: r(x.f.wonRate),
        pending: x.f.pending,
      },
    })),
    trend: {
      months: mons.map((m) => ({ label: m.label, current: m.cur })),
      series: SRC.map((s) => ({
        source: s.id,
        sourceName: s.name,
        wonAmount: monData.map((m) => +M.amt(ofSrc(m.won, s.id)).toFixed(1)),
        leads: monData.map((m) => ofSrc(m.leads, s.id).length),
        newOpps: monData.map((m) => ofSrc(m.opps, s.id).length),
      })),
    },
    mix: ss.map((x, i) => ({
      source: x.id,
      sourceName: sourceName(x.id),
      leadShare: mix[0][i],
      validLeadShare: mix[1][i],
      newOppShare: mix[2][i],
      wonShare: mix[3][i],
    })),
    channels,
    respEffect: {
      buckets: RESP_BUCKETS.map((b) => {
        const xs = mk.filter((l) => l.contactAt && l.respH >= b[1] && l.respH < b[2])
        return { name: b[0], count: xs.length, convRate: r(convOf(xs)) }
      }).concat({ name: '从未联系', count: never.length, convRate: r(convOf(never)) }),
      neverCount: never.length,
      within2hConvRate: r(convOf(mk.filter((l) => l.contactAt && l.respH <= 2))),
      over24hConvRate: r(convOf(mk.filter((l) => l.contactAt && l.respH > 24))),
    },
    closeReasons: {
      reasons,
      series: SRC.map((s) => ({
        source: s.id,
        sourceName: s.name,
        data: reasons.map((k) => closed.filter((l) => l.closeReason === k && l.source === s.id).length),
      })),
    },
    lateLeadCount: Q.lateLeads().length,
    repFit: {
      averages: SRC.map((s) => ({ source: s.id, sourceName: s.name, convRate: r(avg[s.id]) })),
      reps: fit,
    },
  }
}

/* 超时未首联线索：默认等待最久的排前面 */
const lateLeads = (Q) => Q.lateLeads().sort((a, b) => a.assignedAt - b.assignedAt)

const lateRow = (l) => ({
  id: l.id,
  company: l.company,
  sub: l.sub,
  source: l.source,
  sourceName: sourceName(l.source),
  ownerId: l.owner,
  ownerName: repName(l.owner),
  assignedAt: ts(l.assignedAt),
  waitHours: r((NOW - l.assignedAt) / H),
})

const LATE_SORTERS = {
  company: (l) => l.company,
  source: (l) => l.source,
  ownerName: (l) => repName(l.owner),
  waitHours: (l) => NOW - l.assignedAt,
}

function urge(ids) {
  const list = [].concat(ids || []).filter((id) => C.lead(id) && C.lead(id).owner)
  if (!list.length) throw new MockError(400, '没有可催办的线索')
  const at = Date.now()
  list.forEach((id) => (state.urge[id] = at))
  saveState()
  return {
    count: list.length,
    repNames: Array.from(new Set(list.map((id) => repName(C.lead(id).owner)))),
    urgedAt: ts(at),
  }
}

export default {
  'GET /sources/summary': ({ query }) => summary(query),

  'GET /sources/late-leads': ({ query }) =>
    paginate(lateLeads(scopeOf(query)), query, {
      sorters: LATE_SORTERS,
      defaultSort: { sortBy: 'waitHours', order: 'desc' },
      toDto: lateRow,
    }),

  'POST /sources/late-leads/urge': ({ body }) => urge(body.ids),
}
