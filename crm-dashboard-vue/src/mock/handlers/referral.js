/* 转介绍专项：/referrals/** */
import { db, state, saveState, applyReassign } from '../db'
import { MockError } from '../index'
import { M, Period, IDX, createScope, refCase, NOW, DAY, H, RULES } from '../engine'
import { fmt } from '../text'
import {
  ts,
  r,
  periodDto,
  paginate,
  sortRows,
  csvBlob,
  repName,
  teamNameOf,
  csName,
  stageName,
  followupList,
  stageTrack,
  REF_STATUS,
} from '../dto'

const C = db
const R = RULES

const ST_OPEN = ['待分配', '待首联', '线索跟进中', '商机推进中']
const AGE = [
  ['0–7 天', 0, 7],
  ['8–14 天', 7, 14],
  ['15–30 天', 14, 30],
  ['31–60 天', 30, 60],
  ['60 天以上', 60, 1e9],
]
const REASONS = [
  '超时未分配',
  '超时未首联',
  '超 14 天无跟进',
  '商机停滞',
  '超 7 天无跟进',
  '阶段超期',
  '账龄超 60 天',
  '无下次跟进计划',
  '跟进计划逾期',
]
const RISK_NAME = ['', '正常', '需关注', '高风险']
const amt = (xs) => M.sum(xs, (c) => c.amount)
const cnt = (xs, st) => xs.filter((c) => c.st === st).length
const noFollow7 = (c) => (c.st === '线索跟进中' || c.st === '商机推进中') && c.noFu > R.refFollowWarnD

/* 未成交清单的快捷筛选 */
const TAGS = [
  ['all', '全部', () => true],
  ['hi', '高风险', (c) => c.risk >= 3],
  ['mid', '需关注', (c) => c.risk === 2],
  ['wait', '待分配 / 待首联', (c) => c.st === '待分配' || c.st === '待首联'],
  ['nofu', '超 7 天无跟进', noFollow7],
  ['stall', '商机停滞 / 超期', (c) => c.codes.includes('商机停滞') || c.codes.includes('阶段超期')],
  ['old', '账龄超 30 天', (c) => c.age > 30],
  ['big', '金额 ≥ 30 万', (c) => c.amount >= 30],
  ['urged', '已催办', (c) => !!state.urge[c.id]],
]

const openCases = (Q) =>
  Q.refCases()
    .filter((c) => c.open)
    .sort((a, b) => b.amount - a.amount)

/* 未成交清单的一行 */
const caseRow = (c) => ({
  id: c.id,
  company: c.l.company,
  sub: c.l.sub,
  isOldCustomer: !!c.l.isOldCust,
  referrerId: c.referrer,
  referrerName: csName(c.referrer),
  createdAt: ts(c.l.createdAt),
  ageDays: Math.floor(c.age),
  ownerId: c.owner || null,
  ownerName: repName(c.owner),
  status: REF_STATUS[c.st],
  statusName: c.st,
  oppId: c.o ? c.o.id : null,
  stageId: c.o ? c.o.stage : null,
  stageName: c.o ? stageName(c.o.stage) : null,
  amount: c.amount,
  amountEstimated: !c.o,
  lastFollowAt: ts(c.lastFu),
  noFollowDays: r(c.noFu, 2),
  risk: c.risk,
  riskName: RISK_NAME[c.risk],
  reasons: c.reasons,
  urgedAt: ts(state.urge[c.id]),
})

const filterOpen = (Q, query) => {
  const tag = (TAGS.find((x) => x[0] === query.tag) || TAGS[0])[2]
  const k = (query.keyword || '').trim()
  return openCases(Q).filter(
    (c) => tag(c) && (!k || (c.l.company + (repName(c.owner) || '未分配') + csName(c.referrer)).includes(k)),
  )
}

const SORTERS = {
  risk: (c) => c.risk,
  company: (c) => c.l.company,
  referrerName: (c) => csName(c.referrer),
  createdAt: (c) => c.l.createdAt,
  ageDays: (c) => Math.floor(c.age),
  ownerName: (c) => repName(c.owner) || '未分配',
  status: (c) => ST_OPEN.indexOf(c.st) * 10 + (c.o ? C.stageIdx(c.o.stage) : 0),
  amount: (c) => c.amount,
  lastFollow: (c) => -c.noFu,
}

