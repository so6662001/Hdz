/* 转介绍类报表：R1 未成交清单、R2 全流程跟踪、R3 客服贡献、R4 销售承接 */
import { db } from '../../db'
import { M, RULES, H } from '../../engine'
import { text, int, amount, rate, duration, date, bool } from './columns'
import { rn, tn } from './common'

const C = db
const RISK_NAME = ['', '正常', '需关注', '高风险']
/* 期间内提交的转介绍（同期群） */
const cohort = (cases, P) => cases.filter((c) => c.l.createdAt >= P.a && c.l.createdAt < P.b)
/* 回执率：已首联的转介绍里，销售向客服回执过的比例 */
const feedbackRate = (cases) => {
  const contacted = cases.filter((c) => c.l.contactAt)
  return M.rate(contacted.filter((c) => c.l.feedbackAt).length, contacted.length)
}
const highRisk = (cases) => cases.filter((c) => c.risk >= 3).length

export default [
  {
    group: '转介绍',
    id: 'R1',
    name: '转介绍未成交清单',
    audience: '销售总监、销售主管、客服主管',
    frequency: '每日',
    scope: '当前快照',
    usesRange: false,
    description: '所有已提交、还没成交也没关闭的客服转介绍，带风险等级和原因。这是转介绍管理最核心的一张表。',
    detailType: 'referral',
    rowId: (c) => c.id,
    columns: [
      text('riskName', '风险', (c) => RISK_NAME[c.risk]),
      text('id', '线索编号', (c) => c.id),
      text('company', '客户', (c) => c.l.company),
      text('sub', '转介绍类型', (c) => c.l.sub),
      text('referrerName', '转介绍人', (c) => C.csr(c.referrer).name),
      date('createdAt', '提交日期', (c) => c.l.createdAt),
      int('ageDays', '账龄（天）', (c) => Math.floor(c.age), '今天 − 提交日期'),
      text('ownerName', '接收销售', (c) => rn(c.owner)),
      text('teamName', '团队', (c) => tn(c.owner)),
      text('statusName', '状态', (c) => c.st),
      text('stageName', '商机阶段', (c) => (c.o ? C.stage(c.o.stage).name : null)),
      amount('amount', '金额（万元）', (c) => c.amount, '已转商机取商机金额，否则取线索预估金额'),
      date('lastFollowAt', '最近跟进', (c) => c.lastFu || '无'),
      int('noFollowDays', '无跟进（天）', (c) => Math.floor(c.noFu)),
      text('riskReason', '风险原因', (c) => c.reasons.join('；')),
    ],
    /* 风险从高到低，其次金额从高到低 */
    rows: ({ Q }) =>
      Q.refCases()
        .filter((c) => c.open)
        .sort((a, b) => b.risk - a.risk || b.amount - a.amount),
  },
  {
    group: '转介绍',
    id: 'R2',
    name: '转介绍全流程跟踪表',
    audience: '客服主管、销售运营',
    frequency: '每周一',
    scope: '期间 · 同期群',
    usesRange: true,
    description:
      '期间内提交的每一条转介绍从提交到结果的全过程：分配用时、首联用时、是否回执、最终结果。客服可据此答复客户。',
    detailType: 'referral',
    rowId: (c) => c.id,
    columns: [
      text('id', '线索编号', (c) => c.id),
      date('createdAt', '提交时间', (c) => c.l.createdAt),
      text('referrerName', '转介绍人', (c) => C.csr(c.referrer).name),
      text('company', '客户', (c) => c.l.company),
      text('sub', '类型', (c) => c.l.sub),
      text('ownerName', '接收销售', (c) => rn(c.owner)),
      duration('assignHours', '分配用时', (c) => (c.l.assignedAt ? (c.l.assignedAt - c.l.createdAt) / H : '未分配')),
      duration('respHours', '首联用时', (c) => (c.l.contactAt ? c.l.respH : '未首联')),
      /* 尚未首联的不判定达标与回执 */
      bool('slaMet', '24h 达标', (c) => (c.l.contactAt ? c.l.respH <= RULES.csSlaH : null)),
      bool('feedbackSent', '已回执', (c) => (c.l.contactAt ? !!c.l.feedbackAt : null)),
      text('statusName', '当前状态', (c) => c.st),
      amount('amount', '金额（万元）', (c) => c.amount),
      date('endAt', '结束日期', (c) => c.end || null),
      text('closeReason', '关闭 / 输单原因', (c) => (c.o ? c.o.lostReason : c.l.closeReason)),
    ],
    /* 最新提交的在前 */
    rows: ({ Q, P }) => cohort(Q.refCases(), P).reverse(),
  },
  {
    group: '转介绍',
    id: 'R3',
    name: '客服转介绍人贡献报表',
    audience: '客服主管、人力',
    frequency: '每月',
    scope: '期间 · 同期群',
    usesRange: true,
    description: '每位客服转介绍了多少、质量如何、带来多少成交。用于转介绍激励核算。',
    columns: [
      text('csName', '客服', (x) => x.k.name),
      int('referred', '转介绍数', (x) => x.f.n),
      int('validLeads', '有效线索', (x) => x.f.valid),
      rate('validRate', '有效率', (x) => x.f.validRate),
      int('converted', '转商机', (x) => x.f.conv),
      rate('convRate', '转商机率', (x) => x.f.convRate),
      int('wonCount', '成交单数', (x) => x.f.won),
      amount('wonAmount', '成交额（万元）', (x) => x.f.wonAmt),
      int('pending', '仍在推进', (x) => x.f.pending),
      rate('feedbackRate', '收到回执率', (x) => x.fb, '销售首联后向该客服回执的比例'),
    ],
    /* 每位客服一行，成交额从高到低 */
    rows: ({ Q, P }) => {
      const cases = cohort(Q.refCases(), P)
      return C.cs
        .map((k) => {
          const xs = cases.filter((c) => c.referrer === k.id)
          return { k, f: M.funnel(xs.map((c) => c.l)), fb: feedbackRate(xs) }
        })
        .sort((a, b) => b.f.wonAmt - a.f.wonAmt)
    },
  },
  {
    group: '转介绍',
    id: 'R4',
    name: '销售承接转介绍报表',
    audience: '销售总监',
    frequency: '每周一',
    scope: '期间 + 当前快照',
    usesRange: true,
    description: '每位销售接了多少转介绍、接得及不及时、转化如何、手里还压着多少。用于调整分配和考核。',
    columns: [
      text('repName', '销售', (x) => x.r.name),
      text('teamName', '团队', (x) => C.team(x.r.team).name),
      int('received', '接收数', (x) => x.xs.length),
      rate('firstContactRate', '24h 首联达标率', (x) => x.rs.rate),
      duration('medianRespHours', '中位首响', (x) => x.rs.median),
      rate('feedbackRate', '回执率', (x) => x.fb),
      rate('convRate', '转商机率', (x) => M.rate(x.xs.filter((c) => c.o).length, x.xs.length)),
      int('wonCount', '成交单数', (x) => x.won.length),
      amount('wonAmount', '成交额（万元）', (x) => M.sum(x.won, (c) => c.amount)),
      int(
        'recycled',
        '超期回收',
        (x) => x.xs.filter((c) => c.st === '超期回收').length,
        `分配后 ${RULES.leadRecycleD} 天无人联系被回收`,
      ),
      int('open', '未成交在手', (x) => x.open.length, '快照'),
      int('highRisk', '高风险', (x) => highRisk(x.open), '快照'),
    ],
    /* 每位销售一行，当前高风险条数从多到少 */
    rows: ({ Q, P }) => {
      const all = Q.refCases()
      const cases = cohort(all, P)
      const open = all.filter((c) => c.open)
      return Q.reps()
        .map((rep) => {
          const xs = cases.filter((c) => c.owner === rep.id)
          return {
            r: rep,
            xs,
            rs: M.resp(
              xs.map((c) => c.l),
              RULES.csSlaH,
            ),
            fb: feedbackRate(xs),
            won: xs.filter((c) => c.st === '已成交'),
            open: open.filter((c) => c.owner === rep.id),
          }
        })
        .sort((a, b) => highRisk(b.open) - highRisk(a.open))
    },
  },
]
