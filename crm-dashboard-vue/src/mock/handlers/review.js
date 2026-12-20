/* 复盘报告：/review/** */
import { db, state, saveState } from '../db'
import { MockError } from '../index'
import { M, Period, createScope, NOW, DAY, RULES } from '../engine'
import { fmt } from '../text'
import { ts, r, periodDto, repName, sourceName, stageName } from '../dto'

const C = db
const R = RULES

/* 复盘只按自然月 / 季度做，不支持滚动区间和全年 */
const RANGES = ['m', 'pm', 'q']
const rangeOf = (range) => {
  if (range && !RANGES.includes(range)) throw new MockError(400, '复盘报告只支持本月、上月、本季度')
  return range || 'm'
}

/* 可避免的输单原因：不是客户不要，而是我们没接住 */
const AVOIDABLE_REASON = '跟进不及时'

const signed = (v) => `${v >= 0 ? '+' : '−'}${fmt.wan(Math.abs(v))}`
const plain = (s) => s.replace(/\*\*/g, '')

/* ---------- 行动项 ---------- */
const ACTION_STATUS = [
  ['TODO', '未开始'],
  ['DOING', '进行中'],
  ['DONE', '已完成'],
  ['CANCELLED', '已取消'],
]
const statusName = (k) => (ACTION_STATUS.find((x) => x[0] === k) || [])[1] || null
const dueIn = (n) => fmt.ymd(NOW + n * DAY)

/* 行动项按「统计区间 + 团队」分别保存。演示数据的时间是固定的，这里直接用区间编码做键；
 * 真实后端应换成实际的账期（如 2026-12、2026Q4），否则跨月后「本月」会读到上个月的行动项 */
const scopeKey = (range, teamId) => `${range}:${teamId || 'all'}`
const suggestId = (range, teamId, i) => `S-${range}-${teamId || 'all'}-${i + 1}`

const actionDto = (a) => ({
  id: a.id,
  content: a.content || null,
  assignee: a.assignee || null,
  dueDate: a.dueDate || null,
  status: a.status,
  statusName: statusName(a.status),
})

/* ---------- 复盘分析 ----------
 * 一次算出报告各节用到的数，summary 和行动项建议共用 */
