/* 模拟接口实现：一个写在前端的后端。
 * 路由表的 key 是「方法 路径」，handler 入参 { params, query, body }，返回值就是响应里的 data。
 * 每个指标怎么算、每句结论怎么生成、每个校验返回什么错误，都在这里，可以当后端的参考实现。
 * 约定：日期一律返回 YYYY-MM-DD；文案里用 **文字** 表示加粗；金额单位元，重量单位吨，价格单位元/吨。 */
import { createDb } from './db'
import { fmt } from '../utils/format'

export class MockError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

let db
const DB = () => db || (db = createDb())
export const resetDb = () => {
  db = null
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const truthy = (v) => v === true || v === 'true' || v === 1 || v === '1'
const dayOf = (s) => (typeof s === 'string' ? DB().D(s) : s)
/** 今天 − 那一天，单位天 */
const ago = (t) => Math.round((DB().TODAY - dayOf(t)) / DB().DAY)
const nowTime = () => '10:' + String(30 + DB().state.clock++).padStart(2, '0')

/* ---------- 共用的数据结构 ---------- */
function taskState(t) {
  if (t.status === '已完成') return { text: '已完成', tone: 'ok' }
  const n = -ago(t.due)
  return n < 0
    ? { text: '逾期 ' + -n + ' 天', tone: 'bad' }
    : n === 0
      ? { text: '今天到期', tone: 'warn' }
      : { text: '剩 ' + n + ' 天', tone: 'mute' }
}
const taskDto = (t) => ({
  id: t.id,
  type: t.type,
  src: t.src,
  text: t.text,
  from: t.from,
  due: t.due,
  status: t.status,
  state: taskState(t),
})
const pendingTasks = () => DB().state.tasks.filter((t) => t.status !== '已完成')
// 跟进记录里约定的「下一步」：之后还没有新的跟进记录，就算待执行
function plans() {
  const fs = DB().state.follows
  return fs
    .filter(
      (f) =>
        f.next &&
        !fs.some(
          (x) => x !== f && dayOf(x.day) >= dayOf(f.next.day) && (dayOf(x.day) > dayOf(f.day) || x.time > f.time),
        ),
    )
    .map((f) => ({
      day: f.next.day,
      ago: ago(f.next.day),
      text: f.next.text,
      fromId: f.id,
      fromDay: f.day,
      fromWay: f.way,
    }))
    .sort((a, b) => dayOf(a.day) - dayOf(b.day))
}
const orderRow = (o) => ({
  id: o.id,
  date: DB().ymd(o.date),
  type: o.type,
  settle: o.settle,
  status: o.status,
  audit: o.audit,
  stock: o.stock,
  tons: o.tons,
  amount: o.amount,
  lateDays: o.lateDays,
  overdue: o.overdue,
  partPaid: o.paid > 0 && o.rest > 0,
})
const followDto = (f) => ({
  id: f.id,
  day: f.day,
  time: f.time,
  kind: f.kind,
  way: f.way,
  by: f.by,
  who: f.who,
  dur: f.dur || '',
  loc: f.loc || '',
  text: f.text,
  tags: f.tags || [],
  result: f.result || '',
  next: f.next || null,
  task: f.task || '',
  cats: f.cats || [],
  // 照片：name 是说明文字，url 是图片地址。演示数据只有说明，没有图片
  photos: (f.photos || []).map((p) => (typeof p === 'string' ? { name: p, url: '' } : p)),
  isNew: !!f.isNew,
})
const dealDto = (l, label) => ({
  day: DB().ymd(l.day),
  orderId: l.order.id,
  label: label || l.order.id,
  tons: l.tons,
  price: l.price,
  amount: l.amount,
  ppt: l.ppt,
})

function rangeOfQuery(q) {
  const d = DB()
  const id = q.range || 'm'
  const def = d.RANGES.find((r) => r.id === id)
  if (!def) throw new MockError(400, '不支持的时间范围：' + id)
  let custom = null
  if (id === 'c') {
    if (!q.from || !q.to) throw new MockError(400, '自定义时间范围需要开始和结束日期')
    const clamp = (t) => Math.min(d.TODAY, Math.max(d.START, t))
    custom = { a: clamp(d.D(q.from)), b: clamp(d.D(q.to)) }
  }
  const [a, b] = d.rangeOf(id, custom)
  return { id, a, b, name: def.name, span: Math.round((b - a) / d.DAY) + 1 }
}

// 列表按月分组：小计按整月算，行只出已经展开的那部分
function byMonth(list, dayFn, shown) {
  const key = (x) => DB().ymd(dayFn(x)).slice(0, 7)
  const out = []
  list.slice(0, shown).forEach((x) => {
    const k = key(x)
    let g = out[out.length - 1]
    if (!g || g.key !== k) out.push((g = { key: k, rows: [], all: list.filter((y) => key(y) === k) }))
    g.rows.push(x)
  })
  return out
}

function specLists() {
  const H = Array.from(DB().hist('spec').values())
  const all = H.reduce((s, h) => s + h.tons, 0)
  const soon = H.filter((h) => h.cycle && h.silent <= 2 * h.cycle && h.over > -15)
  const dto = (h) => ({
    key: h.key,
    name: h.name,
    sub: h.sub,
    buys: h.buys,
    cycle: h.cycle,
    tons: h.tons,
    share: h.tons / all,
    ppt: h.ppt,
    over: h.over,
    last: DB().ymd(h.last),
  })
  return {
    count: H.length,
    tabs: [
      {
        id: 'freq',
        name: '常采购',
        desc: '按买过的回数排（同一天多单算一回）',
        list: H.slice()
          .sort((a, b) => b.buys - a.buys || b.tons - a.tons)
          .slice(0, 7)
          .map(dto),
      },
      {
        id: 'vol',
        name: '用量大',
        desc: '按吨排，报价与备货看这栏',
        list: H.slice()
          .sort((a, b) => b.tons - a.tons)
          .slice(0, 7)
          .map(dto),
      },
      {
        id: 'soon',
        name: '即将采购',
        desc: '按各自周期推算，刚超期的排最前',
        list: soon
          .filter((h) => h.over > 0)
          .sort((a, b) => a.over - b.over)
          .concat(soon.filter((h) => h.over <= 0).sort((a, b) => b.over - a.over))
          .slice(0, 8)
          .map(dto),
      },
    ],
  }
}

/* 询报价：列表上每个货品显示哪个价格。成交了看成交价，没成交看报价，还没报看客户期望价 */
function quoteShow(i) {
  if (i.deal) return { label: '成交', price: i.deal, diff: i.dealDiff }
  if (i.price) return { label: '报价', price: i.price, diff: i.diff }
  if (i.expect) return { label: '期望', price: i.expect, diff: i.expect - i.list }
  return null
}

const TAG_OPTIONS = {
  价值等级: ['S级', 'A级', 'B级', 'C级'],
  经营类型: ['高走量流水型', '工程稳采型', '高毛利精品型', '零散补货型'],
  采购节奏: ['高频稳定', '高频波动', '低频稳定', '低频波动'],
  流失风险: ['流失 高', '流失 潜在', '无流失风险'],
  客户层级: ['一级', '二级', '三级'],
}
const AUDITOR = '刘志强 · 销售总监'
const WAYS = ['电话', '企微', '客户来电', '客户到访', '其他']
const FEEDBACK = ['价格敏感', '竞品在供', '交付有抱怨', '账期诉求', '有新需求', '暂无需求', '承诺回款']
const RESULTS = ['有意向', '已报价', '已成交', '承诺回款', '无明确结论', '无需求']
const PHRASES = ['客户表示价格需要再看', '已发最新报价单', '约定下周上门', '客户反馈货够用']
const TL_TYPES = [
  ['follow', '跟进拜访'],
  ['task', '任务'],
  ['trade', '交易'],
  ['quote', '询报价'],
  ['pay', '回款'],
  ['touch', '互动'],
  ['change', '变更'],
]

export default {
  /* ================= 头部 ================= */
  'GET /customers/:id/header'() {
    const d = DB()
    const C = d.customer
    const b = d.base()
    const pend = d.state.reviews.find((r) => r.kind === '标签复核' && r.status === '待审核')
    // 下一步：先看跟进记录里约定的动作，没有再看派发的任务
    const pl = plans()[0]
    const tk = pendingTasks()
      .slice()
      .sort((x, y) => dayOf(x.due) - dayOf(y.due))[0]
    const next = pl
      ? { kind: 'plan', id: pl.fromId, when: fmt.rel(pl.ago), text: pl.text, late: pl.ago > 0 }
      : tk
        ? { kind: 'task', id: tk.id, when: taskState(tk).text, text: tk.text, late: ago(tk.due) > 0 }
        : null
    const c0 = d.contacts[0]
    return {
      id: C.id,
      name: C.name,
      short: C.short,
      avatar: C.avatar,
      type: C.type,
      district: C.district,
      owner: C.owner,
      level: C.level,
      // reviewing：这个标签正在申请复核
      tags: C.tags.map((t) => ({
        text: t.t,
        tone: t.tone,
        dim: t.dim,
        reviewing: !!(pend && pend.title.includes('「' + t.t + '」申请')),
      })),
      state: {
        name: C.state,
        risk: true,
        lastTradeDay: d.ymd(b.lastDay),
        gapDays: b.gap,
        cycleDays: b.cycle,
        overdueDays: b.overdueCnt ? b.overdueDays : 0,
      },
      next,
      mainContact: { name: c0.name, role: c0.role, phone: c0.phone },
      contactCount: d.contacts.length,
      bind: C.bind.map((x) => ({ name: x.name, on: x.on })),
      followCount: d.state.follows.length,
    }
  },

  /* ================= 基本信息 ================= */
  'GET /customers/:id/basic'() {
    const d = DB()
    const b = d.base()
    const recent = d.orders.filter((o) => o.date > d.TODAY - 30 * d.DAY)
    const touch7 = d.touches.filter((t) => ago(t.day) < 7).length
    return {
      kpi: {
        gapDays: b.gap,
        cycleDays: b.cycle,
        tons12m: b.tons,
        profit12m: b.profit,
        ppt12m: b.profit / b.tons,
        overdueCnt: b.overdueCnt,
        overdueDays: b.overdueDays,
        overdueAmt: b.overdueAmt,
        creditShare: b.creditShare,
        term: b.term,
      },
      finance: {
        total: b.total,
        ar: b.ar,
        pre: b.pre,
        ordered: b.ordered,
        term: b.term,
        limit: b.limit,
        left: b.left,
        used: b.ar / b.limit,
        overdueCnt: b.overdueCnt,
        overdueDays: b.overdueDays,
      },
      entries: {
        orders30: recent.length,
        ledger30: d.ledger.filter((e) => e.day > d.TODAY - 30 * d.DAY).length,
        overdueCnt: b.overdueCnt,
        inquiries: d.inquiries.length,
        inquiriesPending: d.inquiries.filter((q) => q.status === '待报价').length,
        follows: d.state.follows.length,
        relations: d.relations.length,
      },
      recentOrders: {
        count: recent.length,
        tons: recent.reduce((s, o) => s + o.tons, 0),
        list: recent.slice(0, 3).map(orderRow),
      },
      todo: { tasks: pendingTasks().map(taskDto), plans: plans() },
      reviews: d.state.reviews.map((r) => ({
        id: r.id,
        kind: r.kind,
        status: r.status,
        day: r.day,
        time: r.time,
        title: r.title,
        text: r.text,
        by: r.by,
        auditor: r.auditor,
      })),
      touches: { recent7: touch7, list: d.touches },
    }
  },

  /* ================= 企业价值 ================= */
  'GET /customers/:id/value'({ query }) {
    const d = DB()
    const C = d.customer
    const R = rangeOfQuery(query)
    const { a, b, span } = R
    const ls = d.inRange(a, b)
    const s = d.sum(ls)
    const prev = a - span * d.DAY >= d.START ? d.sum(d.inRange(a - span * d.DAY, a - d.DAY)) : null
    const tr = d.trend(a, b)

    // 经营表现的一句结论：量和利各自比上期变了 5% 以上才算变化
    const dT = prev && prev.tons ? s.tons / prev.tons - 1 : null
    const dP = prev && prev.profit > 0 ? s.profit / prev.profit - 1 : null
    const verdict =
      !s.lines || dT == null || dP == null
        ? null
        : dT <= -0.05 && dP <= -0.05
          ? { text: '量利齐降', tone: 'bad' }
          : dT >= 0.05 && dP >= 0.05
            ? { text: '量利齐升', tone: 'ok' }
            : dT >= 0.05 && dP <= -0.05
              ? { text: '量增利减', tone: 'warn' }
              : dT <= -0.05 && dP >= 0.05
                ? { text: '量减利增', tone: '' }
                : { text: '与上期持平', tone: '' }
    const delta = (cur, p) => (p == null || !p ? null : (cur - p) / Math.abs(p))

    // 采购趋势的一句结论：按周、按月时才有意义
    const peak = tr.reduce((m, k) => (k.tons > m.tons ? k : m), tr[0])
    const lastK = tr[tr.length - 1]
    const unit = span <= 100 ? '当周' : ''
    const lead =
      span > 14 && tr.length >= 3 && peak !== lastK && peak.tons > 0
        ? `最高在 ${peak.label}${unit}，**${fmt.tons(peak.tons, 1)}** 吨；` +
          (lastK.tons > 0
            ? `最近一期（${lastK.label}${unit}）**${fmt.tons(lastK.tons, 1)}** 吨，是最高时的 **${Math.round((lastK.tons / peak.tons) * 100)}%**`
            : `最近一期（${lastK.label}${unit}）没有采购`)
        : null

    // 短范围里采购日太少时，权重和周期都没法看，提示切到近6月
    const m6 = R.id === 'm6' || R.id === 'y' ? null : d.sum(d.inRange(...d.rangeOf('m6')))
    const thin =
      m6 && s.days < 3 && m6.days > s.days
        ? (s.days
            ? `${R.name}只有 **${s.days}** 个采购日、**${fmt.tons(s.tons)}** 吨，货品权重和趋势参考意义不大。`
            : `${R.name}没有采购记录。`) + `近6月有 **${m6.days}** 个采购日。`
        : null

    // 最近一次采购
    const lastDay = d.lines[d.lines.length - 1].day
    const lastLs = d.lines.filter((l) => l.day === lastDay).sort((x, y) => y.tons - x.tons)
    const lastSum = d.sum(lastLs)
    const HS = d.hist('spec')
    const isFirst = (l) => HS.get(d.DIMS.spec.key(l)).buys === 1
    const todayList = (l) => d.listPrice(l.cat, d.TODAY)

    return {
      range: {
        id: R.id,
        name: R.name,
        from: d.ymd(a),
        to: d.ymd(b),
        days: span,
        unit: span <= 14 ? '按天' : span <= 100 ? '按周' : '按月',
      },
      thin,
      profile: { industry: C.industry, region: C.region, owner: C.owner },
      metric: {
        has: s.lines > 0,
        verdict,
        tons: s.tons,
        profit: s.profit,
        ppt: s.ppt,
        gap: s.gap,
        days: s.days,
        term: s.term,
        orders: s.orders,
        tonsDelta: delta(s.tons, prev && prev.tons),
        profitDelta: delta(s.profit, prev && prev.profit),
        pptSeries: tr.map((k) => k.ppt),
      },
      score: {
        potential: C.potential,
        potentialNote: '同级客户前 12%',
        churn: C.churn,
        churnNote: '高于 60 为高风险',
        signal: C.signal,
        signalNote: '主力品类已断购',
        repurchase: C.repurchase,
        repurchaseNote: '未来 30 天主力品类回单',
      },
      trend: {
        lead,
        points: tr.map((k) => ({ label: k.label, tip: k.tip, tons: k.tons, amount: k.amount, ppt: k.ppt })),
      },
      specs: specLists(),
      lastPurchase: {
        day: d.ymd(lastDay),
        orders: lastSum.orders,
        tons: lastSum.tons,
        amount: lastSum.amount,
        ppt: lastSum.ppt,
        firstCount: lastLs.filter(isFirst).length,
        // 按吨加权的平均价差
        avgDiff: Math.round(lastLs.reduce((t, l) => t + l.diff * l.tons, 0) / lastSum.tons),
        lines: lastLs.map((l) => ({
          orderId: l.order.id,
          cat: l.cat,
          spec: l.spec,
          mat: l.mat,
          first: isFirst(l),
          cycle: HS.get(d.DIMS.spec.key(l)).cycle,
          price: l.price,
          list: l.list,
          diff: l.diff,
          todayList: todayList(l),
          refPrice: todayList(l) + l.diff,
          tons: l.tons,
          amount: l.amount,
          ppt: l.ppt,
          settle: l.order.settle,
        })),
      },
      tasks: pendingTasks().map(taskDto),
      follows: { total: d.state.follows.length, list: d.state.follows.slice(0, 3).map(followDto) },
      // AI 诊断会读取的数据量，生成过程中展示
      aiBasis: { lines: d.lines.length, follows: d.state.follows.length, inquiries: d.inquiries.length },
      // 自定义时间范围可选的最早、最晚日期
      bounds: { min: d.ymd(d.START), max: d.ymd(d.TODAY) },
    }
  },

  'GET /customers/:id/value/goods'({ query }) {
    const d = DB()
    const R = rangeOfQuery(query)
    const dim = query.dim || 'cat'
    const dimName = d.DIMS[dim].name
    const ls = d.inRange(R.a, R.b)
    const s = d.sum(ls)
    const rows = d.group(ls, dim)
    const points = []
    if (rows.length) {
      const topW = rows.slice().sort((x, y) => y.tons - x.tons)[0]
      const topA = rows[0]
      const late = rows.filter((g) => g.h.over > 0)
      points.push(
        topW !== topA
          ? {
              tone: 'warn',
              text: `走量最大的是「${topW.name}」（占吨 ${fmt.pct(topW.wTons)}），销售额最高的是「${topA.name}」（占额 ${fmt.pct(topA.wAmount)}），报价和备货要分开看。`,
            }
          : {
              tone: '',
              text: `「${topA.name}」走量和销售额都是第一（占额 ${fmt.pct(topA.wAmount)}、占吨 ${fmt.pct(topA.wTons)}），是这个客户的基本盘。`,
            },
      )
      if (late.length)
        points.push({
          tone: 'bad',
          text: `**${late.length}** 个${dimName}已超过采购周期没来：${late
            .slice(0, 3)
            .map((g) => g.name)
            .join('、')}${late.length > 3 ? ' 等' : ''}。建议优先带这些货去报价。`,
        })
    }
    return {
      dim,
      dimName,
      dims: Object.keys(d.DIMS).map((k) => ({ id: k, name: d.DIMS[k].name })),
      rangeName: R.name,
      count: rows.length,
      tons: s.tons,
      amount: s.amount,
      orders: s.orders,
      points,
      rows: rows.map((g) => ({
        key: g.key,
        name: g.name,
        sub: g.sub,
        amount: g.amount,
        tons: g.tons,
        wAmount: g.wAmount,
        wTons: g.wTons,
        ppt: g.ppt,
        cnt: g.cnt,
        cycle: g.h.cycle,
        last: d.ymd(g.h.last),
        over: g.h.over,
      })),
    }
  },

  /* 常买货品下钻：by=spec 看它下面的规格，by=deal 看成交明细 */
  'GET /customers/:id/value/drill'({ query }) {
    const d = DB()
    const R = rangeOfQuery(query)
    const dim = query.dim || 'cat'
    const ls = d.inRange(R.a, R.b).filter((l) => d.DIMS[dim].key(l) === query.key)
    const h = d.hist(dim).get(query.key)
    if (!h) throw new MockError(404, '没有找到这个货品')
    const tons = ls.reduce((s, l) => s + l.tons, 0)
    if (query.by === 'deal') {
      const list = ls.slice().reverse()
      return {
        name: h.name,
        rangeName: R.name,
        count: list.length,
        tons,
        deals: list.slice(0, 60).map((l) => dealDto(l, dim === 'spec' ? l.order.id : l.cat + ' ' + l.spec)),
      }
    }
    const rows = d.group(ls, 'spec')
    return {
      name: h.name,
      rangeName: R.name,
      count: rows.length,
      tons,
      rows: rows.map((g) => ({
        key: g.key,
        name: g.name,
        sub: g.sub,
        amount: g.amount,
        tons: g.tons,
        wAmount: g.wAmount,
        ppt: g.ppt,
        cycle: g.h.cycle,
        last: d.ymd(g.h.last),
        over: g.h.over,
      })),
    }
  },

  /* 规格下钻：构成它的成交单据 */
  'GET /customers/:id/specs/detail'({ query }) {
    const d = DB()
    const h = d.hist('spec').get(query.key)
    if (!h) throw new MockError(404, '没有找到这个规格')
    const ls = d.lines.filter((l) => d.DIMS.spec.key(l) === query.key).reverse()
    return {
      key: h.key,
      name: h.name,
      sub: h.sub,
      cat: h.cat,
      buys: h.buys,
      cycle: h.cycle,
      tons: h.tons,
      ppt: h.ppt,
      last: d.ymd(h.last),
      next: h.next ? d.ymd(h.next) : null,
      over: h.over,
      silentNote:
        h.cycle && h.silent > 2 * h.cycle
          ? `已经静默 ${h.silent} 天，超过 2 个采购周期，按周期推算已经不准，所以不进「即将采购」队列。`
          : null,
      deals: ls.map((l) => dealDto(l)),
    }
  },

  /* AI 经营诊断。真实接口按 Token 计费，生成需要几秒 */
  async 'POST /customers/:id/ai-diagnosis'() {
    await sleep(1600)
    const d = DB()
    const b = d.base()
    const after = d.orders.filter((o) => o.date > d.D('2026-11-05'))
    const [a6, b6] = d.rangeOf('m6')
    const s6 = d.sum(d.inRange(a6, b6))
    const cats = Array.from(d.hist('cat').values())
    const lateCats = cats.filter((h) => h.over > 0).sort((x, y) => y.amount - x.amount)
    const soon = Array.from(d.hist('spec').values())
      .filter((h) => h.cycle && h.silent <= 2 * h.cycle && h.over > 0)
      .sort((x, y) => x.over - y.over)
      .slice(0, 3)
    const lateOrd = d.orders.find((o) => o.lateDays > 0)
    const follows = d.state.follows.length
    return {
      verdict: '主力品类集体断购，现在是挽回窗口期',
      sections: [
        {
          title: '现状',
          items: [
            `近 6 个月采购 **${fmt.tons(s6.tons, 0)}** 吨，但 11-05 之后 ${ago('2026-11-05')} 天只下了 **${after.length}** 张小单，共 ${fmt.tons(after.reduce((s, o) => s + o.tons, 0))} 吨。`,
            `${cats.length} 个品类里有 **${lateCats.length}** 个已过采购周期，销售额前三的 ${lateCats
              .slice(0, 3)
              .map((h) => h.name)
              .join('、')} 全部停了 ${Math.min(...lateCats.slice(0, 3).map((h) => h.over))} 天以上。`,
            '12-03 上门看到友商镀锌方管约 60 吨在库；客户说友商每吨低 30–40 元，并且送货到库。',
          ],
        },
        {
          title: '风险',
          items: [
            `应收逾期 **${b.overdueDays}** 天、${fmt.wan(b.overdueAmt)}，财务承诺月底前先回 2 万，今天要确认到账。`,
            lateOrd
              ? `直发订单 ${lateOrd.id} 超预交期 **${lateOrd.lateDays}** 天还没到货，客户已经催问。交付不解决，谈增量没有说服力。`
              : '',
          ].filter(Boolean),
        },
        {
          title: '机会',
          items: [
            '客户明确表态：镀锌方管到 4,430 元/吨并保持 30 天账期，可以先切回 30 吨试单。',
            '12-27 客户在企微再次问价，还没有回复。',
            soon.length ? `按采购周期推算，${soon.map((h) => h.name).join('、')} 刚过采购期，适合一起带上报价。` : '',
          ].filter(Boolean),
        },
      ],
      // act：wecom 打开企微 / follow 记跟进（可带 plan）/ receivable 看应收
      actions: [
        { when: '今天', text: '回复企微问价，同时告诉客户直发订单 12-29 发车。', btn: '去回复', act: 'wecom' },
        {
          when: '12-30 上门',
          text: '带镀锌方管、方管报价和账期方案，附一份交付改进说明。',
          btn: '记拜访',
          act: 'follow',
          plan: 'F9',
        },
        {
          when: '回款',
          text: '2 万到账后再放 30 吨试单的账期；余款 1 月 10 日的节点盯住。',
          btn: '看应收',
          act: 'receivable',
        },
      ],
      basis: `依据：成交 ${d.lines.length} 行 · 跟进 ${follows} 条 · 询报价 ${d.inquiries.length} 条`,
      cost: `本次消耗 2,318 Token · ${fmt.md(d.ymd(d.TODAY))} ${d.NOW_TIME}`,
    }
  },

  /* ================= 跟进时间轴 ================= */
  'GET /customers/:id/timeline'({ query }) {
    const d = DB()
    const C = d.customer
    const type = query.type || 'all'
    const ev = d.timeline(d.state)
    const cnt = {}
    ev.forEach((e) => (cnt[e.type] = (cnt[e.type] || 0) + 1))
    const list = ev.filter((e) => type === 'all' || e.type === type)

    // 概览
    const fs = d.state.follows.slice().sort((x, y) => dayOf(y.day) - dayOf(x.day) || (x.time < y.time ? 1 : -1))
    const last = fs[0]
    const gap = last ? ago(last.day) : null
    const f90 = fs.filter((f) => ago(f.day) < 90)
    const pl = plans()
    const w0 = d.weekStart(d.TODAY)
    const weeks = []
    for (let i = 11; i >= 0; i--) {
      const a = w0 - i * 7 * d.DAY
      weeks.push({ from: d.ymd(a), n: fs.filter((f) => dayOf(f.day) >= a && dayOf(f.day) < a + 7 * d.DAY).length })
    }
    const late = gap != null && gap > C.followRule

    const dto = (e) => {
      const base = { type: e.type, day: d.ymd(e.day), time: e.time }
      if (e.type === 'follow') return { ...base, follow: followDto(e.f) }
      if (e.type === 'task') return { ...base, phase: e.phase, task: taskDto(e.task) }
      if (e.type === 'trade')
        return e.order
          ? { ...base, order: orderRow(e.order) }
          : {
              ...base,
              week: d.ymd(e.week),
              weekEnd: d.ymd(e.week + 6 * d.DAY),
              count: e.orders.length,
              tons: e.tons,
              amount: e.amount,
            }
      if (e.type === 'pay') {
        if (e.alert) return { ...base, alert: true, title: e.title, text: e.text }
        if (e.pay) return { ...base, pay: { kind: e.pay.kind, credit: e.pay.credit, memo: e.pay.memo } }
        return {
          ...base,
          week: d.ymd(e.week),
          weekEnd: d.ymd(e.week + 6 * d.DAY),
          count: e.pays.length,
          amount: e.amount,
        }
      }
      if (e.type === 'quote') {
        const q = e.q
        const one = q.items.length === 1 && q.items[0].price ? q.items[0] : null
        return {
          ...base,
          quote: {
            id: q.id,
            src: q.src,
            status: q.status,
            items: q.items.map((i) => ({ name: i.name, tons: i.tons })),
            // 只有一个货品且已报价时，时间轴上直接带出报价和价差
            price: one ? one.price : null,
            diff: one ? one.diff : null,
            note: q.note,
          },
        }
      }
      if (e.type === 'touch') return { ...base, touch: e.touch }
      return { ...base, title: e.title, text: e.text, by: e.by }
    }

    // 按月分组；「全部 / 交易 / 回款」条目多，只展开最近几个月
    const months = []
    list.forEach((e) => {
      const k = d.ymd(e.day).slice(0, 7)
      let m = months[months.length - 1]
      if (!m || m.key !== k) months.push((m = { key: k, items: [] }))
      m.items.push(e)
    })
    const limit = Number(query.months) || 3
    const shown = type === 'all' || type === 'trade' || type === 'pay' ? months.slice(0, limit) : months

    return {
      overview: {
        gap,
        late,
        lastDay: last ? last.day : null,
        lastWay: last ? last.way : null,
        count90: f90.length,
        nextPlan: pl.length ? { ago: pl[0].ago, text: pl[0].text } : null,
        weeks,
        covered: weeks.filter((w) => w.n).length,
        level: C.level,
        rule: C.followRule,
        overBy: late ? gap - C.followRule : 0,
      },
      plans: pl,
      filters: [{ id: 'all', name: '全部', n: ev.length }].concat(
        TL_TYPES.map(([id, name]) => ({ id, name, n: cnt[id] || 0 })),
      ),
      total: list.length,
      months: shown.map((m) => ({
        key: m.key,
        count: m.items.length,
        followCount: m.items.filter((e) => e.type === 'follow').length,
        items: m.items.map(dto),
      })),
      rest: months.length - shown.length,
    }
  },

  /* ================= 销售订单 ================= */
  'GET /customers/:id/orders'({ query }) {
    const d = DB()
    const C = d.customer
    const id = query.range || 'd30'
    let a, b
    if (id === 'w') [a, b] = [d.weekStart(d.TODAY), d.TODAY]
    else if (id === 'c') [a, b] = [d.D(query.from), d.D(query.to)]
    else [a, b] = [d.TODAY - (+id.slice(1) - 1) * d.DAY, d.TODAY]
    const strip = (s) =>
      String(s || '')
        .replace(/·/g, '')
        .toUpperCase()
    const list = d.orders.filter(
      (x) =>
        x.date >= a &&
        x.date <= b &&
        (!query.rep || x.rep === query.rep) &&
        (!query.type || x.type === query.type) &&
        (!query.status || x.status === query.status) &&
        (!query.plate || strip(x.plate).includes(strip(query.plate))) &&
        (!query.no || x.id.includes(String(query.no).toUpperCase())) &&
        (!truthy(query.exec) || x.status === '执行中') &&
        (!truthy(query.late) || x.lateDays > 0) &&
        (!truthy(query.part) || (x.paid > 0 && x.rest > 0)),
    )
    const limit = Number(query.limit) || 20
    const tons = (xs) => xs.reduce((s, x) => s + x.tons, 0)
    const amount = (xs) => xs.reduce((s, x) => s + x.amount, 0)
    return {
      from: d.ymd(a),
      to: d.ymd(b),
      total: list.length,
      tons: tons(list),
      amount: amount(list),
      groups: byMonth(list, (x) => x.date, limit).map((g) => ({
        key: g.key,
        count: g.all.length,
        tons: tons(g.all),
        amount: amount(g.all),
        rows: g.rows.map(orderRow),
      })),
      rest: Math.max(0, list.length - limit),
      options: {
        reps: [C.owner, C.prevOwner],
        types: ['现货订单', '直发订单', '临调订单'],
        statuses: ['执行中', '已完成'],
      },
      // 自定义日期可选的范围
      min: d.ymd(d.START),
      max: d.ymd(d.TODAY),
    }
  },

  'GET /orders/:id'({ params }) {
    const d = DB()
    const o = d.orders.find((x) => x.id === params.id)
    if (!o) throw new MockError(404, '没有找到这张订单')
    return {
      ...orderRow(o),
      customer: d.customer.name,
      intent: o.intent,
      prints: o.prints,
      invoice: o.invoice,
      due: d.ymd(o.due),
      payDue: o.payDue ? d.ymd(o.payDue) : null,
      pkgs: o.pkgs,
      qty: o.qty,
      rep: o.rep,
      plate: o.plate,
      paid: o.paid,
      rest: o.rest,
      lines: o.lines.map((l) => ({
        cat: l.cat,
        spec: l.spec,
        mat: l.mat,
        origin: l.origin,
        tons: l.tons,
        price: l.price,
        amount: l.amount,
        ppt: l.ppt,
        list: l.list,
        diff: l.diff,
      })),
    }
  },

  /* ================= 客户往来账 ================= */
  'GET /customers/:id/ledger'({ query }) {
    const d = DB()
    const range = query.range || 'd30'
    const a = d.TODAY - (+range.slice(1) - 1) * d.DAY
    const before = d.ledger.filter((e) => e.day < a)
    const open = before.length ? before[before.length - 1].balance : 0
    const list = d.ledger.filter((e) => e.day >= a)
    const rows = list.slice().reverse()
    const limit = Number(query.limit) || 30
    const debit = (xs) => xs.reduce((s, e) => s + e.debit, 0)
    const credit = (xs) => xs.reduce((s, e) => s + e.credit, 0)
    return {
      from: d.ymd(a),
      to: d.ymd(d.TODAY),
      open,
      debit: debit(list),
      credit: credit(list),
      close: list.length ? list[list.length - 1].balance : open,
      total: list.length,
      groups: byMonth(rows, (e) => e.day, limit).map((g) => ({
        key: g.key,
        debit: debit(g.all),
        credit: credit(g.all),
        rows: g.rows.map((e) => ({
          kind: e.kind,
          no: e.no,
          day: d.ymd(e.day),
          memo: e.memo,
          debit: e.debit,
          credit: e.credit,
          balance: e.balance,
        })),
      })),
      rest: Math.max(0, rows.length - limit),
      // 对账单发给谁
      finance: '李敏',
    }
  },

  /* ================= 应收款余额表 ================= */
  'GET /customers/:id/receivable'() {
    const d = DB()
    const b = d.base()
    const BK = [
      { name: '未到期', tone: 'ok', f: (o) => o.overdue === 0 },
      { name: '逾期 1–30 天', tone: 'warn', f: (o) => o.overdue >= 1 && o.overdue <= 30 },
      { name: '逾期 31–60 天', tone: 'bad', f: (o) => o.overdue > 30 && o.overdue <= 60 },
      { name: '逾期 60 天以上', tone: 'bad2', f: (o) => o.overdue > 60 },
    ]
    const task = pendingTasks().find((t) => t.type === '逾期催收')
    return {
      asOf: d.ymd(d.TODAY),
      ar: b.ar,
      overdueAmt: b.overdueAmt,
      pre: b.pre,
      total: b.total,
      term: b.term,
      aging: BK.map((k) => {
        const amount = b.open.filter(k.f).reduce((s, o) => s + o.rest, 0)
        return { name: k.name, tone: k.tone, amount, share: b.ar ? amount / b.ar : 0 }
      }),
      open: b.open.map((o) => ({
        id: o.id,
        overdue: o.overdue,
        partPaid: o.paid > 0,
        date: d.ymd(o.date),
        payDue: d.ymd(o.payDue),
        amount: o.amount,
        paid: o.paid,
        rest: o.rest,
      })),
      prepaid: d.orders
        .filter((o) => o.status === '执行中' && o.paid > 0)
        .map((o) => ({
          id: o.id,
          status: o.status,
          paid: o.paid,
          settle: o.settle,
          date: d.ymd(o.date),
          due: d.ymd(o.due),
          lateDays: o.lateDays,
        })),
      credit: { limit: b.limit, left: b.left, term: b.term, creditShare: b.creditShare },
      // 还没处理的催收任务，「记一笔催收跟进」会带上它
      collectTaskId: task ? task.id : null,
    }
  },

  /* ================= 询报价 ================= */
  'GET /customers/:id/inquiries'({ query }) {
    const d = DB()
    const cnt = (s) => d.inquiries.filter((q) => q.status === s).length
    const done = cnt('已成交'),
      closed = done + cnt('未成交')
    const status = query.status || 'all'
    return {
      filters: [{ id: 'all', name: '全部', n: d.inquiries.length }].concat(
        ['待报价', '已成交', '未成交'].map((s) => ({ id: s, name: s, n: cnt(s) })),
      ),
      days: 60,
      total: d.inquiries.length,
      closed,
      done,
      rate: closed ? done / closed : 0,
      list: d.inquiries
        .filter((q) => status === 'all' || q.status === status)
        .map((q) => ({
          id: q.id,
          status: q.status,
          day: q.day,
          time: q.time,
          src: q.src,
          who: q.who,
          by: q.by,
          note: q.note,
          amount: q.amount,
          items: q.items.map((i) => ({ name: i.name, mat: i.mat, tons: i.tons, show: quoteShow(i) })),
        })),
    }
  },

  'GET /inquiries/:id'({ params }) {
    const d = DB()
    const q = d.inquiries.find((x) => x.id === params.id)
    if (!q) throw new MockError(404, '没有找到这张询价单')
    return {
      id: q.id,
      status: q.status,
      day: q.day,
      time: q.time,
      src: q.src,
      who: q.who,
      by: q.by,
      tons: q.tons,
      amount: q.amount,
      note: q.note,
      orderId: q.order || null,
      // 「就这次询价记跟进」时预选的品类
      cat: q.items[0].cat,
      items: q.items.map((i) => {
        const r = d.quoteRef(i.cat, i.spec, i.mat)
        // 这个货品上一次报过价的询价单
        const prev = d.inquiries
          .filter((x) => x.day + x.time < q.day + q.time)
          .sort((a, b) => (a.day + a.time < b.day + b.time ? 1 : -1))
          .map((x) => ({ q: x, i: x.items.find((y) => y.name === i.name && y.mat === i.mat && y.price) }))
          .find((x) => x.i)
        return {
          name: i.name,
          mat: i.mat,
          tons: i.tons,
          // 询价日挂牌价、报价及价差
          list: i.list,
          price: i.price,
          diff: i.diff,
          // 实际成交价：价差按成交日的挂牌价算
          deal: i.deal || null,
          dealDiff: i.dealDiff,
          dealDay: i.deal ? d.ymd(i.dealDay) : null,
          dealList: i.deal ? i.dealList : null,
          expect: i.expect || null,
          expectDiff: i.expect ? i.expect - i.list : null,
          rival: i.rival || null,
          rivalDiff: i.rival ? i.rival - i.list : null,
          // 下次报价参考
          ref: {
            today: r.today,
            todayDelta: r.today - i.list,
            last: r.last ? { day: d.ymd(r.last.day), price: r.last.price, diff: r.last.diff } : null,
            refPrice: r.ref,
            prev: prev
              ? {
                  day: prev.q.day,
                  price: prev.i.price,
                  diff: prev.i.diff,
                  status: prev.q.status,
                  rival: prev.i.rival || null,
                }
              : null,
          },
        }
      }),
    }
  },

  /* ================= 关联与营业执照 ================= */
  'GET /customers/:id/license'() {
    const d = DB()
    return { license: d.license, relations: d.relations }
  },

  /* ================= 联系人 ================= */
  'GET /customers/:id/contacts'() {
    const d = DB()
    const t = d.touches.find((x) => x.state === '未回复')
    return {
      list: d.contacts.map((c) => ({ name: c.name, role: c.role, phone: c.phone, main: !!c.main, wecom: !!c.wecom })),
      // 企微里还没回复的消息
      unread: t ? { text: t.text, day: t.day, time: t.time } : null,
    }
  },

  /* ================= 添加跟进 / 拜访记录 ================= */
  /* 表单的选项和预填。从任务、约定的下一步、订单、规格、通话进入时，分别带 task / plan / order / cat / way + who */
  'GET /customers/:id/follow-form'({ query }) {
    const d = DB()
    const tasks = pendingTasks()
    const overCats = Array.from(d.hist('cat').values())
      .filter((h) => h.over > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6)
      .map((h) => h.name)
    const cats = Array.from(new Set((query.cat ? [query.cat] : []).concat(overCats)))
    const defaults = {
      kind: '跟进',
      way: query.way || '电话',
      who: [query.who || d.contacts[0].name],
      text: query.order ? '关于订单 ' + query.order + '：' : '',
      cats: query.cat ? [query.cat] : [],
      tasks: query.task && tasks.some((t) => t.id === query.task) ? [query.task] : [],
    }
    if (query.plan) {
      const f = d.state.follows.find((x) => x.id === query.plan)
      if (f && f.next) {
        if (/上门/.test(f.next.text)) defaults.kind = '拜访'
        if (f.cats) defaults.cats = f.cats.filter((c) => cats.includes(c))
        defaults.text = '上次约定「' + f.next.text + '」：'
        const who = d.contacts.find((c) => (f.who || '').startsWith(c.name))
        if (who && !query.who) defaults.who = [who.name]
      }
    }
    return {
      today: d.ymd(d.TODAY),
      ways: WAYS,
      feedback: FEEDBACK,
      results: RESULTS,
      phrases: PHRASES,
      contacts: d.contacts.map((c) => c.name),
      cats,
      tasks: tasks.map(taskDto),
      nextOptions: [
        ['明天', 1],
        ['3 天后', 3],
        ['7 天后', 7],
        ['14 天后', 14],
      ].map(([label, n]) => ({ label, day: d.ymd(d.TODAY + n * d.DAY) })),
      defaults,
    }
  },

  /* 上门拜访签到：真实接口收经纬度，返回离客户地址多远 */
  'POST /customers/:id/checkin'() {
    const d = DB()
    return { distance: 120, address: d.license.addr, time: d.ymd(d.TODAY) + ' ' + d.NOW_TIME }
  },

  'POST /customers/:id/follows'({ body }) {
    const d = DB()
    const S = d.state
    const text = String(body.text || '').trim()
    const who = body.who || []
    if (text.length < 5) throw new MockError(400, '请写一下沟通内容，至少 5 个字')
    if (!who.length) throw new MockError(400, '请选择沟通对象')
    const nextText = String(body.nextText || '').trim()
    if (nextText && !body.nextDay) throw new MockError(400, '写了下一步，请选一个日期')
    const closed = S.tasks.filter((t) => (body.tasks || []).includes(t.id) && t.status !== '已完成')
    const time = nowTime()
    const today = d.ymd(d.TODAY)
    closed.forEach((t) => Object.assign(t, { status: '已完成', doneAt: today, doneTime: time }))
    S.follows.forEach((f) => delete f.isNew)
    const visit = body.kind === '拜访'
    const f = {
      id: 'N' + Date.now(),
      day: today,
      time,
      kind: visit ? '拜访' : '跟进',
      way: visit ? '上门拜访' : body.way || '电话',
      by: d.customer.owner,
      who: who
        .map((n) => {
          const c = d.contacts.find((x) => x.name === n)
          return c ? n + ' · ' + c.role.split(' · ')[0] : n
        })
        .join('、'),
      dur: visit ? '停留 35 分钟' : '',
      loc: visit ? d.license.addr : '',
      text,
      tags: (body.tags || []).slice(),
      result: body.result || '',
      next: body.nextDay ? { day: body.nextDay, text: nextText || '再次跟进' } : null,
      task: closed.map((t) => t.type).join('、'),
      cats: (body.cats || []).slice(),
      photos: (body.photos || []).slice(),
      isNew: true,
    }
    S.follows.unshift(f)
    return { id: f.id, closedTasks: closed.length }
  },

  /* ================= 申请标签复核 ================= */
  'GET /customers/:id/tag-reviews'() {
    const d = DB()
    return {
      tags: d.customer.tags.map((t) => ({
        dim: t.dim,
        text: t.t,
        options: TAG_OPTIONS[t.dim].filter((v) => v !== t.t),
      })),
      pending: d.state.reviews
        .filter((r) => r.kind === '标签复核' && r.status === '待审核')
        .map((r) => ({ id: r.id, day: r.day, time: r.time, title: r.title, text: r.text, auditor: r.auditor })),
    }
  },

  'POST /customers/:id/tag-reviews'({ body }) {
    const d = DB()
    const cur = d.customer.tags.find((t) => t.dim === body.dim)
    const text = String(body.text || '').trim()
    if (!cur) throw new MockError(400, '请先选择哪个标签不准')
    if (!body.to) throw new MockError(400, '请选择你认为正确的标签')
    if (text.length < 5) throw new MockError(400, '请写一下理由，至少 5 个字')
    const r = {
      id: 'R' + Date.now(),
      day: d.ymd(d.TODAY),
      time: nowTime(),
      kind: '标签复核',
      title: `「${cur.t}」申请改为「${body.to}」`,
      by: d.customer.owner,
      text,
      status: '待审核',
      auditor: AUDITOR,
    }
    d.state.reviews.unshift(r)
    return { id: r.id, auditor: AUDITOR.split(' · ')[0] }
  },

  'DELETE /customers/:id/tag-reviews/:rid'({ params }) {
    const S = DB().state
    S.reviews = S.reviews.filter((r) => r.id !== params.rid)
    return null
  },

  /* 图片上传：演示时直接把本地路径当成地址返回 */
  'POST /files'({ body }) {
    return { url: body.path }
  },
}