function summary(query) {
  const Q = createScope(query)
  const P = Period.of(query.range)
  const all = Q.refCases()
  const open = all.filter((c) => c.open)
  const hi = open.filter((c) => c.risk >= 3)
  const mid = open.filter((c) => c.risk === 2)
  const wait = open.filter((c) => c.codes.includes('超时未分配') || c.codes.includes('超时未首联'))
  const nofu7 = open.filter(noFollow7)
  const nofu14 = nofu7.filter((c) => c.noFu > R.refFollowRiskD)
  const old = open.filter((c) => c.age > 30)

  /* 本期提交的转介绍（同期群）与本期成交 */
  const inP = (t, p) => t >= p.a && t < p.b
  const coh = all.filter((c) => inP(c.l.createdAt, P))
  const pcoh = P.prev ? all.filter((c) => inP(c.l.createdAt, P.prev)) : null
  const wonP = Q.won(P)
  const lostP = Q.lost(P)
  const dCS = M.deal(
    wonP.filter((o) => o.source === 'CS'),
    lostP.filter((o) => o.source === 'CS'),
  )
  const dOther = M.deal(
    wonP.filter((o) => o.source !== 'CS'),
    lostP.filter((o) => o.source !== 'CS'),
  )
  const pCS = P.prev
    ? M.deal(
        Q.won(P.prev).filter((o) => o.source === 'CS'),
        Q.lost(P.prev).filter((o) => o.source === 'CS'),
      )
    : {}
  const cohLeads = coh.map((c) => c.l)
  const rs = M.resp(cohLeads, R.csSlaH)
  const prs = pcoh
    ? M.resp(
        pcoh.map((c) => c.l),
        R.csSlaH,
      )
    : {}
  const asg = cohLeads.filter((l) => l.assignedAt || NOW - l.createdAt > R.csAssignH * H)
  const asgOk = M.rate(
    asg.filter((l) => l.assignedAt && l.assignedAt - l.createdAt <= R.csAssignH * H).length,
    asg.length,
  )
  const contacted = cohLeads.filter((l) => l.contactAt)
  const fn = M.funnel(cohLeads)

  /* 流失：本期结束且未成交 */
  const ended = all.filter((c) => !c.open && c.st !== '已成交' && inP(c.end, P))
  const avoid = ended.filter((c) => c.st === '超期回收' || (c.o && c.o.lostReason === '跟进不及时'))
  const lostKinds = [
    ['RECYCLED', '超期回收', (c) => c.st === '超期回收'],
    ['LOST_SLOW', '输单：跟进不及时', (c) => c.o && c.o.lostReason === '跟进不及时'],
    ['LOST_OTHER', '输单：其他原因', (c) => c.st === '已输单' && c.o.lostReason !== '跟进不及时'],
    ['UNCONVERTED', '未转化关闭', (c) => c.st === '未转化关闭'],
    ['INVALID', '无效关闭', (c) => c.st === '无效关闭'],
  ]

  /* 首联时效与转化：近 12 个月、提交已满 60 天的转介绍 */
  const mature = all.filter((c) => c.l.contactAt && c.age > 60 && c.age < 365)
  const BK = [
    ['4 小时内', 0, 4],
    ['4–24 小时', 4, 24],
    ['24–72 小时', 24, 72],
    ['72 小时以上', 72, 1e9],
  ]
  const wonRateOf = (xs) => M.rate(xs.filter((c) => c.st === '已成交').length, xs.length)

  const mons = Period.months(12)

  return {
    period: periodDto(P),
    scopeName: Q.scopeName,
    open: {
      total: open.length,
      amount: r(amt(open), 2),
      highRisk: hi.length,
      highRiskAmount: r(amt(hi), 2),
      attention: mid.length,
      timeout: wait.length,
      unassigned: cnt(open, '待分配'),
      uncontacted: cnt(open, '待首联'),
      noFollow7: nofu7.length,
      noFollow14: nofu14.length,
      aged30: old.length,
      aged30Rate: r(M.rate(old.length, open.length)),
      urged: open.filter((c) => state.urge[c.id]).length,
      tags: TAGS.map((x) => ({ key: x[0], name: x[1], count: open.filter(x[2]).length })),
      ageMatrix: {
        ages: AGE.map((a) => a[0]),
        series: ST_OPEN.map((s) => ({
          status: REF_STATUS[s],
          statusName: s,
          data: AGE.map((a) => open.filter((c) => c.st === s && c.age >= a[1] && c.age < a[2]).length),
        })),
      },
      reasons: REASONS.map((k, i) => ({
        name: k,
        level: i < 4 ? 3 : 2,
        count: open.filter((c) => c.codes.includes(k)).length,
      })),
    },
    effect: {
      leads: coh.length,
      leadsPrev: pcoh ? pcoh.length : null,
      validRate: r(fn.validRate),
      assignOnTimeRate: r(asgOk),
      firstContactRate: r(rs.rate),
      firstContactRatePrev: r(prs.rate),
      medianRespHours: r(rs.median, 4),
      wonAmount: r(dCS.amt, 2),
      wonAmountPrev: r(pCS.amt, 2),
      wonCount: dCS.n,
      wonShare: r(M.rate(dCS.amt, M.amt(wonP))),
      winRate: r(dCS.win),
      winRatePrev: r(pCS.win),
      otherWinRate: r(dOther.win),
      feedbackRate: r(M.rate(contacted.filter((l) => l.feedbackAt).length, contacted.length)),
    },
    flow: {
      submitted: coh.length,
      waiting: cnt(coh, '待分配') + cnt(coh, '待首联'),
      leadFollowing: cnt(coh, '线索跟进中'),
      oppOpen: cnt(coh, '商机推进中'),
      oppOpenAmount: r(amt(coh.filter((c) => c.st === '商机推进中')), 2),
      won: cnt(coh, '已成交'),
      wonAmount: r(amt(coh.filter((c) => c.st === '已成交')), 2),
      wonRate: r(M.rate(cnt(coh, '已成交'), coh.length)),
      lost: cnt(coh, '已输单'),
      unconverted: cnt(coh, '未转化关闭'),
      invalid: cnt(coh, '无效关闭'),
      recycled: cnt(coh, '超期回收'),
    },
    respEffect: {
      buckets: BK.map((b) => {
        const xs = mature.filter((c) => c.l.respH >= b[1] && c.l.respH < b[2])
        return {
          name: b[0],
          count: xs.length,
          convRate: r(M.rate(xs.filter((c) => c.o).length, xs.length)),
          wonRate: r(wonRateOf(xs)),
        }
      }),
      within24WonRate: r(wonRateOf(mature.filter((c) => c.l.respH <= 24))),
      over24WonRate: r(wonRateOf(mature.filter((c) => c.l.respH > 24))),
    },
    trend: mons.map((m) => {
      const xs = all.filter((c) => inP(c.l.createdAt, m))
      const rate = M.resp(
        xs.map((c) => c.l),
        R.csSlaH,
      ).rate
      return {
        label: m.label,
        current: m.cur,
        leads: xs.length,
        wonCount: Q.won(m).filter((o) => o.source === 'CS').length,
        firstContactRate: rate == null ? null : +rate.toFixed(3),
      }
    }),
    byRep: Q.reps().map((rep) => {
      const xs = coh.filter((c) => c.owner === rep.id)
      const ls = xs.map((c) => c.l)
      const rr = M.resp(ls, R.csSlaH)
      const ct = ls.filter((l) => l.contactAt)
      const op = open.filter((c) => c.owner === rep.id)
      const won = xs.filter((c) => c.st === '已成交')
      return {
        repId: rep.id,
        repName: rep.name,
        teamId: rep.team,
        teamName: C.team(rep.team).name,
        received: xs.length,
        firstContactRate: r(rr.rate),
        medianRespHours: r(rr.median, 4),
        convRate: r(M.rate(xs.filter((c) => c.o).length, xs.length)),
        wonCount: won.length,
        wonAmount: r(amt(won), 2),
        feedbackRate: r(M.rate(ct.filter((l) => l.feedbackAt).length, ct.length)),
        recycled: xs.filter((c) => c.st === '超期回收').length,
        open: op.length,
        highRisk: op.filter((c) => c.risk >= 3).length,
      }
    }),
    byCs: C.cs.map((k) => {
      const xs = coh.filter((c) => c.referrer === k.id)
      const f = M.funnel(xs.map((c) => c.l))
      const op = open.filter((c) => c.referrer === k.id)
      const ct = xs.filter((c) => c.l.contactAt)
      return {
        csId: k.id,
        csName: k.name,
        referred: xs.length,
        validRate: r(f.validRate),
        convRate: r(f.convRate),
        wonCount: f.won,
        wonAmount: r(f.wonAmt, 2),
        feedbackRate: r(M.rate(ct.filter((c) => c.l.feedbackAt).length, ct.length)),
        open: op.length,
        highRisk: op.filter((c) => c.risk >= 3).length,
      }
    }),
    lost: {
      total: ended.length,
      avoidable: avoid.length,
      avoidableAmount: r(amt(avoid), 2),
      kinds: lostKinds.map((k) => {
        const xs = ended.filter(k[2])
        return { key: k[0], name: k[1], count: xs.length, amount: r(amt(xs), 2) }
      }),
    },
  }
}

