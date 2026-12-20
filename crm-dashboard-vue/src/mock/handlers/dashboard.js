/* 管理驾驶舱：/dashboard/** */
import { db } from '../db'
import { M, Period, createScope, RULES } from '../engine'
import { fmt } from '../text'
import { r, periodDto, repName } from '../dto'

const C = db
const SRC = Object.values(C.SOURCES)

/* 「合同审批」阶段未停滞的商机按 85% 计入本期可落地承诺 */
const COMMIT_STAGE = 'S4'
const COMMIT_RATE = 0.85
/* 达成率低于时间进度 25 个百分点以上，视为明显落后 */
const BEHIND_GAP = 0.25

/* 漏斗各步：编码、名称、相对上一步的转化率名称、M.funnel 结果里的字段 */
const FUNNEL_STEPS = [
  ['LEADS', '新增线索', null, 'n'],
  ['CONTACTED', '已联系', '联系率', 'contacted'],
  ['VALID', '有效线索', '有效率', 'valid'],
  ['CONVERTED', '转为商机', '转商机', 'conv'],
  ['WON', '赢单', '赢单', 'won'],
]

/* 金额出参保留 4 位小数：目标、加权金额等是折算出来的，位数留少了页面取整时会二次舍入 */
const wan = (v) => r(v, 4)
/* 结论文案里的金额先按出参精度取整，保证文案和页面上的数字一致 */
const wanText = (v) => fmt.wan(wan(v))

