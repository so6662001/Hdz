/* 商机推进：/pipeline/** */
import { db } from '../db'
import { M, Period, createScope, NOW, DAY, RULES } from '../engine'
import { fmt } from '../text'
import { ts, r, periodDto, paginate, sortRows, csvBlob, repName, sourceName, stageName, healthDto } from '../dto'

const C = db
const R = RULES
const ST = C.STAGES

/* 输单原因里归为「可避免损失」的一项 */
const AVOIDABLE = '跟进不及时'

/* 期末预测只看最后两个阶段：合同审批算「承诺」，商务谈判算「冲刺」，各按阶段赢率折算 */
const COMMIT = C.stage('S4')
const PUSH = C.stage('S3')

const HEALTH_RANK = { stall: 3, over: 2, ok: 1 }

/* 在手商机及其健康度，按金额从大到小 */
const openList = (Q) =>
  Q.open()
    .map((o) => ({ o, h: Q.health(o) }))
    .sort((a, b) => b.o.amount - a.o.amount)

const amt = (xs) => M.sum(xs, (x) => x.o.amount)
const isOver = (x) => x.h.over && !x.h.stall

/* 在手商机清单的快捷筛选 */
const TAGS = [
  ['all', '全部在手', () => true],
  ['stall', '停滞', (x) => x.h.stall],
  ['over', '阶段超期', isOver],
  ['nofu', `超 ${R.oppNoFollowD} 天无跟进`, (x) => x.h.noFu > R.oppNoFollowD],
  ['plan', '无跟进计划 / 计划逾期', (x) => x.h.planLate],
  ['big', '大单 ≥ 30 万', (x) => x.o.amount >= 30],
  ['s4', '合同审批中', (x) => x.o.stage === 'S4'],
]

/* 在手商机清单的一行。停留、无跟进天数保留 4 位小数：页面按整天展示并与整数阈值比较，精度不够会在临界处差一天 */
const oppRow = (x) => ({
  id: x.o.id,
  company: x.o.company,
  product: x.o.product,
  isOldCustomer: !!x.o.isOldCust,
  source: x.o.source,
  sourceName: sourceName(x.o.source),
  ownerId: x.o.owner,
  ownerName: repName(x.o.owner),
  stageId: x.o.stage,
  stageName: stageName(x.o.stage),
  amount: x.o.amount,
  health: { ...healthDto(x.h), dwellDays: r(x.h.dwell, 4), noFollowDays: r(x.h.noFu, 4) },
  lastFollowAt: ts(x.o.lastFuAt),
  nextPlanAt: ts(x.o.nextPlanAt),
  nextPlanLate: !!x.o.nextPlanAt && x.o.nextPlanAt < NOW,
  createdAt: ts(x.o.createdAt),
})

const filterOpen = (Q, query) => {
  const tag = (TAGS.find((t) => t[0] === query.tag) || TAGS[0])[2]
  const k = (query.keyword || '').trim()
  return openList(Q).filter((x) => tag(x) && (!k || (x.o.company + repName(x.o.owner)).includes(k)))
}

/* nextPlan：未约定下次跟进的按最早处理（升序排最前），便于把没有计划的商机排到一起 */
const SORTERS = {
  health: (x) => HEALTH_RANK[x.h.level],
  company: (x) => x.o.company,
  source: (x) => x.o.source,
  ownerName: (x) => repName(x.o.owner),
  stage: (x) => C.stageIdx(x.o.stage),
  amount: (x) => x.o.amount,
  dwell: (x) => x.h.dwell / x.h.std,
  lastFollow: (x) => -x.h.noFu,
  nextPlan: (x) => x.o.nextPlanAt || 0,
  createdAt: (x) => x.o.createdAt,
}
const DEFAULT_SORT = { sortBy: 'amount', order: 'desc' }

