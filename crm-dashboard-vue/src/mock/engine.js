/* 模拟后端 · 指标引擎
 * 这里的算法就是各接口的统计口径，真实后端可以照着用 SQL / 服务实现。
 * - M：聚合函数（成交、漏斗、首响）
 * - Period：时间范围（本月 / 上月 / 本季度 / 近 90 天 / 今年）及对比期
 * - createScope：按「团队 / 销售 / 来源」筛选后的取数入口
 * 内部时间一律是毫秒时间戳。 */
import { db } from './db'
import { fmt } from './text'

const C = db
export const { NOW, DAY, H, RULES, START } = db

export const M = {
  sum: (list, f) => {
    let s = 0
    for (const x of list) s += f(x) || 0
    return s
  },
  avg: (list, f) => (list.length ? M.sum(list, f) / list.length : null),
  median: (list, f) => {
    if (!list.length) return null
    const a = list.map(f).sort((x, y) => x - y)
    return a[a.length >> 1]
  },
  rate: (a, b) => (b ? a / b : null),
  group: (list, key) => {
    const m = new Map()
    for (const x of list) {
      const k = key(x)
      if (!m.has(k)) m.set(k, [])
      m.get(k).push(x)
    }
    return m
  },
  amt: (list) => M.sum(list, (o) => o.amount),
  /* 成交口径：赢单率 = 赢单数 ÷（赢单数 + 输单数），按结案时间归属 */
  deal: (won, lost) => ({
    n: won.length,
    amt: M.amt(won),
    lost: lost.length,
    win: M.rate(won.length, won.length + lost.length),
    avg: won.length ? M.amt(won) / won.length : null,
  }),
  /* 成交周期：线索创建 → 赢单，单位天 */
  cycle: (won) => M.avg(won, (o) => (o.closedAt - C.lead(o.lead).createdAt) / DAY),
  /* 线索漏斗（同期群口径）：以这批线索为分母，看它们截至今天走到了哪一步 */
  funnel: (leads) => {
    const f = { n: leads.length, contacted: 0, judged: 0, valid: 0, conv: 0, won: 0, wonAmt: 0, pending: 0 }
    for (const l of leads) {
      if (l.contactAt) f.contacted++
      if (l.valid !== null) f.judged++
      if (l.valid) f.valid++
      if (l.opp) {
        f.conv++
        const o = C.opp(l.opp)
        if (o.status === 'WON') {
          f.won++
          f.wonAmt += o.amount
        } else if (o.status === 'OPEN') f.pending++
      } else if (l.status === 'NEW' || l.status === 'FOLLOWING') f.pending++
    }
    f.validRate = M.rate(f.valid, f.judged)
    f.convRate = M.rate(f.conv, f.n)
    f.wonRate = M.rate(f.won, f.n)
    f.oppWin = M.rate(f.won, f.conv)
    return f
  },
  /* 首响：分配 → 首次联系。达标率分母 = 已联系 + 已超时仍未联系 */
  resp: (leads, slaH) => {
    const xs = leads.filter((l) => l.source !== 'SELF' && l.assignedAt)
    let ok = 0
    let due = 0
    const hs = []
    for (const l of xs) {
      if (l.contactAt) {
        due++
        hs.push(l.respH)
        if (l.respH <= slaH) ok++
      } else if (NOW - l.assignedAt > slaH * H) due++
    }
    hs.sort((a, b) => a - b)
    return {
      n: xs.length,
      due,
      ok,
      rate: M.rate(ok, due),
      median: hs.length ? hs[hs.length >> 1] : null,
      never: xs.filter((l) => !l.contactAt).length,
    }
  },
}

/* ---------- 时间范围 ---------- */
const nd = new Date(NOW)
const Y = nd.getFullYear()
const Mo = nd.getMonth()
const ms = (y, m) => new Date(y, m, 1).getTime()

export const RANGES = { m: '本月', pm: '上月', q: '本季度', d90: '近 90 天', y: '今年' }

