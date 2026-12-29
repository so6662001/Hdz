/* 模拟数据库：演示客户的全部数据。
 * 成交明细由固定种子生成，指标、清单、往来账、应收、时间轴都从这一份明细算出来，口径前后一致。
 * 日期在库里一律用 UTC 零点的时间戳；接口返回前由 handlers.js 转成 YYYY-MM-DD。
 * 整个库放在 createDb() 里，只有模拟后端被用到时才生成。 */
import { num } from '../utils/format'

export function createDb() {
  const DAY = 864e5
  const D = (s) => {
    const a = s.split('-').map(Number)
    return Date.UTC(a[0], a[1] - 1, a[2])
  }
  const TODAY = D('2026-12-28')
  const NOW_TIME = '10:30'
  // 近 12 月 = 含本月在内的 12 个自然月，全站「近12月 / 近1年」都用这一个起点
  const START = (() => {
    const t = new Date(TODAY)
    return Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 11, 1)
  })()
  const pad = (n, w = 2) => String(n).padStart(w, '0')
  const ymd = (t) => {
    const x = new Date(t)
    return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate())
  }
  const r2 = (v) => Math.round(v * 100) / 100
  const r3 = (v) => Math.round(v * 1000) / 1000

  let seed = 20261228
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }

  /* ---------- 客户档案 ---------- */
  const customer = {
    id: 'C10086',
    name: '北京晟远通达商贸有限公司',
    short: '晟远通达',
    avatar: '晟',
    type: '贸易商',
    industry: '钢材贸易',
    region: '北京',
    district: '北京 · 通州',
    level: 'A',
    owner: '陈雨桐',
    prevOwner: '王海涛',
    state: '断单预警',
    tags: [
      { t: 'A级', tone: 'solid', dim: '价值等级' },
      { t: '高走量流水型', tone: '', dim: '经营类型' },
      { t: '高频波动', tone: '', dim: '采购节奏' },
      { t: '流失 高', tone: 'bad', dim: '流失风险' },
      { t: '一级', tone: '', dim: '客户层级' },
    ],
    bind: [
      { name: '货袋子', on: true, note: '小程序已注册，2026-03-02 扫码绑定' },
      { name: '企微', on: true, note: '已加采购、财务 2 位联系人' },
      { name: 'CRM', on: true, note: '档案已同步' },
    ],
    creditLimit: 500000,
    term: 30,
    potential: 8.6,
    churn: 78,
    signal: '流失预警',
    repurchase: 0.31,
    followRule: 7,
  }
  const contacts = [
    { name: '张建国', role: '采购经理', phone: '138 1095 5420', main: true, wecom: true },
    { name: '李敏', role: '财务', phone: '139 1168 2207', wecom: true },
    { name: '赵德旺', role: '总经理 · 法定代表人', phone: '135 2046 8813' },
  ]

  /* ---------- 成交明细 ---------- */
  // p 基准吨价，m 单吨净利均值，v 单吨净利波动，o 常用产地
  const CATS = {
    镀锌方管: { p: 4350, m: 88, o: ['友发', '正大'] },
    方管: { p: 3900, m: 86, o: ['源泰德润', '利达'] },
    镀锌角钢: { p: 4150, m: 57, o: ['华岐', '正大'] },
    热镀矩管: { p: 4300, m: 14, v: 110, o: ['友发', '君诚'] },
    热镀方管: { p: 4320, m: 28, o: ['友发', '君诚'] },
    镀锌矩管: { p: 4330, m: 60, o: ['正大', '友发'] },
    矩管: { p: 3920, m: 45, o: ['源泰德润', '利达'] },
    热镀圆管: { p: 4280, m: 35, o: ['华岐', '友发'] },
    镀锌槽钢: { p: 4200, m: 50, o: ['华岐', '正大'] },
    焊管: { p: 3800, m: -62, o: ['利达', '京华'] },
    镀锌圆管: { p: 4300, m: 48, o: ['京华', '友发'] },
    镀带矩管: { p: 4250, m: 47, o: ['正大', '君诚'] },
    镀带方管: { p: 4220, m: 118, o: ['正大', '君诚'] },
    镀锌扁钢: { p: 4100, m: 123, o: ['华岐'] },
    螺旋管: { p: 4050, m: 30, o: ['利达'] },
    镀锌H型钢: { p: 4480, m: 96, o: ['华岐'] },
  }
  // 品类, 规格, 材质, 采购周期（天）, 最近一次采购, 每回吨数, 选项 { n 最多几回, lt 最近一回的吨数 }
  const SPECS = [
    ['镀锌方管', '50*50*3.75', 'Q235B', 16, '2026-11-05', 1.3],
    ['镀锌方管', '100*100*1.9', 'Q235B', 12, '2026-11-03', 4.4],
    ['镀锌方管', '40*40*2.5', 'Q235B', 18, '2026-10-30', 2.2],
    ['镀锌方管', '60*60*3.0', 'Q235B', 21, '2026-10-28', 3.0],
    ['镀锌方管', '80*80*3.75', 'Q355B', 25, '2026-11-05', 3.6],
    ['镀锌方管', '30*30*1.7', 'Q195', 30, '2026-10-16', 1.0],
    ['方管', '50*50*3.75', 'Q235B', 14, '2026-11-04', 2.1],
    ['方管', '100*100*3.75', 'Q235B', 11, '2026-11-02', 3.4],
    ['方管', '40*40*2.5', 'Q235B', 16, '2026-11-05', 1.6],
    ['方管', '40*40*2.0', 'Q195', 23, '2026-10-29', 0.3],
    ['方管', '100*100*7.75', 'Q355B', 35, '2026-10-31', 2.1],
    ['方管', '60*60*3.0', 'Q235B', 19, '2026-11-02', 2.6],
    ['方管', '80*80*4.0', 'Q235B', 27, '2026-10-24', 3.2],
    ['镀锌角钢', '50*16.5', 'Q235B', 15, '2026-11-05', 5.8],
    ['镀锌角钢', '40*16', 'Q235B', 20, '2026-10-31', 2.0],
    ['镀锌角钢', '75*30', 'Q235B', 33, '2026-10-20', 3.1],
    ['镀锌角钢', '40*11.5', 'Q235B', 73, '2026-08-05', 2.4],
    ['镀锌角钢', '50*20.5', 'Q235B', 73, '2026-08-08', 2.6],
    ['热镀矩管', '60*80*3.75', 'Q235B', 22, '2026-11-05', 3.5],
    ['热镀矩管', '50*100*3.0', 'Q235B', 17, '2026-11-01', 2.8],
    ['热镀矩管', '40*60*3.75', 'Q235B', 48, '2026-11-05', 2.2],
    ['热镀矩管', '80*120*4.75', 'Q355B', 29, '2026-10-22', 4.0],
    ['热镀方管', '60*60*3.75', 'Q235B', 16, '2026-11-03', 2.1],
    ['热镀方管', '100*100*1.9', 'Q235B', 20, '2026-10-30', 1.9],
    ['热镀方管', '120*120*3.75', 'Q355B', 24, '2026-10-27', 2.4],
    ['热镀方管', '50*50*2.5', 'Q235B', 31, '2026-10-19', 1.4],
    ['镀锌矩管', '50*100*2.5', 'Q235B', 18, '2026-11-04', 2.9],
    ['镀锌矩管', '60*80*3.0', 'Q235B', 26, '2026-10-25', 2.5],
    ['镀锌矩管', '40*80*2.0', 'Q235B', 34, '2026-10-12', 1.7],
    ['镀锌矩管', '40*60*1.7', 'Q195', 61, '2026-10-30', 1.8],
    ['矩管', '60*80*3.0', 'Q235B', 21, '2026-11-02', 3.3],
    ['矩管', '50*100*3.0', 'Q235B', 28, '2026-10-28', 2.7],
    ['矩管', '40*80*2.0', 'Q235B', 72, '2026-08-06', 1.9],
    ['矩管', '100*150*4.75', 'Q355B', 153, '2026-06-03', 4.2],
    ['热镀圆管', '2寸*3.5', 'Q235B', 35, '2026-09-09', 1.7],
    ['热镀圆管', '4寸*3.75', 'Q235B', 50, '2026-09-02', 2.3],
    ['镀锌槽钢', '63*29', 'Q235B', 40, '2026-11-05', 3.4],
    ['镀锌槽钢', '100*40', 'Q235B', 43, '2026-11-05', 3.1],
    ['镀锌槽钢', '80*43', 'Q235B', 55, '2026-09-28', 2.2],
    ['焊管', '1.5寸*2.75', 'Q195', 14, '2026-10-12', 1.2],
    ['焊管', '2寸*3.0', 'Q195', 21, '2026-10-09', 1.6],
    ['焊管', '4寸*3.5', 'Q235B', 30, '2026-10-05', 2.0],
    ['镀锌圆管', '2寸*2.5', 'Q235B', 24, '2026-10-26', 1.8],
    ['镀锌圆管', '1寸*2.0', 'Q195', 36, '2026-10-08', 0.9],
    ['镀锌圆管', '1.5寸*2.0', 'Q195', 70, '2026-10-22', 1.5],
    ['镀带矩管', '40*60*1.5', 'Q195', 36, '2026-12-15', 1.2, { lt: 1.248 }],
    ['镀带矩管', '30*50*1.5', 'Q195', 48, '2026-12-15', 0.9, { lt: 0.9 }],
    ['镀带矩管', '50*100*2.0', 'Q195', 30, '2026-12-15', 0.9, { n: 1, lt: 0.9 }],
    ['镀带方管', '40*40*1.5', 'Q195', 48, '2026-12-12', 0.6, { lt: 0.64 }],
    ['镀带方管', '50*50*2.0', 'Q195', 60, '2026-09-10', 0.8],
    ['镀锌扁钢', '40*4', 'Q235B', 39, '2026-12-12', 0.6, { lt: 0.64 }],
    ['镀锌扁钢', '50*5', 'Q235B', 45, '2026-09-01', 0.7],
    ['螺旋管', '219*6', 'Q235B', 90, '2026-09-20', 3.6],
    ['镀锌H型钢', '200*100', 'Q235B', 30, '2026-07-24', 0.9, { n: 1 }],
  ]

  // 挂牌价：当天对外报价牌上的吨价，按品类给。成交价在它下方浮动，价差 = 成交价 − 挂牌价
  const LIST_UP = 40
  const listPrice = (cat, day) =>
    Math.round((CATS[cat].p * (1 + 0.035 * Math.sin(((day - START) / DAY / 365) * 6.283 + 1))) / 10) * 10 + LIST_UP

  const lines = []
  SPECS.forEach(([cat, spec, mat, cyc, last, t, opt = {}]) => {
    const C = CATS[cat]
    const L = D(last)
    for (let k = 0; k < (opt.n || 999); k++) {
      let day = L - k * cyc * DAY
      if (k > 0) day += Math.round((rnd() - 0.5) * cyc * 0.3) * DAY
      if (day < START) break
      const tons = k === 0 && opt.lt ? opt.lt : r3(t * (0.65 + rnd() * 0.8))
      const doy = (day - START) / DAY
      const price =
        Math.round((C.p * (1 + 0.035 * Math.sin((doy / 365) * 6.283 + 1) + (rnd() - 0.5) * 0.016)) / 10) * 10
      const ppt = r2(C.m + (rnd() - 0.5) * 2 * (C.v || 60))
      lines.push({
        day,
        cat,
        spec,
        mat,
        origin: C.o[rnd() < 0.72 ? 0 : C.o.length - 1],
        tons,
        price,
        list: listPrice(cat, day),
        diff: price - listPrice(cat, day),
        amount: r2(tons * price),
        ppt,
        profit: r2(tons * ppt),
      })
    }
  })
  // 同一天内按品类拼音、规格排序。顺序写死而不用 localeCompare：各端 JS 引擎的排序规则不一致，会导致生成的单据不同
  const CAT_ORDER = [
    '镀带方管',
    '镀带矩管',
    '镀锌扁钢',
    '镀锌槽钢',
    '镀锌方管',
    '镀锌角钢',
    '镀锌矩管',
    '镀锌圆管',
    '镀锌H型钢',
    '方管',
    '焊管',
    '矩管',
    '螺旋管',
    '热镀方管',
    '热镀矩管',
    '热镀圆管',
  ]
  const rank = (c) => CAT_ORDER.indexOf(c)
  lines.sort((a, b) => a.day - b.day || rank(a.cat) - rank(b.cat) || (a.spec < b.spec ? -1 : a.spec > b.spec ? 1 : 0))

  /* ---------- 销售订单：同一天的明细每 3 行合成一张单 ---------- */
  const PLATES = ['京A·6F218', '京Q·83K27', '冀R·5D906', '津C·K7315', '冀B·29T61']
  const REASSIGN = D('2026-11-23')
  const orders = []
  const byDay = new Map()
  lines.forEach((l) => {
    if (!byDay.has(l.day)) byDay.set(l.day, [])
    byDay.get(l.day).push(l)
  })
  byDay.forEach((ls, day) => {
    const key = ymd(day).slice(2).replace(/-/g, '')
    for (let i = 0; i < ls.length; i += 3) {
      const part = ls.slice(i, i + 3)
      const a = rnd(),
        b = rnd(),
        c = rnd()
      const type = a < 0.8 ? '现货订单' : a < 0.95 ? '直发订单' : '临调订单'
      const settle = b < 0.6 ? '欠款' : b < 0.85 ? '电汇' : b < 0.95 ? '现金' : '承兑'
      const tons = r3(part.reduce((s, l) => s + l.tons, 0))
      const pkgs = Math.max(1, Math.round(tons / 0.155))
      const o = {
        id: 'XS' + key + pad(i / 3 + 1, 4),
        intent: 'YX' + key,
        date: day,
        type,
        settle,
        status: '已完成',
        audit: '已审',
        stock: type === '现货订单' ? '已出库' : type === '直发订单' ? '已直发' : '已临调',
        prints: c < 0.7 ? 1 : 2,
        invoice: rnd() < 0.9 ? '增值税专用发票' : '增值税普通发票',
        due: day + (type === '直发订单' ? DAY : 0),
        plate: PLATES[Math.floor(rnd() * PLATES.length)],
        rep: day >= REASSIGN ? customer.owner : customer.prevOwner,
        lines: part,
        tons,
        pkgs,
        qty: pkgs * 2,
        amount: r2(part.reduce((s, l) => s + l.amount, 0)),
        profit: r2(part.reduce((s, l) => s + l.profit, 0)),
      }
      part.forEach((l) => (l.order = o))
      orders.push(o)
    }
  })
  const onDay = (s) => orders.filter((o) => o.date === D(s))

  // 12 月仅有的两张小单
  Object.assign(onDay('2026-12-12')[0], {
    type: '现货订单',
    settle: '现金',
    stock: '已出库',
    prints: 1,
    invoice: '增值税专用发票',
    due: D('2026-12-12'),
    pkgs: 8,
    qty: 16,
    rep: customer.owner,
  })
  Object.assign(onDay('2026-12-15')[0], {
    type: '直发订单',
    settle: '电汇',
    status: '执行中',
    stock: '未入库',
    prints: 0,
    invoice: '增值税专用发票',
    due: D('2026-12-16'),
    pkgs: 20,
    qty: 40,
    rep: customer.owner,
  })
  orders
    .filter((o) => o.date > D('2026-11-05') && o.date < D('2026-12-01'))
    .forEach((o) => Object.assign(o, { settle: '现金', type: '现货订单', stock: '已出库' }))
  // 11-05 是最后一次大批量采购：前三张按欠款结算，其中两张至今未结清
  onDay('2026-11-05').forEach((o, i) => {
    if (i < 3) o.settle = '欠款'
  })

  orders.forEach((o) => {
    if (o.settle === '欠款') {
      o.term = customer.term
      o.payDue = o.date + o.term * DAY
      o.paidAt = o.payDue + Math.round((rnd() - 0.55) * 12) * DAY
      if (o.paidAt > TODAY) o.paidAt = null
    } else {
      o.term = 0
      o.payDue = o.status === '执行中' ? null : o.date
      o.paidAt = o.date
    }
    o.paid = o.paidAt != null ? o.amount : 0
  })
  onDay('2026-11-05').forEach((o, i) => {
    if (i < 2) Object.assign(o, { paidAt: null, paid: 0 })
    if (i === 1) Object.assign(o, { paid: 10000, partAt: D('2026-12-08') })
    if (i === 2) o.paidAt = D('2026-12-04')
  })
  orders.forEach((o) => {
    o.rest = r2(o.amount - o.paid)
    o.lateDays = o.status === '执行中' && o.due < TODAY ? Math.round((TODAY - o.due) / DAY) : 0
    o.overdue = o.rest > 0 && o.payDue && o.payDue < TODAY ? Math.round((TODAY - o.payDue) / DAY) : 0
  })
  orders.sort((a, b) => b.date - a.date || (a.id < b.id ? 1 : -1))

  /* ---------- 往来账 ---------- */
  const ledger = []
  let skSeq = 0
  const sk = (day) => 'SK' + ymd(day).slice(2).replace(/-/g, '') + pad((++skSeq % 90) + 10, 3)
  orders.forEach((o) => {
    const memo = o.type + ' · ' + o.tons.toFixed(3) + ' 吨'
    if (o.status === '已完成')
      ledger.push({ day: o.date, ord: 0, kind: '销售出库', no: o.id, memo, debit: o.amount, credit: 0 })
    if (o.settle !== '欠款')
      ledger.push({
        day: o.date,
        ord: 1,
        kind: o.status === '执行中' ? '预收货款' : '收款',
        no: sk(o.date),
        memo: o.settle + ' · 对应 ' + o.id,
        debit: 0,
        credit: o.amount,
      })
    else {
      if (o.partAt)
        ledger.push({
          day: o.partAt,
          ord: 1,
          kind: '收款',
          no: sk(o.partAt),
          memo: '电汇 · 部分回款 · 对应 ' + o.id,
          debit: 0,
          credit: o.paid,
        })
      if (o.paidAt)
        ledger.push({
          day: o.paidAt,
          ord: 1,
          kind: '收款',
          no: sk(o.paidAt),
          memo: '电汇 · 对应 ' + o.id,
          debit: 0,
          credit: o.amount,
        })
    }
  })
  ledger.sort((a, b) => a.day - b.day || a.ord - b.ord)
  let bal = 0
  ledger.forEach((e) => {
    bal = r2(bal + e.debit - e.credit)
    e.balance = bal
  })

  /* ---------- 统计 ---------- */
  const DIMS = {
    cat: { name: '品类', key: (l) => l.cat, label: (l) => l.cat },
    spec: {
      name: '规格',
      key: (l) => l.cat + '|' + l.spec + '|' + l.mat,
      label: (l) => l.cat + ' ' + l.spec,
      sub: (l) => l.mat,
    },
    mat: { name: '材质', key: (l) => l.mat, label: (l) => l.mat },
    origin: { name: '产地', key: (l) => l.origin, label: (l) => l.origin },
  }
  const histCache = {}
  // 各维度的采购历史（近 12 个月全部记录）：去重下单日、周期、上次、下次预计
  function hist(dim) {
    if (histCache[dim]) return histCache[dim]
    const m = new Map()
    lines.forEach((l) => {
      const k = DIMS[dim].key(l)
      if (!m.has(k))
        m.set(k, {
          key: k,
          name: DIMS[dim].label(l),
          sub: DIMS[dim].sub ? DIMS[dim].sub(l) : '',
          cat: l.cat,
          days: new Set(),
          tons: 0,
          amount: 0,
          profit: 0,
          cnt: 0,
        })
      const h = m.get(k)
      h.days.add(l.day)
      h.tons += l.tons
      h.amount += l.amount
      h.profit += l.profit
      h.cnt++
    })
    m.forEach((h) => {
      const ds = Array.from(h.days).sort((a, b) => a - b)
      h.buys = ds.length
      h.first = ds[0]
      h.last = ds[ds.length - 1]
      h.cycle = ds.length >= 2 ? Math.max(1, Math.round((h.last - h.first) / DAY / (ds.length - 1))) : null
      h.freq = h.cycle == null ? '仅一次' : h.cycle <= 14 ? '高频' : h.cycle <= 40 ? '中频' : '低频'
      h.next = h.cycle == null ? null : h.last + h.cycle * DAY
      h.over = h.next == null ? null : Math.round((TODAY - h.next) / DAY)
      h.silent = Math.round((TODAY - h.last) / DAY)
      h.ppt = h.tons ? h.profit / h.tons : 0
    })
    return (histCache[dim] = m)
  }
  const sum = (ls) => {
    const s = { tons: 0, amount: 0, profit: 0, lines: ls.length, orders: new Set(), days: new Set(), credit: 0 }
    ls.forEach((l) => {
      s.tons += l.tons
      s.amount += l.amount
      s.profit += l.profit
      s.orders.add(l.order.id)
      s.days.add(l.day)
      if (l.order.settle === '欠款') s.credit += l.amount
    })
    s.orders = s.orders.size
    const ds = Array.from(s.days).sort((a, b) => a - b)
    s.days = ds.length
    s.first = ds[0]
    s.last = ds[ds.length - 1]
    s.gap = ds.length >= 2 ? Math.max(1, Math.round((s.last - s.first) / DAY / (ds.length - 1))) : null
    s.ppt = s.tons ? s.profit / s.tons : null
    s.term = s.amount ? Math.round((s.credit / s.amount) * customer.term) : null
    return s
  }
  const inRange = (a, b) => lines.filter((l) => l.day >= a && l.day <= b)
  function group(ls, dim) {
    const H = hist(dim)
    const m = new Map()
    const tot = sum(ls)
    ls.forEach((l) => {
      const k = DIMS[dim].key(l)
      if (!m.has(k))
        m.set(k, { h: H.get(k), key: k, name: H.get(k).name, sub: H.get(k).sub, tons: 0, amount: 0, profit: 0, cnt: 0 })
      const g = m.get(k)
      g.tons += l.tons
      g.amount += l.amount
      g.profit += l.profit
      g.cnt++
    })
    const rows = Array.from(m.values())
    rows.forEach((g) => {
      g.wAmount = tot.amount ? g.amount / tot.amount : 0
      g.wTons = tot.tons ? g.tons / tot.tons : 0
      g.ppt = g.tons ? g.profit / g.tons : 0
    })
    return rows.sort((a, b) => b.amount - a.amount)
  }
  function trend(a, b) {
    const span = Math.round((b - a) / DAY) + 1
    const out = []
    const md = (t) => ymd(t).slice(5)
    if (span <= 14) for (let t = a; t <= b; t += DAY) out.push({ a: t, b: t, label: md(t), tip: ymd(t) })
    else if (span <= 100)
      for (let t = a; t <= b; t += 7 * DAY)
        out.push({ a: t, b: Math.min(b, t + 6 * DAY), label: md(t), tip: md(t) + ' ~ ' + md(Math.min(b, t + 6 * DAY)) })
    else {
      let x = new Date(a)
      let y = x.getUTCFullYear(),
        m = x.getUTCMonth()
      for (;;) {
        const s = Math.max(a, Date.UTC(y, m, 1)),
          e = Math.min(b, Date.UTC(y, m + 1, 0))
        if (s > b) break
        out.push({
          a: s,
          b: e,
          label: m + 1 + '月',
          tip:
            y +
            ' 年 ' +
            (m + 1) +
            ' 月' +
            (s > Date.UTC(y, m, 1) || e < Date.UTC(y, m + 1, 0) ? '（' + md(s) + ' ~ ' + md(e) + '）' : ''),
        })
        m++
        if (m > 11) {
          m = 0
          y++
        }
      }
    }
    out.forEach((k) => {
      const s = sum(inRange(k.a, k.b))
      k.tons = s.tons
      k.amount = s.amount
      k.profit = s.profit
      k.ppt = s.ppt
    })
    return out
  }

  const RANGES = [
    { id: 'w', name: '本周' },
    { id: 'm', name: '本月' },
    { id: 'm3', name: '近3月' },
    { id: 'm6', name: '近6月' },
    { id: 'y', name: '近1年' },
    { id: 'c', name: '自定义' },
  ]
  function rangeOf(id, custom) {
    const t = new Date(TODAY)
    // 近 N 月 = 含本月在内的 N 个自然月，趋势图按月分组时不会出现只有几天的残月
    const first = (mon) => Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - mon + 1, 1)
    if (id === 'w') return [TODAY - ((t.getUTCDay() + 6) % 7) * DAY, TODAY]
    if (id === 'm') return [Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1), TODAY]
    if (id === 'm3') return [first(3), TODAY]
    if (id === 'm6') return [first(6), TODAY]
    if (id === 'y') return [START, TODAY]
    return [Math.min(custom.a, custom.b), Math.max(custom.a, custom.b)]
  }

  /* ---------- 基本信息页的汇总 ---------- */
  function base() {
    const all = sum(lines)
    const last = orders[0]
    const open = orders.filter((o) => o.rest > 0 && o.settle === '欠款')
    const ar = r2(open.reduce((s, o) => s + o.rest, 0))
    const pre = r2(orders.filter((o) => o.status === '执行中' && o.paid > 0).reduce((s, o) => s + o.paid, 0))
    const ordered = r2(orders.filter((o) => o.status === '执行中').reduce((s, o) => s + o.amount, 0))
    const od = open.filter((o) => o.overdue > 0)
    return {
      gap: Math.round((TODAY - last.date) / DAY),
      cycle: all.gap,
      lastDay: last.date,
      tons: all.tons,
      profit: all.profit,
      amount: all.amount,
      ar,
      pre,
      total: r2(ar - pre),
      ordered,
      overdueDays: od.length ? Math.max(...od.map((o) => o.overdue)) : 0,
      overdueAmt: r2(od.reduce((s, o) => s + o.rest, 0)),
      overdueCnt: od.length,
      open,
      creditShare: all.credit / all.amount,
      term: customer.term,
      limit: customer.creditLimit,
      left: r2(customer.creditLimit - ar),
    }
  }

  /* ---------- 询报价 ---------- */
  // price 报价，deal 成交价，expect 客户期望价，rival 友商报价；挂牌价和价差在下面统一补
  const ordItems = (o) =>
    o.lines.map((l, i) => ({
      name: l.cat + ' ' + l.spec,
      mat: l.mat,
      tons: l.tons,
      bump: [10, 0, 20][i % 3],
      deal: l.price,
      dealDay: l.day,
      dealList: l.list,
    }))
  const o1215 = onDay('2026-12-15')[0],
    o1212 = onDay('2026-12-12')[0],
    o1105 = onDay('2026-11-05').slice(-1)[0]
  const inquiries = [
    {
      id: 'XJ2612270001',
      day: '2026-12-27',
      time: '17:42',
      src: '企微',
      who: '张建国',
      by: '陈雨桐',
      status: '待报价',
      items: [{ name: '镀锌方管 50*50*3.75', mat: 'Q235B', tons: 30, price: null, expect: 4420 }],
      note: '客户期望价 4,420 元/吨，问周一能否做到',
    },
    {
      id: 'XJ2612220003',
      day: '2026-12-22',
      time: '10:12',
      src: '货袋子小程序',
      who: '张建国',
      by: '陈雨桐',
      status: '未成交',
      items: [{ name: '镀锌方管 50*50*3.75', mat: 'Q235B', tons: 30, price: 4460, rival: 4420 }],
      note: '友商报 4,420 元/吨，并给 30 天账期',
    },
    {
      id: 'XJ2612100002',
      day: '2026-12-10',
      time: '16:05',
      src: '货袋子小程序',
      who: '张建国',
      by: '陈雨桐',
      status: '已成交',
      items: ordItems(o1215),
      order: o1215.id,
      note: '上门后按约定发的报价，客户当天确认',
    },
    {
      id: 'XJ2612080001',
      day: '2026-12-08',
      time: '09:40',
      src: '电话',
      who: '张建国',
      by: '陈雨桐',
      status: '已成交',
      items: ordItems(o1212),
      order: o1212.id,
      note: '门市补货，现款自提',
    },
    {
      id: 'XJ2611280002',
      day: '2026-11-28',
      time: '14:20',
      src: '企微',
      who: '张建国',
      by: '陈雨桐',
      status: '未成交',
      items: [{ name: '方管 50*50*3.75', mat: 'Q235B', tons: 20, price: 3970 }],
      note: '客户称近期货够用，暂不需要',
    },
    {
      id: 'XJ2611120001',
      day: '2026-11-12',
      time: '11:30',
      src: '电话',
      who: '张建国',
      by: '王海涛',
      status: '未成交',
      items: [
        { name: '镀锌角钢 50*16.5', mat: 'Q235B', tons: 12, price: 4180 },
        { name: '镀锌方管 100*100*1.9', mat: 'Q235B', tons: 8, price: 4360 },
      ],
      note: '报价后没有再跟进，报价单过期',
    },
    {
      id: 'XJ2611030004',
      day: '2026-11-03',
      time: '15:18',
      src: '货袋子小程序',
      who: '张建国',
      by: '王海涛',
      status: '已成交',
      items: ordItems(o1105),
      order: o1105.id,
      note: '',
    },
  ]
  inquiries.forEach((q) => {
    q.items.forEach((i) => {
      const at = i.name.indexOf(' ')
      i.cat = i.name.slice(0, at)
      i.spec = i.name.slice(at + 1)
      i.list = listPrice(i.cat, D(q.day))
      // 成交的单子：报价比成交价略高或持平，但不会高过挂牌
      if (i.deal) i.price = Math.min(i.deal + i.bump, Math.max(i.list, i.deal))
      i.diff = i.price ? i.price - i.list : null
      i.dealDiff = i.deal ? i.deal - i.dealList : null
    })
    q.tons = r3(q.items.reduce((s, i) => s + i.tons, 0))
    q.amount = q.items.every((i) => i.price) ? r2(q.items.reduce((s, i) => s + i.tons * i.price, 0)) : null
  })

  // 下次报价的参考：今日挂牌价 + 该规格上一次成交的价差
  function quoteRef(cat, spec, mat) {
    const today = listPrice(cat, TODAY)
    let last = null
    for (let i = lines.length - 1; i >= 0 && !last; i--)
      if (lines[i].cat === cat && lines[i].spec === spec && lines[i].mat === mat) last = lines[i]
    return { today, last, ref: last ? today + last.diff : null }
  }

  /* ---------- 互动 ---------- */
  const touches = [
    {
      day: '2026-12-27',
      time: '17:42',
      ch: '企微',
      title: '客户发来消息',
      text: '张建国：镀锌方管 50*50*3.75 周一什么价？能到 4420 吗',
      state: '未回复',
    },
    {
      day: '2026-12-26',
      time: '08:15',
      ch: '货袋子',
      title: '浏览行情海报',
      text: '打开《12-26 镀锌管早报》，停留 2 分 10 秒，点了「镀锌方管现货资源」',
    },
    {
      day: '2026-12-22',
      time: '10:05',
      ch: '货袋子',
      title: '小程序询价',
      text: '提交询价：镀锌方管 50*50*3.75，30 吨',
    },
    {
      day: '2026-12-19',
      time: '14:30',
      ch: '企微',
      title: '查看报价单',
      text: '打开了你发的《12 月第 3 周报价单》，停留 48 秒',
    },
    {
      day: '2026-12-09',
      time: '09:20',
      ch: '货袋子',
      title: '浏览现货资源',
      text: '查看镀带矩管、镀带方管共 6 个规格',
    },
  ]

  /* ---------- 跟进任务 ---------- */
  const tasks = [
    {
      id: 'T1',
      type: '流失挽回',
      src: 'AI 经营派发',
      text: '主力品类断购已超 1 个采购周期，带镀锌方管、方管报价上门，确认是否转到别家',
      from: '2026-12-16',
      due: '2026-12-23',
      status: '待跟进',
    },
    {
      id: 'T2',
      type: '逾期催收',
      src: 'AI 经营派发',
      text: '11-05 两笔欠款已逾期，跟进「月底前先回 2 万」的承诺是否到账',
      from: '2026-12-21',
      due: '2026-12-28',
      status: '待跟进',
    },
    {
      id: 'T3',
      type: '交付跟进',
      src: '主管派发',
      text: '直发订单 ' + o1215.id + ' 已超预交期，跟钢厂确认发车时间并回复客户',
      from: '2026-12-24',
      due: '2026-12-29',
      status: '待跟进',
    },
    {
      id: 'T0',
      type: '报价跟进',
      src: 'AI 经营派发',
      text: '12-22 询价镀锌方管 30 吨未成交，确认友商价格与账期',
      from: '2026-12-23',
      due: '2026-12-30',
      status: '已完成',
      doneAt: '2026-12-24',
      doneTime: '16:26',
    },
    {
      id: 'T9',
      type: '改派承接',
      src: '主管派发',
      text: '原销售低效且客户高潜，改派高能力销售承接',
      from: '2026-11-23',
      due: '2026-11-30',
      status: '已完成',
      doneAt: '2026-11-25',
      doneTime: '10:24',
    },
  ]

  /* ---------- 跟进 / 拜访记录 ---------- */
  const follows = [
    {
      id: 'F9',
      day: '2026-12-24',
      time: '16:20',
      kind: '跟进',
      way: '电话',
      by: '陈雨桐',
      who: '张建国 · 采购经理',
      dur: '通话 6 分钟',
      text:
        '客户主动问直发订单 ' +
        o1215.id +
        ' 的到货时间（预交 12-16，已超期）。已和钢厂确认 12-29 发车，并向客户致歉。顺带确认 12-22 镀锌方管报价没成的原因：友商报 4,420 元/吨，还给 30 天账期。客户表示如果我们能到 4,430 并保持账期，可以先切回 30 吨试单。',
      tags: ['价格敏感', '竞品在供', '交付有抱怨'],
      result: '有意向',
      next: { day: '2026-12-30', text: '上门拜访，带镀锌方管、方管最新报价和账期方案' },
      task: '报价跟进',
      cats: ['镀锌方管'],
    },
    {
      id: 'F8',
      day: '2026-12-18',
      time: '11:05',
      kind: '跟进',
      way: '企微',
      by: '陈雨桐',
      who: '李敏 · 财务',
      text: '提醒 11-05 两笔欠款已逾期。财务回复：老板出差，月底前先安排 2 万，余款 1 月 10 日前结清。聊天记录已截图留存。',
      tags: ['承诺回款'],
      result: '承诺回款',
      next: { day: '2026-12-28', text: '确认 2 万是否到账' },
      photos: ['聊天截图'],
    },
    {
      id: 'F7',
      day: '2026-12-10',
      time: '15:30',
      kind: '跟进',
      way: '企微',
      by: '陈雨桐',
      who: '张建国 · 采购经理',
      text: '按上门时的约定发了镀带矩管、镀带方管报价单。客户当天在货袋子小程序提交了询价，价格认可，走直发。',
      tags: ['小单恢复'],
      result: '已报价',
      cats: ['镀带矩管', '镀带方管'],
    },
    {
      id: 'F6',
      day: '2026-12-03',
      time: '14:10',
      kind: '拜访',
      way: '上门拜访',
      by: '陈雨桐',
      who: '张建国 · 采购经理、赵德旺 · 总经理',
      dur: '停留 52 分钟',
      loc: '北京市通州区张家湾镇 · 京东南钢材市场 B 区 12 号',
      photos: ['门头', '仓库现场', '友商货签'],
      text: '见到采购张经理和赵总。仓库里有友商的镀锌方管约 60 吨，货签显示 11 月中旬到货。客户反馈：11 月起友商每吨低 30–40 元，并且送货到库；我们 10 月有两次到货比约定晚了一天。我方优势是规格全、直发快。约定先从镀带管小单恢复合作，价格合适再谈主力规格。',
      tags: ['竞品在供', '价格敏感', '交付有抱怨'],
      result: '小单恢复',
      next: { day: '2026-12-10', text: '发镀带矩管、镀带方管报价' },
      cats: ['镀锌方管', '方管', '镀带矩管'],
    },
    {
      id: 'F5',
      day: '2026-11-25',
      time: '10:20',
      kind: '跟进',
      way: '电话',
      by: '陈雨桐',
      who: '张建国 · 采购经理',
      dur: '通话 4 分钟',
      text: '接手后第一次联系，说明后续由我对接。客户态度客气，但表示「最近货够用」。约了 12 月初上门。',
      tags: ['首次联系'],
      result: '约定拜访',
      next: { day: '2026-12-03', text: '上门拜访' },
      task: '改派承接',
    },
    {
      id: 'F4',
      day: '2026-10-20',
      time: '16:45',
      kind: '跟进',
      way: '电话',
      by: '王海涛',
      who: '张建国 · 采购经理',
      dur: '通话 2 分钟',
      text: '例行回访，客户说一切正常。',
      tags: [],
      result: '无明确结论',
    },
    {
      id: 'F3',
      day: '2026-08-12',
      time: '10:30',
      kind: '跟进',
      way: '客户到访',
      by: '王海涛',
      who: '张建国 · 采购经理',
      text: '张经理来公司对账并看货，顺便问了镀锌槽钢的到货周期。',
      tags: [],
      result: '对账完成',
      cats: ['镀锌槽钢'],
    },
    {
      id: 'F2',
      day: '2026-06-03',
      time: '15:00',
      kind: '拜访',
      way: '上门拜访',
      by: '王海涛',
      who: '张建国 · 采购经理',
      dur: '停留 20 分钟',
      loc: '北京市通州区张家湾镇 · 京东南钢材市场 B 区 12 号',
      text: '送样品册，和张经理简单沟通，没有见到老板。',
      tags: [],
      result: '无明确结论',
    },
    {
      id: 'F1',
      day: '2026-03-10',
      time: '11:00',
      kind: '跟进',
      way: '电话',
      by: '王海涛',
      who: '张建国 · 采购经理',
      dur: '通话 3 分钟',
      text: '春节后回访，确认开工时间和 3 月用量。',
      tags: [],
      result: '需求确认',
    },
  ]

  /* ---------- 跟进 / 复核 ---------- */
  const reviews = [
    {
      id: 'R3',
      day: '2026-12-20',
      time: '10:40',
      kind: '标签复核',
      title: '「流失 高」申请改为「流失 潜在」',
      by: '陈雨桐',
      text: '客户 12 月仍有 2 单，并且明确表示价格到位可以把镀锌方管切回来，建议下调流失风险。',
      status: '待审核',
      auditor: '刘志强 · 销售总监',
    },
    {
      id: 'R2',
      day: '2026-12-05',
      time: '18:30',
      kind: '跟进复核',
      title: '主管复核 12-03 上门拜访记录',
      by: '刘志强',
      text: '信息扎实。下次带上账期方案，争取镀锌方管 30 吨试单；交付晚到的问题让内勤出一份改进说明一起带过去。',
      status: '已复核',
      auditor: '刘志强 · 销售总监',
    },
    {
      id: 'R1',
      day: '2026-11-26',
      time: '09:15',
      kind: '标签复核',
      title: '客户类型「用料企业」申请改为「贸易商」',
      by: '陈雨桐',
      text: '电话确认客户是二级批发，有门市和仓库，不是终端用料。',
      status: '已通过',
      auditor: '刘志强 · 销售总监',
    },
  ]

  /* ---------- 系统变更 ---------- */
  const changes = [
    {
      day: '2026-11-23',
      time: '09:00',
      title: '归属销售变更',
      text: '王海涛 → 陈雨桐。原因：原销售低效且客户高潜，改派高能力销售承接。',
      by: '刘志强',
    },
    {
      day: '2026-11-18',
      time: '02:00',
      title: 'AI 经营标签更新',
      text: '流失风险「潜在」→「高」；采购节奏「高频稳定」→「高频波动」。依据：11 个主力品类超过 1 个采购周期没有采购。',
      by: 'AI 经营',
    },
    {
      day: '2026-09-15',
      time: '02:00',
      title: '价值等级变更',
      text: 'B 级 → A 级。依据：近 6 个月采购量进入全部客户前 10%。',
      by: 'AI 经营',
    },
    {
      day: '2026-03-02',
      time: '10:12',
      title: '绑定货袋子小程序',
      text: '采购张建国扫行情海报上的码注册，手机号与档案一致，自动绑定。',
      by: '系统',
    },
  ]

  /* ---------- 关联与营业执照 ---------- */
  const license = {
    name: customer.name,
    code: '91110112MA01C7X25K',
    legal: '赵德旺',
    capital: '500 万元人民币',
    founded: '2016-05-18',
    term: '2016-05-18 至 2046-05-17',
    kind: '有限责任公司（自然人投资或控股）',
    office: '北京市通州区市场监督管理局',
    addr: '北京市通州区张家湾镇京东南钢材市场 B 区 12 号',
    scope: '销售金属材料、建筑材料、五金交电、机械设备；仓储服务（不含危险化学品）；普通货物装卸。',
    checked: '2026-11-26',
    invoice: { bank: '中国工商银行北京通州支行', acct: '0200 0123 0920 0456 789', tel: '010-6957 2216' },
  }
  const relations = [
    {
      name: '北京晟远恒业建材有限公司',
      rel: '同一法定代表人',
      owner: '陈雨桐',
      note: '近 12 月采购 312.4 吨 · B 级',
      filed: true,
    },
    { name: '廊坊市通达钢管销售处', rel: '同一联系电话', owner: '', note: '尚未建档，注册地河北廊坊', filed: false },
    {
      name: '京东南钢材市场 B 区 12 号',
      rel: '同一收货地址',
      owner: '',
      note: '另有 1 家客户使用此地址收货',
      filed: false,
    },
  ]

  /* ---------- 时间轴 ---------- */
  const weekStart = (t) => t - ((new Date(t).getUTCDay() + 6) % 7) * DAY
  const RECENT = TODAY - 53 * DAY // 11-05 之后逐笔显示，更早的交易和回款按周合并
  function timeline(st) {
    const ev = []
    const push = (type, day, time, o) =>
      ev.push(Object.assign({}, o, { type, day: typeof day === 'string' ? D(day) : day, time }))
    st.follows.forEach((f) => push('follow', f.day, f.time, { f }))
    st.tasks.forEach((t) => {
      push('task', t.from, '09:00', { task: t, phase: '派发' })
      if (t.status === '已完成') push('task', t.doneAt, t.doneTime || '17:00', { task: t, phase: '完成' })
    })
    inquiries.forEach((q) => push('quote', q.day, q.time, { q }))
    touches.forEach((t) => push('touch', t.day, t.time, { touch: t }))
    st.reviews.forEach((r) =>
      push('change', r.day, r.time, {
        title: r.kind + ' · ' + r.status,
        text: r.title + '。' + r.text,
        by: r.by,
        review: r,
      }),
    )
    changes.forEach((c) => push('change', c.day, c.time, c))

    const wk = new Map()
    orders.forEach((o) => {
      if (o.date > RECENT) return push('trade', o.date, '11:20', { order: o })
      const k = weekStart(o.date)
      if (!wk.has(k)) wk.set(k, [])
      wk.get(k).push(o)
    })
    wk.forEach((os, k) =>
      push('trade', Math.max(...os.map((o) => o.date)), '18:00', {
        week: k,
        orders: os,
        tons: os.reduce((s, o) => s + o.tons, 0),
        amount: os.reduce((s, o) => s + o.amount, 0),
      }),
    )

    const pk = new Map()
    ledger
      .filter((e) => e.credit > 0)
      .forEach((e) => {
        if (e.day > RECENT) return push('pay', e.day, '15:40', { pay: e })
        const k = weekStart(e.day)
        if (!pk.has(k)) pk.set(k, [])
        pk.get(k).push(e)
      })
    pk.forEach((es, k) =>
      push('pay', Math.max(...es.map((e) => e.day)), '18:30', {
        week: k,
        pays: es,
        amount: es.reduce((s, e) => s + e.credit, 0),
      }),
    )
    const b = base()
    if (b.overdueCnt) {
      const od = b.open.filter((o) => o.overdue > 0)
      push('pay', Math.min(...od.map((o) => o.payDue)) + DAY, '00:10', {
        alert: true,
        title: '应收开始逾期',
        text:
          od.length +
          ' 笔欠款到期未回款，合计 ' +
          num(
            od.reduce((s, o) => s + o.amount, 0),
            2,
          ) +
          ' 元，系统开始计逾期。',
      })
    }
    ev.sort((x, y) => y.day - x.day || (x.time < y.time ? 1 : -1))
    return ev
  }

  // 会被写操作改动的部分：保存跟进、关闭任务、提交 / 撤回标签复核
  const state = {
    tasks: tasks.map((t) => Object.assign({}, t)),
    follows: follows.slice(),
    reviews: reviews.slice(),
    clock: 0,
  }

  return {
    DAY,
    D,
    TODAY,
    NOW_TIME,
    START,
    ymd,
    r2,
    r3,
    listPrice,
    quoteRef,
    customer,
    contacts,
    lines,
    orders,
    ledger,
    inquiries,
    touches,
    changes,
    license,
    relations,
    state,
    CATS,
    DIMS,
    RANGES,
    hist,
    sum,
    inRange,
    group,
    trend,
    rangeOf,
    base,
    timeline,
    weekStart,
  }
}