/* 期末预测：已成交 + 承诺 + 冲刺，与区间目标比较。停滞商机不计入 */
function forecast({ live, target, wonAmount, hs }) {
  const nil = {
    target: null,
    wonAmount: null,
    commitAmount: null,
    pushAmount: null,
    conservativeAmount: null,
    conservativeRate: null,
    optimisticAmount: null,
    optimisticRate: null,
    reached: null,
    gapAmount: null,
    advice: null,
  }
  const base = {
    commitStageName: COMMIT.name,
    commitProb: COMMIT.prob,
    pushStageName: PUSH.name,
    pushProb: PUSH.prob,
  }
  if (!live || target == null)
    return {
      available: false,
      reason: target == null ? '目标不按来源拆分，请将来源切回「全部」' : '该时间范围已结束或无期末，不做预测',
      ...base,
      ...nil,
    }
  const alive = (stage) => hs.filter((x) => x.o.stage === stage.id && !x.h.stall)
  const commit = amt(alive(COMMIT)) * COMMIT.prob
  const push = amt(alive(PUSH)) * PUSH.prob
  const cons = wonAmount + commit
  const opt = cons + push
  const reached = cons >= target
  return {
    available: true,
    reason: null,
    ...base,
    target: r(target, 2),
    wonAmount: r(wonAmount, 2),
    commitAmount: r(commit, 4),
    pushAmount: r(push, 4),
    conservativeAmount: r(cons, 4),
    conservativeRate: r(cons / target),
    optimisticAmount: r(opt, 4),
    optimisticRate: r(opt / target),
    reached,
    gapAmount: reached ? null : r(target - cons, 4),
    advice: reached
      ? `保守口径已能完成目标，重点是盯住${COMMIT.name}阶段的回签。`
      : opt >= target
        ? `要完成目标，必须从「${PUSH.name}」阶段再转化 ${fmt.wan(target - cons)} 万元，建议主管逐单过一遍该阶段的大单。`
        : '即使冲刺全部兑现也有缺口，需要同步补充新商机或调整预期。',
  }
}

function summary(query) {
  const Q = createScope(query)
  const P = Period.of(query.range)

  /* 在手快照 */
  const hs = openList(Q)
  const stall = hs.filter((x) => x.h.stall)
  const over = hs.filter(isOver)
  const openAmt = amt(hs)
  const weighted = M.sum(hs, (x) => x.o.amount * C.stage(x.o.stage).prob)

  /* 本期新增与结案 */
  const won = Q.won(P)
  const lost = Q.lost(P)
  const d = M.deal(won, lost)
  const on = Q.oppsNew(P)
  const pon = P.prev ? Q.oppsNew(P.prev) : null
  const pd = P.prev ? M.deal(Q.won(P.prev), Q.lost(P.prev)) : {}
  const lostAmt = M.amt(lost)

  /* 目标与覆盖率：只有尚未结束且有期末的区间（本月 / 本季度 / 今年）才谈「剩余目标」 */
  const live = !P.closed && P.key !== 'd90'
  const target = Q.target(P)
  const gap = target == null ? null : Math.max(0, target - d.amt)

  /* 阶段通过率与停留：本期结案的商机。停留时长只统计走出该阶段的商机 */
  const closed = won.concat(lost)
  const last = ST.length - 1
  const pass = ST.map((s, i) => {
    const reach = closed.filter((o) => o.hist.length > i)
    const next = i < last ? closed.filter((o) => o.hist.length > i + 1) : won
    const dw = reach
      .filter((o) => o.hist.length > i + 1 || o.status === 'WON')
      .map((o) => ((o.hist[i + 1] ? o.hist[i + 1].at : o.closedAt) - o.hist[i].at) / DAY)
    const rate = M.rate(next.length, reach.length)
    return {
      stageId: s.id,
      stageName: s.name,
      nextName: i < last ? ST[i + 1].name : '赢单',
      stdDays: s.std,
      reachCount: reach.length,
      passCount: next.length,
      passRate: rate == null ? null : +rate.toFixed(3),
      avgDwellDays: dw.length ? +M.avg(dw, (v) => v).toFixed(1) : null,
    }
  })

  /* 输单复盘 */
  const reasons = Array.from(M.group(lost, (o) => o.lostReason)).sort((a, b) => b[1].length - a[1].length)
  const lostByStage = ST.map((s) => lost.filter((o) => o.lostStage === s.id).length)
  const mx = lostByStage.indexOf(Math.max(...lostByStage))
  const slow = lost.filter((o) => o.lostReason === AVOIDABLE)
  const sources = Object.values(C.SOURCES).filter((s) => !Q.source || s.id === Q.source)

  return {
    period: periodDto(P),
    scopeName: Q.scopeName,
    open: {
      count: hs.length,
      amount: r(openAmt, 2),
      avgAmount: r(openAmt / (hs.length || 1), 4),
      weightedAmount: r(weighted, 4),
      weightedRate: r(M.rate(weighted, openAmt)),
      stallCount: stall.length,
      stallAmount: r(amt(stall), 2),
      stallRate: r(M.rate(amt(stall), openAmt)),
      overCount: over.length,
      overAmount: r(amt(over), 2),
      stages: ST.map((s) => {
        const xs = hs.filter((x) => x.o.stage === s.id)
        return {
          stageId: s.id,
          stageName: s.name,
          winProb: s.prob,
          stdDays: s.std,
          count: xs.length,
          amount: r(amt(xs), 2),
          avgDwellDays: r(
            M.avg(xs, (x) => x.h.dwell),
            4,
          ),
          overCount: xs.filter(isOver).length,
          stallCount: xs.filter((x) => x.h.stall).length,
        }
      }),
      tags: TAGS.map((t) => ({ key: t[0], name: t[1], count: hs.filter(t[2]).length })),
    },
    coverage: {
      live,
      target: r(target, 2),
      remainTarget: r(gap, 2),
      rate: r(gap ? openAmt / gap : null),
    },
    forecast: forecast({ live, target, wonAmount: d.amt, hs }),
    flow: {
      beginAmount: r(M.amt(Q.openAt(P.a)), 2),
      newCount: on.length,
      newCountPrev: pon ? pon.length : null,
      newAmount: r(M.amt(on), 2),
      wonCount: d.n,
      wonAmount: r(d.amt, 2),
      wonAmountPrev: r(pd.amt, 2),
      lostCount: d.lost,
      lostAmount: r(lostAmt, 2),
      lostAmountPrev: P.prev ? r(M.amt(Q.lost(P.prev)), 2) : null,
      winRate: r(d.win),
      endAmount: r(P.closed ? M.amt(Q.openAt(P.b)) : openAmt, 2),
    },
    stagePass: { closedCount: closed.length, stages: pass },
    lost: {
      count: lost.length,
      amount: r(lostAmt, 2),
      reasons: reasons.map(([name, xs]) => ({
        name,
        count: xs.length,
        amount: r(M.amt(xs), 2),
        avoidable: name === AVOIDABLE,
      })),
      byStage: {
        stages: ST.map((s) => s.name),
        series: sources.map((s) => ({
          source: s.id,
          sourceName: s.name,
          data: ST.map((st) => lost.filter((o) => o.lostStage === st.id && o.source === s.id).length),
        })),
      },
      topStage: lost.length
        ? {
            stageId: ST[mx].id,
            stageName: ST[mx].name,
            count: lostByStage[mx],
            rate: r(lostByStage[mx] / lost.length),
          }
        : null,
      avoidableCount: slow.length,
      avoidableAmount: r(M.amt(slow), 2),
      top: lost
        .slice()
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 6)
        .map((o) => ({
          id: o.id,
          company: o.company,
          ownerId: o.owner,
          ownerName: repName(o.owner),
          lostStageId: o.lostStage,
          lostStageName: stageName(o.lostStage),
          lostReason: o.lostReason,
          avoidable: o.lostReason === AVOIDABLE,
          amount: o.amount,
        })),
    },
    repStage: {
      stages: ST.map((s) => s.name),
      reps: Q.reps().map((rep) => {
        const xs = hs.filter((x) => x.o.owner === rep.id)
        return {
          repId: rep.id,
          repName: rep.name,
          openCount: xs.length,
          amounts: ST.map((s) => r(amt(xs.filter((x) => x.o.stage === s.id)), 2)),
        }
      }),
    },
  }
}