function analyze(query) {
  const Q = createScope({ teamId: query.teamId })
  const P = Period.of(rangeOf(query.range))
  const pv = P.prev
  const SRC = Object.values(C.SOURCES)
  const reps = Q.reps()
  const won = Q.won(P)
  const lost = Q.lost(P)
  const d = M.deal(won, lost)
  const pw = Q.won(pv)
  const plo = Q.lost(pv)
  const pd = M.deal(pw, plo)
  const target = Q.target(P)
  const ach = d.amt / target
  const prog = P.closed ? 1 : P.progress
  const leads = Q.leads(P)
  const pl = Q.leads(pv)
  const on = Q.oppsNew(P)
  const pon = Q.oppsNew(pv)
  const fus = Q.fus(P)
  const pf = Q.fus(pv)
  const fn = M.funnel(leads)
  const pfn = M.funnel(pl)
  const open = Q.open()
  const stall = open.filter((o) => Q.health(o).stall)
  const stallAmt = M.amt(stall)
  const openAmt = M.amt(open)
  const refs = Q.refCases()
  const refOpen = refs.filter((c) => c.open)
  const refHi = refOpen.filter((c) => c.risk >= 3)
  const coh = refs.filter((c) => c.l.createdAt >= P.a && c.l.createdAt < P.b)
  const pcoh = refs.filter((c) => c.l.createdAt >= pv.a && c.l.createdAt < pv.b)
  const rC = M.resp(
    coh.map((c) => c.l),
    R.csSlaH,
  )
  const prC = M.resp(
    pcoh.map((c) => c.l),
    R.csSlaH,
  )
  const rM = M.resp(
    leads.filter((l) => l.source === 'MKT'),
    R.mktSlaH,
  )
  const prM = M.resp(
    pl.filter((l) => l.source === 'MKT'),
    R.mktSlaH,
  )
  const ended = refs.filter((c) => !c.open && c.st !== '已成交' && c.end >= P.a && c.end < P.b)
  const recycled = ended.filter((c) => c.st === '超期回收')
  const avoid = ended.filter((c) => c.st === '超期回收' || (c.o && c.o.lostReason === AVOIDABLE_REASON))
  const avoidAmt = M.sum(avoid, (c) => c.amount)
  const visit = (xs) => M.rate(xs.filter((f) => f.type === '拜访' || f.type === '会议').length, xs.length)
  const cyc = M.cycle(won)
  const pcyc = M.cycle(pw)
  const custLateA = Q.custs().filter((x) => x.overdue && x.c.tier === 'A')
  const waitAsg = refOpen.filter((c) => c.st === '待分配')

  /* 成交额变化归因：成交额 = 结案数 × 赢单率 × 客单价，依次替换 */
  const N0 = pd.n + pd.lost
  const N1 = d.n + d.lost
  const W0 = pd.win || 0
  const W1 = d.win || 0
  const A0 = pd.avg || 0
  const A1 = d.avg || 0
  const factors = [
    {
      key: 'closedCount',
      name: '结案商机数',
      value: N1,
      valuePrev: N0,
      effect: (N1 - N0) * W0 * A0,
      change: `${N0} → ${N1} 个`,
    },
    {
      key: 'winRate',
      name: '赢单率',
      value: W1,
      valuePrev: W0,
      effect: N1 * (W1 - W0) * A0,
      change: `${fmt.pct(W0, 0)} → ${fmt.pct(W1, 0)}`,
    },
    {
      key: 'avgAmount',
      name: '客单价',
      value: A1,
      valuePrev: A0,
      effect: N1 * W1 * (A1 - A0),
      change: `${fmt.wan(A0)} → ${fmt.wan(A1)} 万元`,
    },
  ]
  const main = factors.slice().sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))[0]
  const srcRows = SRC.map((s) => {
    const a = M.amt(won.filter((o) => o.source === s.id))
    const b = M.amt(pw.filter((o) => o.source === s.id))
    return { s, a, b, d: a - b }
  })

  const repRows = reps
    .map((rep) => {
      const amt = M.amt(won.filter((o) => o.owner === rep.id))
      const t = Q.targetOf(rep.id, P)
      return { r: rep, amt, t, ach: t ? amt / t : null, isNew: rep.joinAt && NOW - rep.joinAt < 183 * DAY }
    })
    .sort((a, b) => (b.ach || 0) - (a.ach || 0))
  const teamRows = C.teams
    .filter((t) => !Q.teamId || t.id === Q.teamId)
    .map((t) => {
      const rs = repRows.filter((x) => x.r.team === t.id)
      const a = M.sum(rs, (x) => x.amt)
      const tg = M.sum(rs, (x) => x.t)
      return { t, a, tg, ach: M.rate(a, tg) }
    })
  /* 明显领先：达成率高出时间进度 10 个百分点以上；明显落后：低 20 个百分点以上（入职不满半年的新人不计） */
  const stars = repRows.filter((x) => x.ach >= prog + 0.1).slice(0, 4)
  const behind = repRows
    .filter((x) => !x.isNew && x.ach < prog - 0.2)
    .reverse()
    .slice(0, 5)
  const lostWhy = Array.from(M.group(lost, (o) => o.lostReason)).sort((a, b) => M.amt(b[1]) - M.amt(a[1]))
  const refHiByRep = Array.from(
    M.group(
      refHi.filter((c) => c.owner),
      (c) => c.owner,
    ),
  ).sort((a, b) => b[1].length - a[1].length)
  const topRefRep = refHiByRep[0]

  /* 亮点与问题 */
  const good = []
  const bad = []
  const names = (xs) => xs.map((x) => `${x.r.name}（${fmt.pct(x.ach, 0)}）`).join('、')
  ;(ach >= prog ? good : bad).push(
    P.closed
      ? `目标达成 **${fmt.pct(ach, 0)}**，${ach >= 1 ? '超额' : '缺口'} ${fmt.wan(Math.abs(d.amt - target))} 万元。`
      : `目标达成 **${fmt.pct(ach, 0)}**，${ach >= prog ? '领先' : '落后'}时间进度 ${Math.abs((ach - prog) * 100).toFixed(0)} 个百分点。`,
  )
  const bestSrc = srcRows.slice().sort((a, b) => b.d - a.d)[0]
  const worstSrc = srcRows.slice().sort((a, b) => a.d - b.d)[0]
  if (bestSrc.d > 0)
    good.push(
      `**${bestSrc.s.name}**成交额增加 ${fmt.wan(bestSrc.d)} 万元（${fmt.wan(bestSrc.b)} → ${fmt.wan(bestSrc.a)}），是本期最大的增量来源。`,
    )
  if (worstSrc.d < 0)
    bad.push(
      `**${worstSrc.s.name}**成交额减少 ${fmt.wan(-worstSrc.d)} 万元（${fmt.wan(worstSrc.b)} → ${fmt.wan(worstSrc.a)}）。`,
    )
  if (W1 - W0 >= 0.02) good.push(`赢单率提升 ${((W1 - W0) * 100).toFixed(1)} 个百分点，到 ${fmt.pct(W1, 0)}。`)
  else if (W0 - W1 >= 0.02)
    bad.push(
      `赢单率下降 ${((W0 - W1) * 100).toFixed(1)} 个百分点，到 ${fmt.pct(W1, 0)}；主要输单原因是「${lostWhy[0] ? lostWhy[0][0] : '—'}」。`,
    )
  if (stars.length) good.push(`${names(stars)} 明显领先进度。`)
  if (on.length > pon.length * 1.08)
    good.push(`新增商机 ${on.length} 个，增加 ${fmt.pct(on.length / pon.length - 1, 0)}，管道在变厚。`)
  else if (on.length < pon.length * 0.92)
    bad.push(`新增商机 ${on.length} 个，减少 ${fmt.pct(1 - on.length / pon.length, 0)}，下一期的成交会受影响。`)
  if (leads.length < pl.length * 0.9)
    bad.push(`新增线索 ${leads.length} 条，减少 ${fmt.pct(1 - leads.length / pl.length, 0)}。`)
  if (cyc && pcyc && cyc < pcyc - 3) good.push(`成交周期缩短 ${(pcyc - cyc).toFixed(0)} 天，到 ${cyc.toFixed(0)} 天。`)
  if (rC.rate != null && rC.rate < 0.8)
    bad.push(
      `转介绍 24 小时首联达标率只有 **${fmt.pct(rC.rate, 0)}**${prC.rate != null ? `（上期 ${fmt.pct(prC.rate, 0)}）` : ''}，直接拉低这一最高转化来源的成交率。`,
    )
  else if (rC.rate != null) good.push(`转介绍 24 小时首联达标率 ${fmt.pct(rC.rate, 0)}。`)
  if (rM.rate != null && rM.rate < 0.7)
    bad.push(`营销线索 2 小时首响达标率 ${fmt.pct(rM.rate, 0)}，中位首响 ${fmt.dur(rM.median)}。`)
  if (refHi.length)
    bad.push(
      `转介绍未成交 ${refOpen.length} 条，其中高风险 **${refHi.length}** 条${topRefRep ? `，${C.rep(topRefRep[0]).name} 名下最多（${topRefRep[1].length} 条）` : ''}。`,
    )
  if (stallAmt / openAmt > 0.15)
    bad.push(
      `停滞商机 ${stall.length} 个、${fmt.wan(stallAmt)} 万元，占在手 ${fmt.pct(stallAmt / openAmt, 0)}，管道有水分。`,
    )
  if (avoid.length)
    bad.push(`可避免流失的转介绍 ${avoid.length} 条、预估 ${fmt.wan(avoidAmt)} 万元（超期回收或因跟进不及时输单）。`)
  if (behind.length) bad.push(`${names(behind)} 明显落后进度。`)

  /* 最需要解决的问题：转介绍相关的优先，其次是达成之外的第一个问题 */
  const topBad = bad.find((x) => x.includes('转介绍')) || bad[ach >= prog ? 0 : 1]

  /* 系统建议的行动项：按上面的问题逐条给出 */
  const leadOf = (rid) => C.team(C.rep(rid).team).lead
  const suggest = []
  const add = (content, assignee, days) => suggest.push({ content, assignee, dueDate: dueIn(days), status: 'TODO' })
  if (refHi.length)
    add(
      `处理 ${refHi.length} 条高风险转介绍${topRefRep ? `，${C.rep(topRefRep[0]).name} 名下 ${topRefRep[1].length} 条优先` : ''}：3 天内完成首联 / 跟进，否则改派`,
      topRefRep ? leadOf(topRefRep[0]) : '各部门负责人',
      3,
    )
  if (stall.length)
    add(
      `逐单过停滞商机（${stall.length} 个、${fmt.wan(stallAmt)} 万元）：每单明确推进动作或关闭，清掉管道水分`,
      '各部门负责人',
      7,
    )
  if (rM.rate != null && rM.rate < 0.8)
    add(`营销线索 2 小时首响达标率从 ${fmt.pct(rM.rate, 0)} 提到 80%：超时自动提醒销售并抄送主管`, '销售运营', 14)
  if (waitAsg.length || (rC.rate != null && rC.rate < 0.8))
    add('周五下午和周末提交的转介绍安排值班分配，消除周一积压；首联达标率纳入周会通报', '销售运营 + 客服主管', 7)
  if (behind.length)
    add(
      `与 ${behind
        .slice(0, 3)
        .map((x) => x.r.name)
        .join('、')} 一对一复盘，制定两周改进计划（活动量 + 重点商机）`,
      Array.from(new Set(behind.slice(0, 3).map((x) => leadOf(x.r.id)))).join('、'),
      5,
    )
  if (custLateA.length)
    add(`A 级客户逾期未回访 ${custLateA.length} 家，本周内全部完成回访并登记下次计划`, '客户负责人', 5)

  return {
    Q,
    P,
    SRC,
    reps,
    won,
    lost,
    d,
    pd,
    target,
    ach,
    prog,
    leads,
    pl,
    on,
    pon,
    fus,
    pf,
    fn,
    pfn,
    open,
    refOpen,
    refHi,
    refHiByRep,
    coh,
    rC,
    prC,
    rM,
    prM,
    ended,
    recycled,
    avoid,
    avoidAmt,
    visit,
    cyc,
    pcyc,
    waitAsg,
    factors,
    main,
    srcRows,
    repRows,
    teamRows,
    lostWhy,
    good,
    bad,
    topBad,
    suggest: suggest.map((a, i) => ({ id: suggestId(P.key, Q.teamId, i), ...a })),
  }
}

