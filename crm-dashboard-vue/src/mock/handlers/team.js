/* 团队与个人：/team/** */
import { db } from '../db'
import { MockError } from '../index'
import { M, Period, createScope, targetOf, health, NOW, DAY, RULES } from '../engine'
import { ts, r, periodDto, stageName, REF_STATUS } from '../dto'

const C = db
const R = RULES
const SRC = Object.values(C.SOURCES)

/* 画像：活动量（跟进次数对比范围内中位数）× 产出（达成率对比时间进度） */
const PROFILE = {
  NEW_HIRE: ['新人', '入职不满半年，先看过程指标：活动量、首响、线索转商机率，不以业绩论。'],
  STAR: ['明星', '活动量和产出都在前列。把打法沉淀成案例，带一带后进的同事。'],
  EFFICIENT: ['高效', '活动量不高但产出好，通常靠大单或老客户。要留意管道厚度，避免下一期断档。'],
  BUSY_LOW: ['勤奋低效', '很努力但转化差：问题在技能而不是态度。建议主管陪访，重点看需求挖掘和报价环节。'],
  BOTH_LOW: ['双低', '活动量和产出都不足，先抓过程：每日跟进量、商机 7 天覆盖率，设定两周改进目标。'],
  NORMAL: ['正常', '基本跟上进度，保持节奏，关注后段商机的落地。'],
}
/* 诊断清单的排列：最需要辅导的在前 */
const DIAG_ORDER = ['BOTH_LOW', 'BUSY_LOW', 'NEW_HIRE', 'NORMAL', 'EFFICIENT', 'STAR']
const PACE_NAME = { AHEAD: '领先进度', ON_TRACK: '基本同步', BEHIND: '落后进度' }
/* 落后时间进度超过 15 个百分点视为落后 */
const BEHIND_GAP = 0.15
const NEW_HIRE_DAYS = 183
const HEALTH_NAME = { stall: '停滞', over: '超期', ok: '正常' }
const RISK_NAME = ['', '正常', '需关注', '高风险']
const RADAR_DIMS = ['自拓线索', '首响达标', '线索转商机', '赢单率', '客单价', '跟进量']

/* 用于判断进度快慢的时间进度：已结束的区间和滚动区间（近 90 天）按 1 计 */
const paceProgress = (P) => (P.closed || P.key === 'd90' ? 1 : P.progress)

/* 本页只支持团队筛选，销售、来源不参与 */
const scopeOf = (query) => createScope({ teamId: query.teamId })

function build(query) {
  const Q = scopeOf(query)
  const P = Period.of(query.range)
  const won = Q.won(P)
  const lost = Q.lost(P)
  const leads = Q.leads(P)
  const on = Q.oppsNew(P)
  const fus = Q.fus(P)
  const open = Q.open()
  const refs = Q.refCases().filter((c) => c.open)
  const prog = paceProgress(P)
  const all = M.deal(won, lost)

  const rows = Q.reps().map((rep) => {
    const w = won.filter((o) => o.owner === rep.id)
    const lo = lost.filter((o) => o.owner === rep.id)
    const L = leads.filter((l) => l.owner === rep.id)
    const d = M.deal(w, lo)
    const t = targetOf(rep.id, P)
    const op = open.filter((o) => o.owner === rep.id)
    const cs = M.resp(
      L.filter((l) => l.source === 'CS'),
      R.csSlaH,
    )
    const mk = M.resp(
      L.filter((l) => l.source === 'MKT'),
      R.mktSlaH,
    )
    const rf = refs.filter((c) => c.owner === rep.id)
    return {
      r: rep,
      d,
      t,
      ach: t ? d.amt / t : null,
      L: L.length,
      self: L.filter((l) => l.source === 'SELF').length,
      f: M.funnel(L),
      on: on.filter((o) => o.owner === rep.id).length,
      fu: fus.filter((x) => x.owner === rep.id).length,
      openAmt: M.amt(op),
      openN: op.length,
      stall: op.filter((o) => health(o).stall).length,
      ref: rf.length,
      refHi: rf.filter((c) => c.risk >= 3).length,
      cs,
      mk,
      sla: M.rate(cs.ok + mk.ok, cs.due + mk.due),
      bySrc: SRC.map((s) => M.amt(w.filter((o) => o.source === s.id))),
      isNew: !!rep.joinAt && NOW - rep.joinAt < NEW_HIRE_DAYS * DAY,
    }
  })

  const med = (f) => M.median(rows, f) || 0
  const mFu = med((x) => x.fu)
  const mSelf = med((x) => x.self)
  rows.forEach((x) => {
    const hiAct = x.fu >= mFu
    const good = x.ach != null && x.ach >= prog
    const bad = x.ach != null && x.ach < prog - BEHIND_GAP
    x.type = x.isNew
      ? 'NEW_HIRE'
      : good && hiAct
        ? 'STAR'
        : good
          ? 'EFFICIENT'
          : bad && hiAct
            ? 'BUSY_LOW'
            : bad
              ? 'BOTH_LOW'
              : 'NORMAL'
    x.flags = []
    if (x.cs.due >= 3 && x.cs.rate < 0.6) x.flags.push('转介绍响应慢')
    if (x.stall >= 4) x.flags.push('停滞商机多')
    if (x.self < mSelf * 0.5 && !x.isNew) x.flags.push('自开发不足')
    if (x.refHi >= 3) x.flags.push('转介绍高风险多')
    if (x.d.win != null && all.win && x.d.win < all.win * 0.6 && x.d.n + x.d.lost >= 4) x.flags.push('赢单率偏低')
    const top = Math.max(...x.bySrc)
    if (x.d.amt > 0 && top / x.d.amt > 0.75 && x.d.n >= 3) x.flags.push(`业绩依赖${SRC[x.bySrc.indexOf(top)].name}`)
  })

  return { Q, P, rows, prog, open, refs, mFu, mAmt: med((x) => x.d.amt) }
}