function detail(id) {
  const l = C.lead(id)
  if (!l || l.source !== 'CS') throw new MockError(404, '转介绍不存在')
  const c = refCase(l)
  const o = c.o
  const tl = []
  const asgH = l.assignedAt ? (l.assignedAt - l.createdAt) / H : null
  const push = (type, at, title, desc) => tl.push({ type, at: ts(at), title, desc: desc || '' })
  push(
    'key',
    l.createdAt,
    `客服 **${csName(l.referrer)}** 提交转介绍`,
    l.sub + (l.isOldCust ? ' · 老客户' : ' · 新客户'),
  )
  if (l.assignedAt)
    push(
      asgH > R.csAssignH ? 'bad' : '',
      l.assignedAt,
      `分配给销售 **${repName(l.owner)}**`,
      `用时 ${fmt.dur(asgH)}${asgH > R.csAssignH ? `，超出 ${R.csAssignH} 小时分配时限` : ''}`,
    )
  else push('bad', null, '尚未分配销售', `已等待 ${fmt.dur((NOW - l.createdAt) / H)}`)
  if (l.contactAt)
    push(
      l.respH > R.csSlaH ? 'bad' : 'ok',
      l.contactAt,
      '销售首次联系客户',
      `首响 ${fmt.dur(l.respH)}${l.respH > R.csSlaH ? `，超出 ${R.csSlaH} 小时时限` : '，达标'}`,
    )
  else if (l.assignedAt)
    push(
      'bad',
      null,
      '销售尚未首次联系',
      l.status === 'CLOSED'
        ? `超 ${R.leadRecycleD} 天未联系，已回收公海`
        : `已等待 ${fmt.dur((NOW - l.assignedAt) / H)}`,
    )
  if (l.contactAt) {
    if (l.feedbackAt) push('', l.feedbackAt, '销售已向客服回执', '客服可见进展，可同步回复客户')
    else push('acc', null, '销售未向客服回执', '客服无法得知进展，闭环缺失')
  }
  if (o) {
    push('key', o.createdAt, `转为商机 ${o.id}`, `金额 ${fmt.wan(o.amount)} 万元 · ${o.product}`)
    o.hist.slice(1).forEach((h) => push('', h.at, `进入「${stageName(h.stage)}」`, ''))
    if (o.status === 'WON')
      push('ok', o.closedAt, '赢单', `从转介绍到成交 ${fmt.days((o.closedAt - l.createdAt) / DAY)}`)
    if (o.status === 'LOST') push('bad', o.closedAt, '输单', `原因：${o.lostReason}`)
  } else if (l.closedAt) push('bad', l.closedAt, c.st, `原因：${l.closeReason}`)
  const fl = IDX.fuOf(l.id).concat(o ? IDX.fuOf(o.id) : [])
  return {
    ...caseRow(c),
    open: c.open,
    teamName: teamNameOf(l.owner),
    contact: l.contact,
    industry: l.industry,
    region: l.region,
    nextPlanAt: ts(c.nextPlanAt),
    nextPlanLate: !!c.nextPlanAt && c.nextPlanAt < NOW,
    opp: o ? { id: o.id, status: o.status, product: o.product, track: stageTrack(o) } : null,
    timeline: tl,
    followupTotal: fl.length,
    followups: followupList(fl, 8),
  }
}

