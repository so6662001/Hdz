/* 客户与跟进类报表：F1 跟进记录明细、F2 逾期未回访客户、F3 销售活动量 */
import { db } from '../../db'
import { M, RULES } from '../../engine'
import { text, int, amount, rate, date, datetime } from './columns'
import { rn, tn } from './common'

const C = db
const OBJECT = { lead: '线索', opp: '商机', cust: '客户' }
const TYPE_KEY = { 电话: 'phone', 微信: 'wechat', 拜访: 'visit', 会议: 'meeting', 邮件: 'email' }
const companyOf = (f) =>
  f.obj === 'lead' ? C.lead(f.ref).company : f.obj === 'opp' ? C.opp(f.ref).company : C.cust(f.ref).company
/* 面访占比：拜访和会议在全部跟进里的比例 */
const visitRate = (xs) => M.rate(xs.filter((f) => f.type === '拜访' || f.type === '会议').length, xs.length)
const countBy = (xs, obj) => xs.filter((f) => f.obj === obj).length

export default [
  {
    group: '客户与跟进',
    id: 'F1',
    name: '跟进记录明细表',
    audience: '销售主管',
    frequency: '按需导出',
    scope: '期间',
    usesRange: true,
    description: '期间内所有跟进记录，用于抽检记录质量。',
    columns: [
      datetime('at', '时间', (f) => f.at),
      text('ownerName', '销售', (f) => rn(f.owner)),
      text('objectName', '对象', (f) => OBJECT[f.obj]),
      text('company', '客户', companyOf),
      text('type', '方式', (f) => f.type),
      text('note', '跟进内容', (f) => f.note),
      date('nextAt', '下次计划', (f) => (f.hasNext ? f.nextAt : '未约定')),
    ],
    /* 最新的在前 */
    rows: ({ Q, P }) => Q.fus(P).slice().reverse(),
  },
  {
    group: '客户与跟进',
    id: 'F2',
    name: '逾期未回访客户清单',
    audience: '销售主管、客户成功',
    frequency: '每周一',
    scope: '当前快照',
    usesRange: false,
    description: `成交客户按等级要求定期触达：A 级 ${RULES.custTouch.A} 天、B 级 ${RULES.custTouch.B} 天、C 级 ${RULES.custTouch.C} 天。超过即进入本清单。`,
    detailType: 'customer',
    rowId: (x) => x.c.id,
    columns: [
      text('tier', '等级', (x) => x.c.tier),
      text('company', '客户', (x) => x.c.company),
      text('industry', '行业', (x) => x.c.industry),
      text('ownerName', '负责人', (x) => rn(x.c.owner)),
      text('teamName', '团队', (x) => tn(x.c.owner)),
      amount('wonAmount', '累计成交（万元）', (x) => x.c.wonAmt),
      date('lastTouchAt', '最近触达', (x) => x.last || '从未'),
      int('gapDays', '距今（天）', (x) => Math.floor(x.gap)),
      int('limitDays', '要求（天）', (x) => x.limit),
      int('overdueDays', '逾期（天）', (x) => Math.floor(x.over)),
    ],
    /* 距最近一次触达超过等级要求的成交客户；按等级 A → C，同级按逾期天数从多到少 */
    rows: ({ Q }) =>
      Q.custs()
        .filter((x) => x.overdue)
        .sort((a, b) => a.c.tier.localeCompare(b.c.tier) || b.over - a.over),
  },
  {
    group: '客户与跟进',
    id: 'F3',
    name: '销售活动量报表',
    audience: '销售主管',
    frequency: '每周一',
    scope: '期间',
    usesRange: true,
    description: '每个人的跟进量和方式结构。活动量是结果的先行指标。',
    columns: [
      text('repName', '销售', (x) => x.r.name),
      text('teamName', '团队', (x) => C.team(x.r.team).name),
      int('followups', '跟进次数', (x) => x.xs.length),
      /* 每种跟进方式一列，方式取自字典 */
      ...C.FU_TYPES.map((t, i) =>
        int((TYPE_KEY[t] || 'type' + (i + 1)) + 'Count', t, (x) => x.xs.filter((f) => f.type === t).length),
      ),
      rate('visitRate', '面访占比', (x) => visitRate(x.xs), '（拜访 + 会议）÷ 跟进次数'),
      rate('nextPlanRate', '约定下次占比', (x) => M.rate(x.xs.filter((f) => f.hasNext).length, x.xs.length)),
      int('leadFollowups', '线索跟进', (x) => countBy(x.xs, 'lead')),
      int('oppFollowups', '商机跟进', (x) => countBy(x.xs, 'opp')),
      int('customerFollowups', '客户回访', (x) => countBy(x.xs, 'cust')),
    ],
    /* 每位销售一行，跟进次数从多到少 */
    rows: ({ Q, P }) => {
      const fu = Q.fus(P)
      return Q.reps()
        .map((rep) => ({ r: rep, xs: fu.filter((f) => f.owner === rep.id) }))
        .sort((a, b) => b.xs.length - a.xs.length)
    },
  },
]