function summary(query) {
  const Q = createScope(query)
  const P = Period.of(query.range)

  const won = Q.won(P)
  const lost = Q.lost(P)
  const d = M.deal(won, lost)
  const pd = P.prev ? M.deal(Q.won(P.prev), Q.lost(P.prev)) : {}
  const target = Q.target(P)
  const ach = target ? d.amt / target : null
  const leads = Q.leads(P)
  const pleads = P.prev ? Q.leads(P.prev) : null
  const fn = M.funnel(leads)
  const on = Q.oppsNew(P)
  const pon = P.prev ? Q.oppsNew(P.prev) : null
  const cyc = M.cycle(won)
  const pcyc = P.prev ? M.cycle(Q.won(P.prev)) : null

  /* 以下为当前快照，不随统计区间变化 */
  const open = Q.open()
  const openAmt = M.amt(open)
  const weighted = M.sum(open, (o) => o.amount * C.stage(o.stage).prob)
  const hs = open.map((o) => ({ o, h: Q.health(o) }))
  const stall = hs.filter((x) => x.h.stall)
  const over = hs.filter((x) => x.h.over && !x.h.stall)
  const stallAmt = M.sum(stall, (x) => x.o.amount)
  const approval = open.filter((o) => o.stage === COMMIT_STAGE)
  const refs = Q.refCases().filter((c) => c.open)
  const refHi = refs.filter((c) => c.risk >= 3)
  const late = Q.lateLeads()
  const custLate = Q.custs().filter((x) => x.overdue)

  const commit =
    M.sum(
      hs.filter((x) => x.o.stage === COMMIT_STAGE && !x.h.stall),
      (x) => x.o.amount,
    ) * COMMIT_RATE
  /* 已结束的区间和滚动区间（近 90 天）没有「期末」，不做预测 */
  const forecast = P.closed || P.key === 'd90' ? null : d.amt + commit

  const srcRows = SRC.filter((s) => !Q.source || s.id === Q.source).map((s) => {
    const L = leads.filter((l) => l.source === s.id)
    const w = won.filter((o) => o.source === s.id)
    const dd = M.deal(
      w,
      lost.filter((o) => o.source === s.id),
    )
    return { s, L: L.length, f: M.funnel(L), dd, share: M.rate(dd.amt, d.amt), cyc: M.cycle(w) }
  })

  const repRows = Q.reps()
    .map((rep) => {
      const w = won.filter((o) => o.owner === rep.id)
      const t = Q.targetOf(rep.id, P)
      return { rep, amt: M.amt(w), n: w.length, t, ach: t ? M.amt(w) / t : null }
    })
    .sort((a, b) => b.amt - a.amt)
  const teamRows = C.teams
    .filter((t) => !Q.teamId || t.id === Q.teamId)
    .map((t) => {
      const rs = repRows.filter((x) => x.rep.team === t.id)
      const amt = M.sum(rs, (x) => x.amt)
      const tg = M.sum(rs, (x) => x.t)
      return { t, amt, tg, ach: tg ? amt / tg : null }
    })

  /* ---- 系统结论 ---- */
  const insights = []
  const ins = (level, text, to, label) => insights.push({ level, text, link: to ? { to, label } : null })
  if (target) {
    const gap = (ach - P.progress) * 100
    if (P.closed)
      ins(
        ach >= 1 ? 'good' : 'bad',
        `${P.short}目标达成 **${fmt.pct(ach, 0)}**，${ach >= 1 ? '超额' : '缺口'} ${wanText(Math.abs(d.amt - target))} 万元。`,
      )
    else
      ins(
        gap >= 0 ? 'good' : 'bad',
        `${Q.scopeName}目标达成 **${fmt.pct(ach, 0)}**，时间进度 ${fmt.pct(P.progress, 0)}，${gap >= 0 ? '领先' : '落后'} **${Math.abs(gap).toFixed(0)}** 个百分点；距目标还差 ${wanText(Math.max(0, target - d.amt))} 万元，在手加权 ${wanText(weighted)} 万元${weighted < target - d.amt ? '，**管道不足以覆盖缺口**，需同时抓新增商机' : '，管道可以覆盖'}。`,
      )
  }
  if (!Q.source && srcRows.length === 3) {
    const cs = srcRows.find((x) => x.s.id === 'CS')
    const mk = srcRows.find((x) => x.s.id === 'MKT')
    const best = srcRows.slice().sort((a, b) => (b.dd.win || 0) - (a.dd.win || 0))[0]
    ins(
      'acc',
      `**${cs.s.name}**以 ${fmt.pct(M.rate(cs.L, leads.length), 0)} 的线索量贡献了 **${fmt.pct(cs.share, 0)}** 的成交额，赢单率 ${fmt.pct(cs.dd.win, 0)}（${best.s.id === 'CS' ? '三类来源最高' : '最高为' + best.s.name + ' ' + fmt.pct(best.dd.win, 0)}）——这是单位产出最高的来源，每流失一条都比其他来源更贵。`,
    )
    ins(
      'warn',
      `**${mk.s.name}**线索量占 ${fmt.pct(M.rate(mk.L, leads.length), 0)}，但有效率仅 ${fmt.pct(mk.f.validRate, 0)}、成交额占 ${fmt.pct(mk.share, 0)}；应按渠道看有效率与投入产出，而不是只看线索数。`,
      '/source',
      '看渠道明细',
    )
  }
  if (refHi.length) {
    const g = Array.from(
      M.group(
        refHi.filter((c) => c.owner),
        (c) => c.owner,
      ),
    )
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 3)
    ins(
      'bad',
      `转介绍未成交 ${refs.length} 条中有 **${refHi.length}** 条高风险${g.length ? '，集中在 ' + g.map((x) => `${repName(x[0])}（${x[1].length} 条）`).join('、') : ''}。`,
      '/referral',
      '去处理',
    )
  }
  if (stall.length) {
    const top = stall.slice().sort((a, b) => b.o.amount - a.o.amount)[0]
    ins(
      'warn',
      `停滞商机 ${stall.length} 个、${wanText(stallAmt)} 万元，最大一笔是 ${top.o.company}（${wanText(top.o.amount)} 万元，${repName(top.o.owner)}，${top.h.reasons[0]}）。`,
      '/pipeline',
      '看清单',
    )
  }
  const behind = repRows.filter((x) => x.t && !P.closed && x.ach < P.progress - BEHIND_GAP)
  if (behind.length)
    ins(
      'bad',
      `明显落后时间进度的销售：${behind
        .slice(-5)
        .map((x) => `${x.rep.name}（${fmt.pct(x.ach, 0)}）`)
        .join('、')}。`,
      '/team',
      '看个人诊断',
    )
  const mkR = M.resp(
    leads.filter((l) => l.source === 'MKT'),
    RULES.mktSlaH,
  )
  if (mkR.due > 10 && mkR.rate < 0.75)
    ins(
      'warn',
      `线上营销线索 ${RULES.mktSlaH} 小时首响达标率 **${fmt.pct(mkR.rate, 0)}**，中位首响 ${fmt.dur(mkR.median)}；花钱买来的线索有近 ${Math.round((1 - mkR.rate) * 10)} 成没有及时接住。`,
    )

  const mons = Period.months(12)
  const weeks = Period.weeks(10)
  const weekFus = weeks.map((x) => Q.fus(x))
  const refCount = (...sts) => refs.filter((c) => sts.includes(c.st)).length

  return {
    period: periodDto(P),
    scopeName: Q.scopeName,
    kpi: {
      wonAmount: wan(d.amt),
      wonAmountPrev: wan(pd.amt),
      target: target ? wan(target) : null,
      achieveRate: r(ach),
      wonCount: d.n,
      wonCountPrev: r(pd.n, 0),
      lostCount: d.lost,
      closedCount: d.n + d.lost,
      winRate: r(d.win),
      winRatePrev: r(pd.win),
      avgAmount: wan(d.avg),
      avgAmountPrev: wan(pd.avg),
      leads: leads.length,
      leadsPrev: pleads ? pleads.length : null,
      validRate: r(fn.validRate),
      newOpps: on.length,
      newOppsPrev: pon ? pon.length : null,
      newOppAmount: wan(M.amt(on)),
      cycleDays: r(cyc, 4),
      cycleDaysPrev: r(pcyc, 4),
    },
    pipeline: {
      openCount: open.length,
      openAmount: wan(openAmt),
      weightedAmount: wan(weighted),
      stalledCount: stall.length,
      stalledAmount: wan(stallAmt),
      stalledAmountRate: r(M.rate(stallAmt, openAmt)),
      overdueCount: over.length,
      unhealthyRate: r(M.rate(over.length + stall.length, open.length)),
      approvalCount: approval.length,
      approvalAmount: wan(M.amt(approval)),
      stages: C.STAGES.map((s) => {
        const xs = open.filter((o) => o.stage === s.id)
        return { stageId: s.id, stageName: s.name, count: xs.length, amount: r(M.amt(xs), 1) }
      }),
    },
    referral: {
      total: refs.length,
      amount: wan(M.sum(refs, (c) => c.amount)),
      highRisk: refHi.length,
      waiting: refCount('待分配', '待首联'),
      leadFollowing: refCount('线索跟进中'),
      oppOpen: refCount('商机推进中'),
      top: refHi
        .slice()
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5)
        .map((c) => ({
          id: c.id,
          company: c.l.company,
          ownerId: c.owner || null,
          ownerName: repName(c.owner),
          amount: c.amount,
          reasons: c.reasons,
        })),
    },
    lateLeads: {
      total: late.length,
      mkt: late.filter((l) => l.source === 'MKT').length,
      cs: late.filter((l) => l.source === 'CS').length,
    },
    overdueCustomers: {
      total: custLate.length,
      tierA: custLate.filter((x) => x.c.tier === 'A').length,
      tierB: custLate.filter((x) => x.c.tier === 'B').length,
      tierC: custLate.filter((x) => x.c.tier === 'C').length,
    },
    monthly: {
      months: mons.map((m) => ({ label: m.label, current: m.cur })),
      series: srcRows.map(({ s }) => ({
        source: s.id,
        sourceName: s.name,
        data: mons.map((m) => r(M.amt(Q.won(m).filter((o) => o.source === s.id)), 1)),
      })),
      targets: Q.source ? null : mons.map((m) => Math.round(Q.target({ a: m.a, end: m.end }))),
    },
    goal: {
      teams: target
        ? teamRows.map((x) => ({
            teamId: x.t.id,
            teamName: x.t.name,
            leader: x.t.lead,
            wonAmount: wan(x.amt),
            target: wan(x.tg),
            achieveRate: r(x.ach),
          }))
        : [],
      gapAmount: target ? wan(Math.max(0, target - d.amt)) : null,
      commitAmount: wan(commit),
      forecastAmount: wan(forecast),
      forecastRate: target && forecast != null ? r(forecast / target) : null,
    },
    funnel: {
      steps: FUNNEL_STEPS.map(([key, name, rateName, field], i) => ({
        key,
        name,
        value: fn[field],
        rateName,
        rate: i ? r(M.rate(fn[field], fn[FUNNEL_STEPS[i - 1][3]])) : null,
      })),
      wonAmount: wan(fn.wonAmt),
      pending: fn.pending,
    },
    bySource: {
      rows: srcRows.map((x) => ({
        source: x.s.id,
        sourceName: x.s.name,
        leads: x.L,
        validRate: r(x.f.validRate),
        convRate: r(x.f.convRate),
        winRate: r(x.dd.win),
        wonAmount: wan(x.dd.amt),
        wonShare: r(x.share),
        avgAmount: wan(x.dd.avg),
        cycleDays: r(x.cyc, 4),
      })),
      total: Q.source
        ? null
        : {
            leads: leads.length,
            validRate: r(fn.validRate),
            convRate: r(fn.convRate),
            winRate: r(d.win),
            wonAmount: wan(d.amt),
            avgAmount: wan(d.avg),
            cycleDays: r(cyc, 4),
          },
    },
    ranking: repRows.slice(0, 8).map((x, i) => ({
      rank: i + 1,
      repId: x.rep.id,
      repName: x.rep.name,
      teamId: x.rep.team,
      teamName: C.team(x.rep.team).name,
      wonAmount: wan(x.amt),
      wonCount: x.n,
      achieveRate: Q.source ? null : r(x.ach),
    })),
    insights,
    activity: {
      weeks: weeks.map((x) => ({ label: x.label, current: x.cur })),
      series: C.FU_TYPES.map((t) => ({ type: t, data: weekFus.map((fs) => fs.filter((f) => f.type === t).length) })),
    },
  }
}

export default {
  'GET /dashboard/summary': ({ query }) => summary(query),
}