/* 某个范围的行动项：保存过的以保存的为准，否则是系统建议 */
function actionsOf(A) {
  const saved = state.actions[scopeKey(A.P.key, A.Q.teamId)]
  return {
    suggested: !saved,
    list: (saved || A.suggest).map(actionDto),
    statuses: ACTION_STATUS.map((x) => ({ key: x[0], name: x[1] })),
  }
}

/* 取出某个范围可写的行动项列表。第一次写入时把当时的系统建议整体保存下来（编号不变），之后不再随数据变化 */
function savedList(query) {
  const A = analyze(query)
  const key = scopeKey(A.P.key, A.Q.teamId)
  if (!state.actions[key]) state.actions[key] = A.suggest.map((a) => ({ ...a }))
  return state.actions[key]
}

/* 按编号找到行动项及其所在列表 */
function locate(id) {
  for (const key of Object.keys(state.actions)) {
    const list = state.actions[key]
    const i = list.findIndex((a) => a.id === id)
    if (i >= 0) return { list, i }
  }
  // 尚未保存过的系统建议：编号里带着它所属的范围
  const m = /^S-(m|pm|q)-([^-]+)-\d+$/.exec(id)
  if (m) {
    const list = savedList({ range: m[1], teamId: m[2] === 'all' ? '' : m[2] })
    const i = list.findIndex((a) => a.id === id)
    if (i >= 0) return { list, i }
  }
  throw new MockError(404, '行动项不存在')
}

