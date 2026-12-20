/* 商机类报表：O1 阶段推进、O2 停滞与超期明细、O3 漏斗周报、O4 输单原因 */
import { db } from '../../db'
import { M, Period, RULES } from '../../engine'
import { text, int, amount, rate, date } from './columns'
import { rn, tn } from './common'

const C = db
const countOf = (xs, source) => xs.filter((o) => o.source === source).length

export default [
  {
    group: '商机',
    id: 'O1',
    name: '商机阶段推进报表',
    audience: '销售总监、销售主管',
    frequency: '每周一',
    scope: '当前快照',
    usesRange: false,
    description: '管道在各阶段的分布和健康度：每个阶段有多少、停了多久、多少已经超期或停滞。',
    columns: [
      text('stageName', '阶段', (x) => x.s.name),
      rate('winProb', '阶段赢率', (x) => x.s.prob),
      int('openCount', '在手个数', (x) => x.n),
      amount('openAmount', '在手金额（万元）', (x) => x.amt),
      amount('weightedAmount', '加权金额（万元）', (x) => x.amt * x.s.prob, '在手金额 × 阶段赢率'),
      int('avgDwellDays', '平均停留（天）', (x) => (x.dw == null ? null : Number(x.dw.toFixed(0)))),
      int('stdDays', '标准时长（天）', (x) => x.s.std),
      int('overCount', '超期', (x) => x.over, '停留超过标准时长'),
      int('stallCount', '停滞', (x) => x.stall, `停留超过标准 ${RULES.stallX} 倍，或 ${RULES.oppNoFollowD} 天无跟进`),
      amount('stallAmount', '停滞金额（万元）', (x) => x.stallAmt),
    ],
    /* 每个阶段一行。超期不含已计入停滞的商机 */
    rows: ({ Q }) => {
      const hs = Q.open().map((o) => ({ o, h: Q.health(o) }))
      return C.STAGES.map((s) => {
        const xs = hs.filter((x) => x.o.stage === s.id)
        const st = xs.filter((x) => x.h.stall)
        return {
          s,
          n: xs.length,
          amt: M.sum(xs, (x) => x.o.amount),
          dw: M.avg(xs, (x) => x.h.dwell),
          over: xs.filter((x) => x.h.over && !x.h.stall).length,
          stall: st.length,
          stallAmt: M.sum(st, (x) => x.o.amount),
        }
      })
    },
  },
  {
    group: '商机',
    id: 'O2',
    name: '商机停滞与超期明细',
    audience: '销售主管',
    frequency: '每周一、周四',
    scope: '当前快照',
    usesRange: false,
    description: '需要主管介入的商机清单。周会上逐单过：推进、降级还是关闭。',
    detailType: 'opp',
    rowId: (x) => x.o.id,
    columns: [
      text('healthName', '健康度', (x) => (x.h.stall ? '停滞' : '超期')),
      text('id', '商机编号', (x) => x.o.id),
      text('company', '客户', (x) => x.o.company),
      text('sourceName', '来源', (x) => C.SOURCES[x.o.source].name),
      text('ownerName', '销售', (x) => rn(x.o.owner)),
      text('teamName', '团队', (x) => tn(x.o.owner)),
      text('stageName', '阶段', (x) => C.stage(x.o.stage).name),
      amount('amount', '金额（万元）', (x) => x.o.amount),
      int('dwellDays', '阶段停留（天）', (x) => Math.floor(x.h.dwell)),
      int('stdDays', '标准（天）', (x) => x.h.std),
      int('noFollowDays', '无跟进（天）', (x) => Math.floor(x.h.noFu)),
      date('nextPlanAt', '下次计划', (x) => x.o.nextPlanAt || '未约定'),
      text('problem', '问题', (x) => x.h.reasons.join('；')),
    ],
    /* 在手商机里停留超过标准时长的全部商机；停滞在前，其次金额从高到低 */
    rows: ({ Q }) =>
      Q.open()
        .map((o) => ({ o, h: Q.health(o) }))
        .filter((x) => x.h.over)
        .sort((a, b) => b.h.stall - a.h.stall || b.o.amount - a.o.amount),
  },
  {
    group: '商机',
    id: 'O3',
    name: '销售漏斗周报',
    audience: '管理层',
    frequency: '每周一',
    scope: '近 8 周（不受时间筛选）',
    usesRange: false,
    description: '每周的量：进来多少线索、产生多少商机、成交多少。看趋势而不是看单周。',
    columns: [
      date('weekStart', '周（周一）', (x) => x.w.a),
      int('leads', '新增线索', (x) => x.L.length),
      int('validLeads', '有效线索', (x) => x.L.filter((l) => l.valid).length),
      int('newOpps', '新增商机', (x) => x.on.length),
      amount('newOppAmount', '商机金额（万元）', (x) => M.amt(x.on)),
      int('wonCount', '赢单', (x) => x.w1.length),
      amount('wonAmount', '赢单金额（万元）', (x) => M.amt(x.w1)),
      int('lostCount', '输单', (x) => x.lo.length),
      rate('winRate', '赢单率', (x) => M.rate(x.w1.length, x.w1.length + x.lo.length)),
      int('followups', '跟进次数', (x) => x.fu),
    ],
    /* 最近 8 个自然周（周一起算，含本周），最近的在前 */
    rows: ({ Q }) =>
      Period.weeks(8)
        .map((w) => ({
          w,
          L: Q.leads(w),
          on: Q.oppsNew(w),
          w1: Q.won(w),
          lo: Q.lost(w),
          fu: Q.fus(w).length,
        }))
        .reverse(),
  },
  {
    group: '商机',
    id: 'O4',
    name: '输单原因分析报表',
    audience: '销售总监、产品 / 定价负责人',
    frequency: '每月',
    scope: '期间',
    usesRange: true,
    description: '输在什么原因、哪个阶段、哪类来源。价格和竞品类原因反馈给产品与定价。',
    columns: [
      text('lostReason', '输单原因', (x) => x.k),
      int('lostCount', '输单数', (x) => x.xs.length),
      rate('share', '占比', (x) => x.share),
      amount('lostAmount', '输单金额（万元）', (x) => M.amt(x.xs)),
      text('topStageName', '最常发生的阶段', (x) => x.stage),
      int('selfCount', C.SOURCES.SELF.name, (x) => countOf(x.xs, 'SELF')),
      int('mktCount', C.SOURCES.MKT.name, (x) => countOf(x.xs, 'MKT')),
      int('csCount', C.SOURCES.CS.name, (x) => countOf(x.xs, 'CS')),
    ],
    /* 期间内输单的商机按输单原因分组，输单数从多到少 */
    rows: ({ Q, P }) => {
      const lost = Q.lost(P)
      return Array.from(M.group(lost, (o) => o.lostReason))
        .map(([k, xs]) => {
          const top = Array.from(M.group(xs, (o) => o.lostStage)).sort((a, b) => b[1].length - a[1].length)[0]
          return { k, xs, share: xs.length / lost.length, stage: C.stage(top[0]).name }
        })
        .sort((a, b) => b.xs.length - a.xs.length)
    },
  },
]