/* 排行榜的一行，也是个人画像的基础字段 */
const repDto = (x) => ({
  repId: x.r.id,
  repName: x.r.name,
  teamId: x.r.team,
  teamName: C.team(x.r.team).name,
  level: x.r.level,
  joinedAt: ts(x.r.joinAt),
  isNew: x.isNew,
  profile: x.type,
  profileName: PROFILE[x.type][0],
  advice: PROFILE[x.type][1],
  flags: x.flags,
  wonAmount: r(x.d.amt, 2),
  target: r(x.t, 4),
  achieveRate: r(x.ach),
  wonCount: x.d.n,
  lostCount: x.d.lost,
  winRate: r(x.d.win),
  avgAmount: r(x.d.avg, 4),
  leads: x.L,
  selfLeads: x.self,
  convRate: r(x.f.convRate),
  newOpps: x.on,
  followups: x.fu,
  slaRate: r(x.sla),
  referralSlaRate: r(x.cs.rate),
  openAmount: r(x.openAmt, 2),
  openCount: x.openN,
  stalledCount: x.stall,
  openReferrals: x.ref,
  highRiskReferrals: x.refHi,
})

function teamDto(t, rows, prog) {
  const rs = rows.filter((x) => x.r.team === t.id)
  const n = rs.length || 1
  const amt = M.sum(rs, (x) => x.d.amt)
  const tg = M.sum(rs, (x) => x.t)
  const wn = M.sum(rs, (x) => x.d.n)
  const ls = M.sum(rs, (x) => x.d.lost)
  const ach = tg ? amt / tg : null
  const pace = ach >= prog ? 'AHEAD' : ach >= prog - BEHIND_GAP ? 'ON_TRACK' : 'BEHIND'
  return {
    teamId: t.id,
    teamName: t.name,
    leader: t.lead,
    headcount: rs.length,
    wonAmount: r(amt, 2),
    target: r(tg, 4),
    achieveRate: r(ach),
    pace,
    paceName: PACE_NAME[pace],
    winRate: r(M.rate(wn, wn + ls)),
    wonAmountPerRep: r(amt / n, 4),
    followupsPerRep: r(M.sum(rs, (x) => x.fu) / n, 4),
    openAmount: r(
      M.sum(rs, (x) => x.openAmt),
      2,
    ),
    stalledCount: M.sum(rs, (x) => x.stall),
    referralSlaRate: r(
      M.rate(
        M.sum(rs, (x) => x.cs.ok),
        M.sum(rs, (x) => x.cs.due),
      ),
    ),
  }
}

