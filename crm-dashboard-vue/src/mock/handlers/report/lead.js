/* 线索类报表：L1 来源转化、L2 响应时效、L3 线索明细 */
import { db } from '../../db'
import { M, RULES } from '../../engine'
import { text, int, amount, rate, rate1, duration, datetime } from './columns'
import { rn } from './common'

const C = db
const LEAD_STATUS = { NEW: '待联系', FOLLOWING: '跟进中', INVALID: '无效', CLOSED: '已关闭', CONVERTED: '已转商机' }

export default [
  {
    group: '线索',
    id: 'L1',
    name: '线索来源转化报表',
    audience: '营销负责人、销售总监',
    frequency: '每周一',
    scope: '期间 · 同期群',
    usesRange: true,
    description: '按来源和渠道看线索的量、质量和最终成交，用来决定下一期把资源投到哪个渠道。',
    columns: [
      text('sourceName', '来源', (x) => x.s.name),
      text('sub', '渠道 / 子来源', (x) => x.name),
      int('leads', '线索数', (x) => x.f.n),
      int('contacted', '已联系', (x) => x.f.contacted),
      int('validLeads', '有效线索', (x) => x.f.valid),
      rate('validRate', '有效率', (x) => x.f.validRate, '有效线索 ÷ 已完成有效性判定的线索'),
      int('converted', '转商机', (x) => x.f.conv),
      rate('convRate', '转商机率', (x) => x.f.convRate, '转为商机的线索 ÷ 线索数（同期群）'),
      int('wonCount', '赢单', (x) => x.f.won),
      amount('wonAmount', '成交额（万元）', (x) => x.f.wonAmt, '这批线索截至今天带来的赢单金额'),
      rate1('wonRate', '线索→成交率', (x) => x.f.wonRate),
    ],
    /* 每个来源下的每个渠道一行，期间内没有线索的渠道不出现 */
    rows: ({ Q, P }) => {
      const L = Q.leads(P)
      const out = []
      Object.values(C.SOURCES).forEach((s) =>
        C.SUBS[s.id].forEach((x) =>
          out.push({ s, name: x[0], f: M.funnel(L.filter((l) => l.source === s.id && l.sub === x[0])) }),
        ),
      )
      return out.filter((x) => x.f.n)
    },
  },
  {
    group: '线索',
    id: 'L2',
    name: '线索响应时效报表',
    audience: '销售主管',
    frequency: '每日',
    scope: '期间',
    usesRange: true,
    description: '谁接线索接得快、谁拖。营销线索要求 2 小时首响，客服转介绍要求 24 小时首联。',
    columns: [
      text('repName', '销售', (x) => x.r.name),
      text('teamName', '团队', (x) => C.team(x.r.team).name),
      int('mktLeads', '营销线索', (x) => x.mk.n),
      rate('mktSlaRate', '2h 达标率', (x) => x.mk.rate, '2 小时内首响 ÷（已首响 + 已超时未首响）'),
      duration('mktMedianRespHours', '营销中位首响', (x) => x.mk.median),
      int('csLeads', '转介绍', (x) => x.cs.n),
      rate('csSlaRate', '24h 达标率', (x) => x.cs.rate),
      duration('csMedianRespHours', '转介绍中位首响', (x) => x.cs.median),
      int('lateLeads', '当前超时未首联', (x) => x.late, '快照：已分配、未联系且已超过时限的线索数'),
    ],
    /* 每位销售一行，按销售编号排列 */
    rows: ({ Q, P }) => {
      const L = Q.leads(P)
      const late = Q.lateLeads()
      return Q.reps().map((rep) => {
        const xs = L.filter((l) => l.owner === rep.id)
        return {
          r: rep,
          mk: M.resp(
            xs.filter((l) => l.source === 'MKT'),
            RULES.mktSlaH,
          ),
          cs: M.resp(
            xs.filter((l) => l.source === 'CS'),
            RULES.csSlaH,
          ),
          late: late.filter((l) => l.owner === rep.id).length,
        }
      })
    },
  },
  {
    group: '线索',
    id: 'L3',
    name: '线索明细表',
    audience: '销售运营',
    frequency: '按需导出',
    scope: '期间',
    usesRange: true,
    description: '期间内新增线索的逐条明细，用于核对和二次分析。',
    detailType: 'lead',
    rowId: (l) => l.id,
    columns: [
      text('id', '线索编号', (l) => l.id),
      datetime('createdAt', '创建时间', (l) => l.createdAt),
      text('company', '客户', (l) => l.company),
      text('sourceName', '来源', (l) => C.SOURCES[l.source].name),
      text('sub', '子来源', (l) => l.sub),
      text('referrerName', '转介绍人', (l) => (l.referrer ? C.csr(l.referrer).name : null)),
      text('ownerName', '销售', (l) => rn(l.owner)),
      text('statusName', '状态', (l) => LEAD_STATUS[l.status]),
      /* 自开发线索不考核首响，留空 */
      duration('respHours', '首响时长', (l) => (l.source === 'SELF' ? null : l.contactAt ? l.respH : '未联系'), null, {
        blank: true,
      }),
      text('validName', '是否有效', (l) => (l.valid == null ? '待判定' : l.valid ? '有效' : '无效')),
      text('closeReason', '关闭原因', (l) => l.closeReason),
      text('oppId', '商机编号', (l) => l.opp),
    ],
    /* 最新创建的在前 */
    rows: ({ Q, P }) => Q.leads(P).slice().reverse(),
  },
]