const nextId = () => {
  let max = 0
  Object.values(state.actions).forEach((list) =>
    list.forEach((a) => {
      const m = /^A(\d+)$/.exec(a.id)
      if (m) max = Math.max(max, +m[1])
    }),
  )
  return 'A' + (max + 1)
}

/* 取出请求体里允许修改的字段并校验；未出现的字段不改 */
function actionPatch(body) {
  const p = {}
  if ('content' in body) p.content = String(body.content == null ? '' : body.content)
  if ('assignee' in body) p.assignee = String(body.assignee == null ? '' : body.assignee)
  if ('dueDate' in body) {
    const v = body.dueDate == null ? '' : String(body.dueDate)
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new MockError(400, '截止日期格式应为 YYYY-MM-DD')
    p.dueDate = v
  }
  if ('status' in body) {
    if (!statusName(body.status)) throw new MockError(400, '行动项状态不正确')
    p.status = body.status
  }
  return p
}

function summary(query) {
  const A = analyze(query)
  const { Q, P, d, pd, target, ach, prog, leads, pl, on, pon, fus, pf, rC, prC, rM, prM } = A
  const s4 = C.STAGES[C.STAGES.length - 1]
  const pace = (x) => (x.ach >= prog ? 'AHEAD' : x.ach >= prog - 0.2 ? 'NEAR' : 'BEHIND')
  const mainNote = {
    closedCount: '本期的变化主要是「量」带来的，要回头看新增商机和阶段推进。',
    winRate: '本期的变化主要是「打单能力」带来的，要回头看输单原因和重点商机的过程。',
    avgAmount: '本期的变化主要是「单子大小」带来的，要看是否有个别大单，可持续性需要判断。',
  }
  return {
    period: periodDto(P),
    scopeName: Q.scopeName,
    generatedAt: ts(NOW),
    conclusion: {
      compareText: P.cmp.replace('对比', '较').replace('环比 ', '较 '),
      cause: `变化主要来自**${A.main.name}**（${A.main.change}，影响 ${signed(A.main.effect)} 万元）。`,
      topIssue: A.topBad ? plain(A.topBad) : null,
    },
    goal: {
      wonAmount: r(d.amt, 2),
      wonAmountPrev: r(pd.amt, 2),
      wonCount: d.n,
      target: r(target, 2),
      achieveRate: r(ach),
      gapAmount: r(target - d.amt, 2),
      finalStageName: s4.name,
      finalStageAmount: r(M.amt(A.open.filter((o) => o.stage === s4.id)), 2),
      teams: A.teamRows.map((x) => ({
        teamId: x.t.id,
        teamName: x.t.name,
        leader: x.t.lead,
        wonAmount: r(x.a, 2),
        target: r(x.tg, 2),
        achieveRate: r(x.ach),
      })),
      reps: A.repRows.map((x) => ({
        repId: x.r.id,
        repName: x.r.name,
        teamId: x.r.team,
        wonAmount: r(x.amt, 2),
        target: r(x.t, 2),
        achieveRate: r(x.ach),
        pace: pace(x),
      })),
    },
    attribution: {
      wonAmount: r(d.amt, 2),
      wonAmountPrev: r(pd.amt, 2),
      changeAmount: r(d.amt - pd.amt, 2),
      mainFactor: A.main.key,
      factors: A.factors.map((f) => ({
        key: f.key,
        name: f.name,
        value: r(f.value),
        valuePrev: r(f.valuePrev),
        effectAmount: r(f.effect, 4),
      })),
      diagnosis: mainNote[A.main.key],
      sources: A.srcRows.map((x) => ({
        source: x.s.id,
        sourceName: x.s.name,
        wonAmount: r(x.a, 2),
        wonAmountPrev: r(x.b, 2),
        changeAmount: r(x.d, 2),
      })),
    },
    process: {
      leads: leads.length,
      leadsPrev: pl.length,
      leadsBySource: A.SRC.map((s) => ({
        source: s.id,
        sourceName: s.name,
        count: leads.filter((l) => l.source === s.id).length,
      })),
      validRate: r(A.fn.validRate),
      validRatePrev: r(A.pfn.validRate),
      newOpps: on.length,
      newOppsPrev: pon.length,
      newOppAmount: r(M.amt(on), 2),
      oppLeadRate: r(M.rate(on.length, leads.length)),
      oppLeadRatePrev: r(M.rate(pon.length, pl.length)),
      winRate: r(d.win),
      winRatePrev: r(pd.win),
      wonCount: d.n,
      lostCount: d.lost,
      avgAmount: r(d.avg, 4),
      avgAmountPrev: r(pd.avg, 4),
      cycleDays: r(A.cyc, 4),
      cycleDaysPrev: r(A.pcyc, 4),
      followups: fus.length,
      followupsPrev: pf.length,
      followupsPerRep: r(fus.length / (A.reps.length || 1), 4),
      visitRate: r(A.visit(fus)),
      visitRatePrev: r(A.visit(pf)),
      mktRespRate: r(rM.rate),
      mktRespRatePrev: r(prM.rate),
      mktMedianRespHours: r(rM.median, 4),
      firstContactRate: r(rC.rate),
      firstContactRatePrev: r(prC.rate),
      medianRespHours: r(rC.median, 4),
    },
    highlights: A.good.map((text) => ({ level: 'good', text, link: null })),
    problems: A.bad.map((text) => ({ level: 'bad', text, link: null })),
    referral: {
      leads: A.coh.length,
      firstContactRate: r(rC.rate),
      wonAmount: r(M.amt(A.won.filter((o) => o.source === 'CS')), 2),
      open: A.refOpen.length,
      highRisk: A.refHi.length,
      byRep: A.refHiByRep.slice(0, 5).map((x) => ({
        repId: x[0],
        repName: repName(x[0]),
        teamName: C.team(C.rep(x[0]).team).name,
        highRisk: x[1].length,
        open: A.refOpen.filter((c) => c.owner === x[0]).length,
        highRiskAmount: r(
          M.sum(x[1], (c) => c.amount),
          2,
        ),
      })),
      insights: [
        {
          level: 'acc',
          text: `本期结束且未成交的转介绍 ${A.ended.length} 条，其中**可避免流失 ${A.avoid.length} 条**（超期回收 ${A.recycled.length} 条、因跟进不及时输单 ${A.avoid.length - A.recycled.length} 条），预估 ${fmt.wan(A.avoidAmt)} 万元。`,
          link: null,
        },
        {
          level: 'acc',
          text: `当前待分配 ${A.waitAsg.length} 条、待首联 ${A.refOpen.filter((c) => c.st === '待首联').length} 条；周五下午和周末提交的转介绍容易积压到周一。`,
          link: null,
        },
        { level: '', text: '复盘会上逐条过高风险清单：', link: { to: '/referral', label: '转介绍专项 →' } },
      ],
    },
    lost: {
      count: A.lost.length,
      amount: r(M.amt(A.lost), 2),
      reasons: A.lostWhy.map((x) => ({
        reason: x[0],
        count: x[1].length,
        amount: r(M.amt(x[1]), 2),
        avoidable: x[0] === AVOIDABLE_REASON,
      })),
      top: A.lost
        .slice()
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5)
        .map((o) => ({
          id: o.id,
          company: o.company,
          ownerId: o.owner,
          ownerName: repName(o.owner),
          source: o.source,
          sourceName: sourceName(o.source),
          lostStageId: o.lostStage,
          lostStageName: stageName(o.lostStage),
          lostReason: o.lostReason,
          amount: o.amount,
        })),
    },
    actions: actionsOf(A),
  }
}

export default {
  'GET /review/summary': ({ query }) => summary(query),

  'GET /review/actions': ({ query }) => actionsOf(analyze(query)),

  'POST /review/actions': ({ body }) => {
    const list = savedList(body)
    const a = { id: nextId(), content: '', assignee: '', dueDate: dueIn(7), status: 'TODO', ...actionPatch(body) }
    list.push(a)
    saveState()
    return actionDto(a)
  },

  /* 恢复系统建议：丢弃该范围已保存的行动项 */
  'POST /review/actions/reset': ({ body }) => {
    const A = analyze(body)
    delete state.actions[scopeKey(A.P.key, A.Q.teamId)]
    saveState()
    return actionsOf(A)
  },

  'PUT /review/actions/:id': ({ params, body }) => {
    const patch = actionPatch(body)
    const { list, i } = locate(params.id)
    Object.assign(list[i], patch)
    saveState()
    return actionDto(list[i])
  },

  'DELETE /review/actions/:id': ({ params }) => {
    const { list, i } = locate(params.id)
    list.splice(i, 1)
    saveState()
    return { id: params.id }
  },
}