export const Period = {
  /* a / b：统计区间 [a, b)；end：区间的自然结束（用于目标和时间进度）；prev：对比期，没有则为 null */
  of(key) {
    let p
    if (key === 'pm')
      p = {
        a: ms(Y, Mo - 1),
        b: ms(Y, Mo),
        end: ms(Y, Mo),
        prev: { a: ms(Y, Mo - 2), b: ms(Y, Mo - 1) },
        label: `上月（${Mo} 月）`,
        cmp: `环比 ${Mo - 1} 月`,
        short: `${Mo} 月`,
      }
    else if (key === 'q') {
      const qs = Mo - (Mo % 3)
      const a = ms(Y, qs)
      p = {
        a,
        b: NOW,
        end: ms(Y, qs + 3),
        prev: { a: ms(Y, qs - 3), b: ms(Y, qs - 3) + (NOW - a) },
        label: `本季度（${qs + 1} 月 1 日 – ${Mo + 1} 月 ${nd.getDate()} 日）`,
        cmp: '对比上季度同期',
        short: `Q${qs / 3 + 1}`,
      }
    } else if (key === 'd90')
      p = {
        a: NOW - 90 * DAY,
        b: NOW,
        end: NOW,
        prev: { a: NOW - 180 * DAY, b: NOW - 90 * DAY },
        label: '近 90 天',
        cmp: '对比前 90 天',
        short: '近 90 天',
      }
    else if (key === 'y')
      p = {
        a: ms(Y, 0),
        b: NOW,
        end: ms(Y + 1, 0),
        prev: null,
        label: `今年（1 月 1 日 – ${Mo + 1} 月 ${nd.getDate()} 日）`,
        cmp: 'CRM 自 2025 年 10 月启用，暂无完整同比',
        short: `${Y} 年`,
      }
    else {
      key = 'm'
      const a = ms(Y, Mo)
      p = {
        a,
        b: NOW,
        end: ms(Y, Mo + 1),
        prev: { a: ms(Y, Mo - 1), b: ms(Y, Mo - 1) + (NOW - a) },
        label: `本月（${Mo + 1} 月 1 日 – ${nd.getDate()} 日）`,
        cmp: '对比上月同期',
        short: `${Mo + 1} 月`,
      }
    }
    p.key = key
    p.progress = p.end > p.a ? Math.min(1, (NOW - p.a) / (p.end - p.a)) : 1
    p.closed = p.b < NOW
    return p
  },
  /* 最近 n 个自然月（含当月） */
  months(n) {
    const out = []
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(Y, Mo - i, 1)
      const a = d.getTime()
      if (a < C.START) continue
      out.push({
        a,
        b: Math.min(ms(d.getFullYear(), d.getMonth() + 1), NOW + 1),
        end: ms(d.getFullYear(), d.getMonth() + 1),
        y: d.getFullYear(),
        m: d.getMonth(),
        label:
          (d.getMonth() === 0 || out.length === 0 ? String(d.getFullYear()).slice(2) + '年' : '') +
          (d.getMonth() + 1) +
          '月',
        cur: i === 0,
      })
    }
    return out
  },
  /* 最近 n 周（周一起算） */
  weeks(n) {
    const d0 = new Date(Y, Mo, nd.getDate())
    const dow = (d0.getDay() + 6) % 7
    const w0 = d0.getTime() - dow * DAY
    const out = []
    for (let i = n - 1; i >= 0; i--) {
      const a = w0 - i * 7 * DAY
      out.push({ a, b: Math.min(a + 7 * DAY, NOW + 1), label: fmt.date(a), cur: i === 0 })
    }
    return out
  },
}

/* ---------- 索引 ---------- */
export const IDX = {
  _ref: null,
  _touch: null,
  /* 某条线索 / 商机 / 客户名下的跟进记录 */
  fuOf(id) {
    if (!this._ref) {
      this._ref = new Map()
      for (const f of C.fus) {
        if (!this._ref.has(f.ref)) this._ref.set(f.ref, [])
        this._ref.get(f.ref).push(f)
      }
    }
    return this._ref.get(id) || []
  },
  /* 客户最近一次被触达的时间（含其名下线索、商机的跟进） */
  lastTouch(custId) {
    if (!this._touch) {
      this._touch = new Map()
      for (const f of C.fus) if (f.cust) this._touch.set(f.cust, f.at)
    }
    return this._touch.get(custId) || null
  },
}

/* ---------- 与筛选无关的单条判定 ---------- */
const inP = (t, p) => t >= p.a && t < p.b

/* 商机在时间 t 所处的阶段 */
export const stageAt = (o, t) => {
  let s = o.hist[0].stage
  for (const h of o.hist) if (h.at <= t) s = h.stage
  return s
}