/* 改派候选人：按近 90 天转介绍 24 小时首联达标率从高到低 */
function assignees(id) {
  const l = C.lead(id)
  if (!l || l.source !== 'CS') throw new MockError(404, '转介绍不存在')
  const cases = C.leads
    .filter((x) => x.source === 'CS')
    .map(refCase)
    .filter((c) => c.open)
  return {
    id: l.id,
    company: l.company,
    ownerId: l.owner || null,
    ownerName: repName(l.owner),
    candidates: C.reps
      .filter((x) => x.id !== l.owner)
      .map((x) => {
        const rs = M.resp(
          C.leads.filter((y) => y.source === 'CS' && y.owner === x.id && y.createdAt > NOW - 90 * DAY),
          R.csSlaH,
        )
        return {
          repId: x.id,
          repName: x.name,
          teamName: C.team(x.team).name,
          firstContactRate: r(rs.rate),
          openReferrals: cases.filter((c) => c.owner === x.id).length,
        }
      })
      .sort((a, b) => (b.firstContactRate || 0) - (a.firstContactRate || 0)),
    reasons: ['超时未首联', '长期无跟进', '销售负荷过高', '客户要求更换对接人'],
  }
}

function urge(ids) {
  const list = (ids || []).filter((id) => C.lead(id) && C.lead(id).owner)
  if (!list.length) throw new MockError(400, '当前没有可催办的高风险转介绍')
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
  'GET /referrals/summary': ({ query }) => summary(query),

  'GET /referrals/open': ({ query }) =>
    paginate(filterOpen(createScope(query), query), query, {
      sorters: SORTERS,
      defaultSort: { sortBy: 'risk', order: 'desc' },
      toDto: caseRow,
    }),

  'GET /referrals/open/export': ({ query }) => {
    const list = sortRows(filterOpen(createScope(query), query), query, {
      sorters: SORTERS,
      defaultSort: { sortBy: 'risk', order: 'desc' },
    })
    return csvBlob(
      [
        { title: '风险', value: (c) => RISK_NAME[c.risk] },
        { title: '客户', value: (c) => c.l.company },
        { title: '转介绍人', value: (c) => csName(c.referrer) },
        { title: '提交日期', value: (c) => fmt.ymd(c.l.createdAt) },
        { title: '账龄', value: (c) => Math.floor(c.age) },
        { title: '接收销售', value: (c) => repName(c.owner) || '未分配' },
        { title: '状态 / 阶段', value: (c) => (c.o ? '商机·' + stageName(c.o.stage) : c.st) },
        { title: '金额（万元）', value: (c) => c.amount },
        { title: '最近跟进', value: (c) => (c.lastFu ? fmt.ymd(c.lastFu) : '无') },
        { title: '风险原因', value: (c) => c.reasons.join('；') },
      ],
      list,
    )
  },

  /* 侧边栏角标：全公司未成交转介绍中的高风险条数 */
  'GET /referrals/badge': () => ({
    highRisk: C.leads
      .filter((l) => l.source === 'CS')
      .map(refCase)
      .filter((c) => c.open && c.risk >= 3).length,
  }),

  'GET /referrals/:id': ({ params }) => detail(params.id),

  'GET /referrals/:id/assignees': ({ params }) => assignees(params.id),

  'POST /referrals/:id/assign': ({ params, body }) => {
    const l = C.lead(params.id)
    if (!l || l.source !== 'CS') throw new MockError(404, '转介绍不存在')
    if (!body.repId || !C.rep(body.repId)) throw new MockError(400, '请选择接收销售')
    const contacted = !!l.contactAt
    applyReassign(l.id, body.repId)
    state.reassign[l.id] = body.repId
    saveState()
    return { id: l.id, ownerId: body.repId, ownerName: repName(body.repId), slaRestarted: !contacted }
  },

  'POST /referrals/urge': ({ body }) => urge(body.ids),

  /* 一键催办当前范围内全部高风险转介绍 */
  'POST /referrals/urge-high-risk': ({ body }) =>
    urge(
      openCases(createScope(body))
        .filter((c) => c.risk >= 3 && c.owner)
        .map((c) => c.id),
    ),
}