export default {
  'GET /pipeline/summary': ({ query }) => summary(query),

  'GET /pipeline/opportunities': ({ query }) =>
    paginate(filterOpen(createScope(query), query), query, {
      sorters: SORTERS,
      defaultSort: DEFAULT_SORT,
      toDto: oppRow,
    }),

  'GET /pipeline/opportunities/export': ({ query }) =>
    csvBlob(
      [
        { title: '健康度', value: (x) => healthDto(x.h).levelName },
        { title: '客户', value: (x) => x.o.company },
        { title: '来源', value: (x) => sourceName(x.o.source) },
        { title: '销售', value: (x) => repName(x.o.owner) },
        { title: '阶段', value: (x) => stageName(x.o.stage) },
        { title: '金额（万元）', value: (x) => x.o.amount },
        { title: '阶段停留 / 标准', value: (x) => Math.floor(x.h.dwell) },
        { title: '最近跟进', value: (x) => fmt.ymd(x.o.lastFuAt) },
        { title: '下次计划', value: (x) => (x.o.nextPlanAt ? fmt.ymd(x.o.nextPlanAt) : '未约定') },
        { title: '创建', value: (x) => fmt.ymd(x.o.createdAt) },
      ],
      sortRows(filterOpen(createScope(query), query), query, { sorters: SORTERS, defaultSort: DEFAULT_SORT }),
    ),
}