/* 某销售在区间 p 的目标：按自然月目标汇总，跨月按天数折算 */
export function targetOf(repId, p) {
  let t = 0
  for (
    let d = new Date(new Date(p.a).getFullYear(), new Date(p.a).getMonth(), 1);
    d.getTime() < p.end;
    d.setMonth(d.getMonth() + 1)
  ) {
    const a = d.getTime()
    const b = ms(d.getFullYear(), d.getMonth() + 1)
    const ov = Math.min(b, p.end) - Math.max(a, p.a)
    if (ov > 0) t += (C.targetOf(repId, d.getFullYear(), d.getMonth()) * ov) / (b - a)
  }
  return t
}

/* 商机健康度：超期 = 当前阶段停留 > 标准时长；停滞 = 停留 > 2 倍标准 或 14 天无跟进 */
export function health(o) {
  const cur = o.hist[o.hist.length - 1]
  const st = C.stage(o.stage)
  const dwell = (NOW - cur.at) / DAY
  const noFu = (NOW - (o.lastFuAt || o.createdAt)) / DAY
  const reasons = []
  const stallDw = dwell > st.std * RULES.stallX
  const stallFu = noFu > RULES.oppNoFollowD
  const over = dwell > st.std
  if (stallDw) reasons.push(`「${st.name}」已停留 ${Math.floor(dwell)} 天（标准 ${st.std} 天）`)
  else if (over) reasons.push(`「${st.name}」停留 ${Math.floor(dwell)} 天，超标准 ${Math.floor(dwell - st.std)} 天`)
  if (stallFu) reasons.push(`${Math.floor(noFu)} 天无跟进`)
  const planLate = !o.nextPlanAt || o.nextPlanAt < NOW - 3 * DAY
  if (planLate) reasons.push(o.nextPlanAt ? '跟进计划已逾期' : '未约定下次跟进')
  return {
    dwell,
    noFu,
    std: st.std,
    over,
    stall: stallDw || stallFu,
    level: stallDw || stallFu ? 'stall' : over ? 'over' : 'ok',
    reasons,
    planLate,
  }
}

/* 转介绍案例：一条客服转介绍线索从提交到结果的完整状态
 * st 状态：待分配 / 待首联 / 线索跟进中 / 商机推进中（以上为未成交）/ 已成交 / 已输单 / 未转化关闭 / 无效关闭 / 超期回收
 * risk 风险：1 正常 / 2 需关注 / 3 高风险；reasons 是展示文案，codes 是用于统计的原因编码 */
export function refCase(l) {
  const o = l.opp ? C.opp(l.opp) : null
  let st
  let open = false
  let end = null
  if (!l.owner) {
    st = '待分配'
    open = true
  } else if (o) {
    st = o.status === 'WON' ? '已成交' : o.status === 'LOST' ? '已输单' : '商机推进中'
    open = o.status === 'OPEN'
    end = o.closedAt
  } else if (l.status === 'NEW') {
    st = '待首联'
    open = true
  } else if (l.status === 'FOLLOWING') {
    st = '线索跟进中'
    open = true
  } else {
    st = l.status === 'INVALID' ? '无效关闭' : l.closeReason === '超期未跟进回收' ? '超期回收' : '未转化关闭'
    end = l.closedAt
  }
  const lastFu = o ? o.lastFuAt : l.lastFuAt
  const base = lastFu || l.assignedAt || l.createdAt
  const c = {
    l,
    o,
    id: l.id,
    st,
    open,
    end,
    owner: l.owner,
    referrer: l.referrer,
    age: (NOW - l.createdAt) / DAY,
    lastFu,
    noFu: (NOW - base) / DAY,
    amount: o ? o.amount : l.estAmt,
    nextPlanAt: o ? o.nextPlanAt : l.nextPlanAt,
    risk: 0,
    reasons: [],
    codes: [],
  }
  if (!open) return c
  const up = (lv, r, code) => {
    c.risk = Math.max(c.risk, lv)
    c.reasons.push(r)
    c.codes.push(code)
  }
  if (st === '待分配') {
    const h = (NOW - l.createdAt) / H
    if (h > RULES.csAssignH) up(3, `提交 ${fmt.dur(h)}仍未分配`, '超时未分配')
    else c.risk = 1
  } else if (st === '待首联') {
    const h = (NOW - l.assignedAt) / H
    if (h > RULES.csSlaH) up(3, `分配 ${fmt.dur(h)}仍未首联`, '超时未首联')
    else c.risk = 1
  } else {
    if (o) {
      const hl = health(o)
      c.health = hl
      if (hl.dwell > hl.std * RULES.stallX)
        up(3, `商机停滞：「${C.stage(o.stage).name}」已停留 ${Math.floor(hl.dwell)} 天`, '商机停滞')
      else if (hl.over) up(2, `阶段超期 ${Math.floor(hl.dwell - hl.std)} 天`, '阶段超期')
    }
    if (c.noFu > RULES.refFollowRiskD) up(3, `${Math.floor(c.noFu)} 天无跟进`, '超 14 天无跟进')
    else if (c.noFu > RULES.refFollowWarnD) up(2, `${Math.floor(c.noFu)} 天无跟进`, '超 7 天无跟进')
    if (c.age > 60) up(2, `账龄 ${Math.floor(c.age)} 天`, '账龄超 60 天')
    if (!c.nextPlanAt) up(2, '未约定下次跟进', '无下次跟进计划')
    else if (c.nextPlanAt < NOW - 3 * DAY) up(2, '跟进计划已逾期', '跟进计划逾期')
    if (!c.risk) c.risk = 1
  }
  return c
}