/* 能力雷达：全公司口径，不受团队筛选影响；每个维度按全员最高值折算为 100 */
function radar(P) {
  const inP = (t) => t >= P.a && t < P.b
  const everyone = C.reps.map((rep) => {
    const L = C.leads.filter((l) => l.owner === rep.id && inP(l.createdAt))
    const w = C.opps.filter((o) => o.owner === rep.id && o.status === 'WON' && inP(o.closedAt))
    const lo = C.opps.filter((o) => o.owner === rep.id && o.status === 'LOST' && inP(o.closedAt))
    const cs = M.resp(
      L.filter((l) => l.source === 'CS'),
      R.csSlaH,
    )
    const mk = M.resp(
      L.filter((l) => l.source === 'MKT'),
      R.mktSlaH,
    )
    return {
      rep,
      v: [
        L.filter((l) => l.source === 'SELF').length,
        M.rate(cs.ok + mk.ok, cs.due + mk.due) || 0,
        M.rate(L.filter((l) => l.opp).length, L.length) || 0,
        M.rate(w.length, w.length + lo.length) || 0,
        w.length ? M.amt(w) / w.length : 0,
        C.fus.filter((f) => f.owner === rep.id && inP(f.at)).length,
      ],
    }
  })
  const mxs = RADAR_DIMS.map((_, i) => Math.max(1e-9, ...everyone.map((e) => e.v[i])))
  const norm = (v) => v.map((x, i) => Math.round((x / mxs[i]) * 100))
  return {
    dims: RADAR_DIMS,
    reps: everyone.map((e) => ({ repId: e.rep.id, repName: e.rep.name, scores: norm(e.v) })),
    average: norm(RADAR_DIMS.map((_, i) => M.avg(everyone, (e) => e.v[i]))),
    defaultRepIds: ['U01', 'U08'].filter((id) => C.rep(id)),
  }
}

function summary(query) {
  const { Q, P, rows, prog, mFu, mAmt } = build(query)
  const teams = C.teams.filter((t) => !Q.teamId || t.id === Q.teamId)
  const byAmt = rows.slice().sort((a, b) => b.d.amt - a.d.amt)
  return {
    period: periodDto(P),
    scopeName: Q.scopeName,
    timeProgress: r(prog),
    teams: teams.map((t) => teamDto(t, rows, prog)),
    reps: rows.map(repDto),
    diagnoses: rows
      .slice()
      .sort((a, b) => DIAG_ORDER.indexOf(a.type) - DIAG_ORDER.indexOf(b.type) || (a.ach || 0) - (b.ach || 0))
      .map((x) => ({
        repId: x.r.id,
        repName: x.r.name,
        profile: x.type,
        profileName: PROFILE[x.type][0],
        achieveRate: r(x.ach),
        followups: x.fu,
        winRate: r(x.d.win),
        advice: PROFILE[x.type][1],
        flags: x.flags,
      })),
    quadrant: {
      medianFollowups: mFu,
      medianWonAmount: r(mAmt, 2),
      maxOpenAmount: r(Math.max(1, ...rows.map((x) => x.openAmt)), 2),
      teams: teams.map((t) => ({
        teamId: t.id,
        teamName: t.name,
        points: rows
          .filter((x) => x.r.team === t.id)
          .map((x) => ({
            repId: x.r.id,
            repName: x.r.name,
            profileName: PROFILE[x.type][0],
            followups: x.fu,
            wonAmount: r(x.d.amt, 2),
            achieveRate: r(x.ach),
            winRate: r(x.d.win),
            openAmount: r(x.openAmt, 2),
          })),
      })),
    },
    radar: radar(P),
    sourceMix: {
      repNames: byAmt.map((x) => x.r.name),
      series: SRC.map((s, i) => ({
        source: s.id,
        sourceName: s.name,
        data: byAmt.map((x) => r(x.bySrc[i], 2)),
      })),
    },
  }
}

function profile(id, query) {
  const { P, rows, open, refs } = build(query)
  const x = rows.find((y) => y.r.id === id)
  if (!x) throw new MockError(404, '销售不存在或不在当前团队范围内')
  const ops = open
    .filter((o) => o.owner === id)
    .map((o) => ({ o, h: health(o) }))
    .sort((a, b) => b.h.stall - a.h.stall || b.o.amount - a.o.amount)
    .slice(0, 6)
  const rf = refs
    .filter((c) => c.owner === id)
    .sort((a, b) => b.risk - a.risk || b.amount - a.amount)
    .slice(0, 5)
  return {
    period: periodDto(P),
    ...repDto(x),
    openOpps: ops.map(({ o, h }) => ({
      id: o.id,
      company: o.company,
      stageId: o.stage,
      stageName: stageName(o.stage),
      dwellDays: Math.floor(h.dwell),
      lastFollowAt: ts(o.lastFuAt),
      healthLevel: h.level,
      healthName: HEALTH_NAME[h.level],
      amount: o.amount,
    })),
    referrals: rf.map((c) => ({
      id: c.id,
      company: c.l.company,
      status: REF_STATUS[c.st],
      statusName: c.st,
      risk: c.risk,
      riskName: RISK_NAME[c.risk],
      reason: c.risk > 1 ? c.reasons[0] : null,
      amount: c.amount,
    })),
  }
}

export default {
  'GET /team/summary': ({ query }) => summary(query),

  'GET /team/reps/:id': ({ params, query }) => profile(params.id, query),
}
