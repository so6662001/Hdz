/* 团队类报表：T1 销售个人业绩、T2 团队月度目标达成 */
import { db } from '../../db'
import { M, Period } from '../../engine'
import { text, int, amount, rate } from './columns'

const C = db
const inMonth = (o, m) => o.closedAt >= m.a && o.closedAt < m.b

export default [
  {
    group: '团队',
    id: 'T1',
    name: '销售个人业绩报表',
    audience: '销售总监、人力',
    frequency: '每月',
    scope: '期间',
    usesRange: true,
    description: '个人维度的结果与过程指标，用于绩效核算和一对一面谈。',
    columns: [
      text('repName', '销售', (x) => x.r.name),
      text('teamName', '团队', (x) => C.team(x.r.team).name),
      amount('target', '目标（万元）', (x) => x.t),
      amount('wonAmount', '成交额（万元）', (x) => x.d.amt),
      rate('achieveRate', '达成率', (x) => M.rate(x.d.amt, x.t)),
      int('wonCount', '成交单数', (x) => x.d.n),
      int('lostCount', '输单数', (x) => x.d.lost),
      rate('winRate', '赢单率', (x) => x.d.win),
      amount('avgAmount', '客单价（万元）', (x) => x.d.avg),
      int('leads', '新增线索', (x) => x.L.length),
      int('selfLeads', '其中自开发', (x) => x.L.filter((l) => l.source === 'SELF').length),
      int('newOpps', '新增商机', (x) => x.on),
      int('followups', '跟进次数', (x) => x.fu),
      amount('openAmount', '在手金额（万元）', (x) => x.open, '快照'),
    ],
    /* 每位销售一行，成交额从高到低 */
    rows: ({ Q, P }) => {
      const won = Q.won(P)
      const lost = Q.lost(P)
      const L = Q.leads(P)
      const on = Q.oppsNew(P)
      const fu = Q.fus(P)
      const open = Q.open()
      const mine = (xs, rep) => xs.filter((x) => x.owner === rep.id)
      return Q.reps()
        .map((rep) => ({
          r: rep,
          t: Q.targetOf(rep.id, P),
          d: M.deal(mine(won, rep), mine(lost, rep)),
          L: mine(L, rep),
          on: mine(on, rep).length,
          fu: mine(fu, rep).length,
          open: M.amt(mine(open, rep)),
        }))
        .sort((a, b) => b.d.amt - a.d.amt)
    },
  },
  {
    group: '团队',
    id: 'T2',
    name: '团队月度目标达成表',
    audience: '管理层',
    frequency: '每月',
    scope: '近 6 个月（不受时间筛选）',
    usesRange: false,
    description: '各团队逐月的目标、成交与达成率，看趋势和稳定性。',
    columns: [
      text('month', '月份', (x) => `${x.m.y}-${String(x.m.m + 1).padStart(2, '0')}`),
      text('teamName', '团队', (x) => x.t.name),
      text('leaderName', '负责人', (x) => x.t.lead),
      amount('target', '目标（万元）', (x) => x.tg),
      amount('wonAmount', '成交额（万元）', (x) => x.amt),
      rate('achieveRate', '达成率', (x) => M.rate(x.amt, x.tg)),
      int('wonCount', '成交单数', (x) => x.n),
      rate('winRate', '赢单率', (x) => x.win),
      amount('avgWonAmount', '人均成交（万元）', (x) => x.amt / x.hc),
    ],
    /* 近 6 个自然月 × 团队，最近的月份在前。只受团队筛选约束：
     * 团队成员取当月已入职的销售，成交与输单按结案时间归属到月，不区分来源 */
    rows: ({ Q }) => {
      const out = []
      Period.months(6)
        .reverse()
        .forEach((m) =>
          C.teams
            .filter((t) => !Q.teamId || t.id === Q.teamId)
            .forEach((t) => {
              const ids = C.reps.filter((x) => x.team === t.id && (!x.joinAt || x.joinAt < m.b)).map((x) => x.id)
              const closed = (status) =>
                C.opps.filter((o) => o.status === status && ids.includes(o.owner) && inMonth(o, m))
              const won = closed('WON')
              const lost = closed('LOST')
              out.push({
                m,
                t,
                tg: M.sum(ids, (id) => C.targetOf(id, m.y, m.m)),
                amt: M.amt(won),
                n: won.length,
                win: M.rate(won.length, won.length + lost.length),
                hc: ids.length || 1,
              })
            }),
        )
      return out
    },
  },
]