/* ---------- 按筛选条件取数 ----------
 * query 里的 teamId / repId / source 为空表示不限。页面不支持的筛选项前端不会传。 */
export function createScope(query = {}) {
  const rep = query.repId && C.rep(query.repId) ? query.repId : ''
  const team = query.teamId && C.team(query.teamId) ? query.teamId : ''
  const src = query.source && C.SOURCES[query.source] ? query.source : ''
  const reps = rep ? new Set([rep]) : team ? new Set(C.reps.filter((r) => r.team === team).map((r) => r.id)) : null
  const byRep = (x) => !reps || reps.has(x.owner)
  const bySrc = (x) => !src || x.source === src
  const sc = (x) => byRep(x) && bySrc(x)

  const Q = {
    repId: rep,
    teamId: team,
    source: src,
    /* 当前数据范围的名称，用于文案 */
    scopeName: rep ? C.rep(rep).name : team ? C.team(team).name : '全公司',
    sc,
    byRep,
    bySrc,
    leads: (p) => C.leads.filter((l) => sc(l) && inP(l.createdAt, p)),
    oppsNew: (p) => C.opps.filter((o) => sc(o) && inP(o.createdAt, p)),
    won: (p) => C.opps.filter((o) => o.status === 'WON' && sc(o) && inP(o.closedAt, p)),
    lost: (p) => C.opps.filter((o) => o.status === 'LOST' && sc(o) && inP(o.closedAt, p)),
    open: () => C.opps.filter((o) => o.status === 'OPEN' && sc(o)),
    openAt: (t) => C.opps.filter((o) => sc(o) && o.createdAt <= t && (!o.closedAt || o.closedAt > t)),
    fus: (p) => C.fus.filter((f) => byRep(f) && (!src || f.src === src) && inP(f.at, p)),
    reps: () => C.reps.filter((r) => !reps || reps.has(r.id)),
    leadsAll: () => C.leads.filter(sc),
    /* 超时未首联：已分配、尚未联系、且已超过该来源的首响时限（营销 2 小时 / 转介绍 24 小时） */
    lateLeads: () =>
      C.leads.filter(
        (l) =>
          sc(l) &&
          l.status === 'NEW' &&
          l.assignedAt &&
          l.source !== 'SELF' &&
          NOW - l.assignedAt > (l.source === 'MKT' ? RULES.mktSlaH : RULES.csSlaH) * H,
      ),
    stageAt,
    targetOf,
    /* 目标不按来源拆分：选了来源时返回 null */
    target(p) {
      if (src) return null
      return M.sum(Q.reps(), (r) => targetOf(r.id, p))
    },
    health,
    refCase,
    /* 转介绍案例集合：只受团队 / 销售筛选；待分配案例仅在未选团队和销售时出现 */
    refCases: () => C.leads.filter((l) => l.source === 'CS' && (l.owner ? byRep(l) : !reps)).map(refCase),
    /* 成交客户回访：A / B / C 级分别要求 7 / 14 / 30 天内至少触达一次（含商机跟进） */
    custs: () =>
      C.customers
        .filter((c) => c.firstDealAt && byRep(c))
        .map((c) => {
          const last = IDX.lastTouch(c.id)
          const limit = RULES.custTouch[c.tier]
          const gap = (NOW - (last || Math.max(c.firstDealAt, C.START))) / DAY
          return { c, last, gap, limit, overdue: gap > limit, over: gap - limit }
        }),
  }
  return Q
}
