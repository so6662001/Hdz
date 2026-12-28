/* 子页面、底部弹层、表单、AI 诊断 */
;(function () {
  'use strict'
  const A = window.A
  const { DB, $, $$, esc, I, fmt, day, tag, empty, kv, note, seg, chips, S } = A
  const { DAY, TODAY, customer: C } = DB
  const order = (id) => DB.orders.find((o) => o.id === id)
  const copy = (text, what) => {
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {})
    A.toast('已复制' + what)
  }
  let clock = 0
  // 原型里「现在」固定为 12-28 10:30，每保存一条往后挪一分钟，保证时间轴顺序正确
  const nowTime = () => '10:' + String(30 + clock++).padStart(2, '0')

  /* ================= 日期范围弹层（企业价值、订单共用） ================= */
  function rangeSheet(title, cur, done) {
    A.sheet({
      title,
      sub: '可选范围：' + fmt.ymd(DB.START) + ' ~ ' + fmt.ymd(TODAY),
      body: `<div class="form">
        <label class="fld"><span>开始日期</span><input type="date" id="rg-a" value="${fmt.ymd(cur.a)}" min="${fmt.ymd(DB.START)}" max="${fmt.ymd(TODAY)}"></label>
        <label class="fld"><span>结束日期</span><input type="date" id="rg-b" value="${fmt.ymd(cur.b)}" min="${fmt.ymd(DB.START)}" max="${fmt.ymd(TODAY)}"></label>
        <div class="quick">${[
          ['上月', '2026-11-01', '2026-11-30'],
          ['10 月', '2026-10-01', '2026-10-31'],
          ['三季度', '2026-07-01', '2026-09-30'],
          ['上半年', '2026-01-01', '2026-06-30'],
        ]
          .map((q) => `<button data-act="rgQuick" data-a="${q[1]}" data-b="${q[2]}">${q[0]}</button>`)
          .join('')}</div>
      </div>`,
      foot: `<button class="btn lg" data-act="closeSheet">取消</button><button class="btn lg pri" data-act="rgOk">确定</button>`,
    })
    A.act.rgQuick = (d) => {
      $('#rg-a').value = d.a
      $('#rg-b').value = d.b
    }
    A.act.rgOk = () => {
      const a = $('#rg-a').value,
        b = $('#rg-b').value
      if (!a || !b) return A.toast('请选择开始和结束日期')
      const clamp = (t) => Math.min(TODAY, Math.max(DB.START, t))
      const x = clamp(DB.D(a)),
        y = clamp(DB.D(b))
      A.closeSheet()
      done({ a: Math.min(x, y), b: Math.max(x, y) })
    }
  }
  A.act.customRange = () =>
    rangeSheet('自定义时间范围', S.custom, (r) => {
      S.custom = r
      S.range = 'c'
      A.renderTab()
    })

  // 列表按月分组：小计按整月算，行只出已经展开的那部分
  function byMonth(list, dayOf, shown) {
    const key = (x) => DB.ymd(dayOf(x)).slice(0, 7)
    const out = []
    list.slice(0, shown).forEach((x) => {
      const k = key(x)
      let g = out[out.length - 1]
      if (!g || g.k !== k) out.push((g = { k, name: `${k.slice(0, 4)} 年 ${+k.slice(5)} 月`, rows: [], all: list.filter((y) => key(y) === k) }))
      g.rows.push(x)
    })
    return out
  }

  /* ================= 销售订单 ================= */
  const ORD_RANGES = [
    { id: 'w', name: '本周' },
    { id: 'd7', name: '近7天' },
    { id: 'd30', name: '近30天' },
    { id: 'd180', name: '近半年' },
    { id: 'c', name: '自定义' },
  ]
  const ordInit = () => ({ range: 'd30', rep: '', plate: '', no: '', type: '', status: '', exec: false, late: false, part: false, custom: { a: TODAY - 89 * DAY, b: TODAY }, shown: 20 })
  S.ord = ordInit()
  function ordRange() {
    const o = S.ord
    if (o.range === 'w') return [DB.weekStart(TODAY), TODAY]
    if (o.range === 'c') return [o.custom.a, o.custom.b]
    return [TODAY - (+o.range.slice(1) - 1) * DAY, TODAY]
  }
  function ordList() {
    const o = S.ord
    const [a, b] = ordRange()
    return DB.orders.filter(
      (x) =>
        x.date >= a &&
        x.date <= b &&
        (!o.rep || x.rep === o.rep) &&
        (!o.type || x.type === o.type) &&
        (!o.status || x.status === o.status) &&
        (!o.plate || x.plate.replace('·', '').includes(o.plate.replace('·', '').toUpperCase())) &&
        (!o.no || x.id.includes(o.no.toUpperCase())) &&
        (!o.exec || x.status === '执行中') &&
        (!o.late || x.lateDays > 0) &&
        (!o.part || (x.paid > 0 && x.rest > 0)),
    )
  }
  const ordActive = () => ['rep', 'plate', 'no', 'type', 'status', 'exec', 'late', 'part'].filter((k) => S.ord[k]).length
  function ordersBody() {
    const o = S.ord
    const list = ordList()
    const [a, b] = ordRange()
    const n = ordActive()
    const tons = list.reduce((s, x) => s + x.tons, 0),
      amt = list.reduce((s, x) => s + x.amount, 0)
    const FL = [
      ['rep', o.rep && '业务员 ' + o.rep],
      ['type', o.type],
      ['status', o.status],
      ['plate', o.plate && '车牌 ' + o.plate],
      ['no', o.no && '单号 ' + o.no],
      ['exec', o.exec && '仅执行中'],
      ['late', o.late && '仅超期未完成'],
      ['part', o.part && '仅部分结算'],
    ].filter((x) => x[1])
    return `<div class="stick">
        ${chips('ordRange', ORD_RANGES, o.range, 'fit')}
        <div class="fbar"><span class="m num">${fmt.ymd(a)} ~ ${fmt.ymd(b)}</span><span class="sp"></span>
          <button class="btn sm ${n ? 'on' : ''}" data-act="ordFilter">${I('filter', 13)}筛选${n ? `<em>${n}</em>` : ''}</button></div>
        ${FL.length ? `<div class="fl-on">${FL.map((x) => `<button data-act="ordClear" data-k="${x[0]}">${esc(x[1])}${I('close', 11)}</button>`).join('')}<button class="rs" data-act="ordReset">重置</button></div>` : ''}
      </div>
      <div class="sumline">共 <b class="num">${list.length}</b> 笔 · <b class="num">${fmt.tons(tons)}</b> 吨 · <b class="num">${fmt.wan(amt)}</b></div>
      ${
        list.length
          ? byMonth(list, (x) => x.date, o.shown)
              .map(
                (g) => `<div class="grp-h"><b>${g.name}</b><span class="num">${g.all.length} 笔 · ${fmt.tons(g.all.reduce((s, x) => s + x.tons, 0))} 吨 · ${fmt.wan(g.all.reduce((s, x) => s + x.amount, 0))}</span></div>
        <section class="card rows">${g.rows.map((x) => A.orderRow(x, true)).join('')}</section>`,
              )
              .join('')
          : `<div class="card">${empty('这个条件下没有订单，换个时间范围或重置筛选')}</div>`
      }
      ${list.length > o.shown ? `<button class="btn block ghost" data-act="ordMore">再显示 20 笔（还有 ${list.length - o.shown} 笔）</button>` : list.length > 5 ? `<p class="tl-end">已显示全部 ${list.length} 笔</p>` : ''}`
  }
  const ordRefresh = () => {
    const p = $('.page[data-page="orders"] .pbody')
    if (p) p.innerHTML = ordersBody()
  }
  Object.assign(A.act, {
    orders: () => A.page({ id: 'orders', title: '销售订单', sub: C.short + ' · 近期交易', body: ordersBody() }),
    ordRange(d) {
      if (d.v === 'c')
        return rangeSheet('订单开单日期', S.ord.custom, (r) => {
          S.ord.custom = r
          S.ord.range = 'c'
          S.ord.shown = 20
          ordRefresh()
        })
      S.ord.range = d.v
      S.ord.shown = 20
      ordRefresh()
    },
    ordMore() {
      S.ord.shown += 20
      ordRefresh()
    },
    ordClear(d) {
      S.ord[d.k] = typeof S.ord[d.k] === 'boolean' ? false : ''
      ordRefresh()
    },
    ordReset() {
      const keep = { range: S.ord.range, custom: S.ord.custom }
      S.ord = Object.assign(ordInit(), keep)
      ordRefresh()
    },
    ordFilter() {
      const o = S.ord
      const d = { rep: o.rep, type: o.type, status: o.status, exec: o.exec, late: o.late, part: o.part, plate: o.plate, no: o.no }
      const opt = (k, list) => `<div class="opts">${['', ...list].map((v) => `<button data-act="ofSet" data-k="${k}" data-v="${v}" class="${d[k] === v ? 'on' : ''}">${v || '全部'}</button>`).join('')}</div>`
      const sw = (k, text) => `<button class="sw-row ${d[k] ? 'on' : ''}" data-act="ofToggle" data-k="${k}"><span>${text}</span><i></i></button>`
      const draw = () => `<div class="form">
        <div class="fld"><span>业务员</span>${opt('rep', [C.owner, C.prevOwner])}</div>
        <div class="fld"><span>类型</span>${opt('type', ['现货订单', '直发订单', '临调订单'])}</div>
        <div class="fld"><span>订单状态</span>${opt('status', ['执行中', '已完成'])}</div>
        <label class="fld"><span>车牌 / 船号</span><input id="of-plate" placeholder="例如 京A6F218" value="${esc(d.plate)}"></label>
        <label class="fld"><span>单号</span><input id="of-no" placeholder="销售单号，支持输入后几位" value="${esc(d.no)}"></label>
        ${sw('exec', '仅浏览执行中的订单')}${sw('late', '仅显示超期未完成的订单')}${sw('part', '仅显示部分结算的订单')}
      </div>`
      const w = A.sheet({ title: '筛选订单', body: draw(), foot: `<button class="btn lg" data-act="ofReset">重置</button><button class="btn lg pri" data-act="ofOk">查询</button>` })
      const redraw = () => {
        d.plate = $('#of-plate', w).value.trim()
        d.no = $('#of-no', w).value.trim()
        $('.sh-body', w).innerHTML = draw()
      }
      A.act.ofSet = (x) => {
        d[x.k] = x.v
        redraw()
      }
      A.act.ofToggle = (x) => {
        d[x.k] = !d[x.k]
        redraw()
      }
      A.act.ofReset = () => {
        Object.assign(d, { rep: '', type: '', status: '', exec: false, late: false, part: false, plate: '', no: '' })
        $('.sh-body', w).innerHTML = draw()
      }
      A.act.ofOk = () => {
        Object.assign(o, d, { plate: $('#of-plate', w).value.trim(), no: $('#of-no', w).value.trim(), shown: 20 })
        A.closeSheet()
        ordRefresh()
      }
    },
    order(d) {
      const o = order(d.id)
      if (!o) return
      const dash = '—'
      A.sheet({
        title: '订单详情',
        sub: `<span class="num">${o.id}</span>`,
        cls: 'tall',
        body: `
        <div class="od-top">
          ${tag(o.status, A.ORD_TONE[o.status], 'lg')}${o.lateDays ? tag('超预交期 ' + o.lateDays + ' 天未完成', 'bad', 'lg') : ''}${o.overdue ? tag('欠款逾期 ' + o.overdue + ' 天', 'bad', 'lg') : ''}${o.paid > 0 && o.rest > 0 ? tag('部分结算', 'warn', 'lg') : ''}
        </div>
        <div class="od-sum">
          <div><span>重量(吨)</span><b class="num">${fmt.tons(o.tons)}</b></div>
          <div><span>金额(元)</span><b class="num">${fmt.yuan(o.amount)}</b></div>
          <div><span>未收(元)</span><b class="num ${o.rest > 0 ? 'bad' : ''}">${fmt.yuan(o.rest)}</b></div>
        </div>
        <div class="kvs two">
          ${kv('开单日期', fmt.ymd(o.date))}${kv('类型', o.type)}
          ${kv('意向单号', o.intent)}${kv('审核', o.audit)}
          ${kv('直发/临调/入库状态', o.stock)}${kv('打印次数', o.prints || dash)}
          ${kv('发票类型', o.invoice)}${kv('结算方式', o.settle)}
          ${kv('预交日期', fmt.ymd(o.due))}${kv('预收款日', o.payDue ? fmt.ymd(o.payDue) : dash)}
          ${kv('整件', o.pkgs)}${kv('数量', o.qty)}
          ${kv('计价数量', fmt.tons(o.tons))}${kv('业务员', o.rep)}
          ${kv('车牌/船号', o.plate)}${kv('已收金额', fmt.yuan(o.paid))}
        </div>
        ${kv('客户', C.name, 'wide')}
        <div class="sub-h">货品明细<em>${o.lines.length}</em></div>
        <div class="od-lines">${o.lines
          .map(
            (l) => `<div><b>${esc(l.cat)} ${esc(l.spec)}<small>${l.mat} · ${l.origin}</small></b>
            <p><span class="num">${fmt.tons(l.tons)}</span> 吨 × <span class="num">${fmt.num(l.price, 0)}</span> 元/吨 = <span class="num">${fmt.yuan(l.amount)}</span><em class="${l.ppt < 0 ? 'bad' : ''}">单吨净利 ${fmt.ppt(l.ppt)}</em></p>
            <p class="od-px">当日挂牌 <span class="num">${fmt.num(l.list, 0)}</span> 元/吨 · 价差 <span class="num pd ${A.dtone(l.diff)}">${A.dnum(l.diff)}</span></p></div>`,
          )
          .join('')}</div>`,
        foot: `<button class="btn lg" data-act="copyNo" data-v="${o.id}">${I('copy', 15)}复制单号</button><button class="btn lg pri" data-act="follow" data-order="${o.id}">${I('plus', 15)}就这张单记跟进</button>`,
      })
    },
    copyNo: (d) => copy(d.v, '单号'),
    dayOrders(d) {
      const list = DB.orders.filter((o) => o.date === +d.d)
      A.sheet({ title: '当天全部单据', sub: `${fmt.ymd(+d.d)} · ${list.length} 单`, cls: 'tall', body: `<div class="plist in">${list.map((o) => A.orderRow(o)).join('')}</div>` })
    },
    weekOrders(d) {
      const w = +d.w
      const list = DB.orders.filter((o) => o.date >= w && o.date < w + 7 * DAY)
      A.sheet({
        title: '当周成交',
        sub: `${fmt.md(w)} ~ ${fmt.md(w + 6 * DAY)} · ${list.length} 单 · ${fmt.tons(list.reduce((s, o) => s + o.tons, 0), 1)} 吨`,
        cls: 'tall',
        body: `<div class="plist in">${list.map((o) => A.orderRow(o, true)).join('')}</div>`,
      })
    },
  })

  /* ================= 规格 / 货品下钻 ================= */
  const dealRow = (l) => `<button class="deal" data-act="order" data-id="${l.order.id}">
      <div><b class="num">${fmt.ymd(l.day)}</b><span class="m num">${l.order.id}</span></div>
      <div><b class="num">${fmt.tons(l.tons)} 吨</b><span class="m">${fmt.num(l.price, 0)} 元/吨</span></div>
      <div><b class="num">${fmt.wan(l.amount)}</b><span class="m ${l.ppt < 0 ? 'bad' : ''}">净利 ${fmt.ppt(l.ppt)}</span></div>
    </button>`
  const dealHead = `<div class="deal head"><div>日期 / 单号</div><div>销量 / 单价</div><div>金额 / 单吨净利</div></div>`
  Object.assign(A.act, {
    spec(d) {
      const h = DB.hist('spec').get(d.k)
      const ls = DB.lines.filter((l) => DB.DIMS.spec.key(l) === d.k).reverse()
      A.sheet({
        title: esc(h.name),
        sub: `${esc(h.sub)} · 构成它的成交单据`,
        cls: 'tall',
        body: `<div class="od-sum four">
          <div><span>买过</span><b class="num">${h.buys}<small>回</small></b></div>
          <div><span>采购周期</span><b class="num">${h.cycle == null ? '—' : h.cycle}<small>${h.cycle == null ? '' : '天'}</small></b></div>
          <div><span>累计</span><b class="num">${fmt.tons(h.tons, 1)}<small>吨</small></b></div>
          <div><span>单吨净利</span><b class="num ${h.ppt < 0 ? 'bad' : ''}">${fmt.ppt(h.ppt)}</b></div>
        </div>
        <div class="spec-next"><span>上次采购 <b class="num">${fmt.ymd(h.last)}</b></span><span>下次预计 <b class="num">${h.next ? fmt.ymd(h.next) : '—'}</b></span>${A.overTag(h)}</div>
        ${h.cycle && h.silent > 2 * h.cycle ? note('info', `已经静默 ${h.silent} 天，超过 2 个采购周期，按周期推算已经不准，所以不进「即将采购」队列。`) : ''}
        <div class="sub-h">成交单据<em>${ls.length}</em></div>${dealHead}${ls.map(dealRow).join('')}`,
        foot: `<button class="btn lg pri" data-act="follow" data-cat="${esc(h.cat)}">${I('plus', 15)}带这个货去谈，记一笔跟进</button>`,
      })
    },
    drillSpec(d) {
      const [a, b] = DB.rangeOf(S.range, S.custom)
      const ls = DB.inRange(a, b).filter((l) => DB.DIMS[S.dim].key(l) === d.k)
      const rows = DB.group(ls, 'spec')
      const name = DB.hist(S.dim).get(d.k).name
      A.sheet({
        title: esc(name) + ' · 规格',
        sub: `${DB.RANGES.find((r) => r.id === S.range).name}共 ${rows.length} 个规格 · ${fmt.tons(ls.reduce((s, l) => s + l.tons, 0))} 吨`,
        cls: 'tall',
        body: `<div class="specs">${rows
          .map(
            (g, i) => `<button class="spec" data-act="spec" data-k="${esc(g.key)}"><i class="rk ${i < 3 ? 'top' : ''}">${i + 1}</i><div><b>${esc(g.name)}<small>${esc(g.sub)}</small></b>
            <p><b>${fmt.wan(g.amount)}</b> · ${fmt.tons(g.tons)} 吨 · 占额 ${fmt.pct(g.wAmount)} · 单吨净利 <span class="${g.ppt < 0 ? 'bad' : ''}">${fmt.ppt(g.ppt)}</span></p>
            <p class="m">${g.h.cycle ? '约 ' + g.h.cycle + ' 天一回' : '仅一次'} · 上次 ${fmt.md(g.h.last)} ${g.h.over > 0 ? `<span class="bad">已超期 ${g.h.over} 天</span>` : ''}</p></div>${I('right', 14, 'go')}</button>`,
          )
          .join('')}</div>`,
      })
    },
    drillDeal(d) {
      const [a, b] = DB.rangeOf(S.range, S.custom)
      const ls = DB.inRange(a, b)
        .filter((l) => DB.DIMS[S.dim].key(l) === d.k)
        .reverse()
      const h = DB.hist(S.dim).get(d.k)
      A.sheet({
        title: esc(h.name) + ' · 成交明细',
        sub: `${DB.RANGES.find((r) => r.id === S.range).name}共 ${ls.length} 次 · ${fmt.tons(ls.reduce((s, l) => s + l.tons, 0))} 吨`,
        cls: 'tall',
        body:
          dealHead +
          ls
            .slice(0, 60)
            .map(
              (l) => `<button class="deal" data-act="order" data-id="${l.order.id}">
            <div><b class="num">${fmt.ymd(l.day)}</b><span class="m">${S.dim === 'spec' ? l.order.id : esc(l.cat + ' ' + l.spec)}</span></div>
            <div><b class="num">${fmt.tons(l.tons)} 吨</b><span class="m">${fmt.num(l.price, 0)} 元/吨</span></div>
            <div><b class="num">${fmt.wan(l.amount)}</b><span class="m ${l.ppt < 0 ? 'bad' : ''}">净利 ${fmt.ppt(l.ppt)}</span></div></button>`,
            )
            .join('') +
          (ls.length > 60 ? `<p class="tl-end">只显示最近 60 次，共 ${ls.length} 次</p>` : ''),
      })
    },
  })

  /* ================= 客户往来账 ================= */
  S.led = { range: 'd30', shown: 30 }
  const LED_RANGES = [
    { id: 'd30', name: '近30天' },
    { id: 'd90', name: '近3月' },
    { id: 'd180', name: '近半年' },
    { id: 'd365', name: '近1年' },
  ]
  function ledgerBody() {
    const a = TODAY - (+S.led.range.slice(1) - 1) * DAY
    const before = DB.ledger.filter((e) => e.day < a)
    const open = before.length ? before[before.length - 1].balance : 0
    const list = DB.ledger.filter((e) => e.day >= a)
    const debit = list.reduce((s, e) => s + e.debit, 0),
      credit = list.reduce((s, e) => s + e.credit, 0)
    const close = list.length ? list[list.length - 1].balance : open
    const rows = list.slice().reverse()
    return `<div class="stick">${chips('ledRange', LED_RANGES, S.led.range, 'fit')}</div>
      <section class="card led-sum">
        <div class="led-eq">
          <div><span>期初余额</span><b class="num">${fmt.yuan(open)}</b></div><i>+</i>
          <div><span>本期应收</span><b class="num">${fmt.yuan(debit)}</b></div><i>−</i>
          <div><span>本期收款</span><b class="num ok">${fmt.yuan(credit)}</b></div>
        </div>
        <div class="led-end"><span>期末余额（应收总额）</span><b class="num">${fmt.yuan(close)}</b></div>
        <p class="m">${fmt.ymd(a)} ~ ${fmt.ymd(TODAY)} · 共 ${list.length} 笔。余额为正表示客户欠我方，为负表示有预收。</p>
      </section>
      ${
        rows.length
          ? byMonth(rows, (e) => e.day, S.led.shown)
              .map((g) => {
                const d = g.all.reduce((s, e) => s + e.debit, 0),
                  c = g.all.reduce((s, e) => s + e.credit, 0)
                return `<div class="grp-h"><b>${g.name}</b><span class="num">${d ? '应收 ' + fmt.wan(d) : ''}${d && c ? ' · ' : ''}${c ? '收款 ' + fmt.wan(c) : ''}</span></div>
        <section class="card rows led">${g.rows
          .map(
            (e) => `<div class="led-i">
          <div class="led-c"><b>${e.kind}<span class="m num">${e.no}</span></b><p class="m"><span class="num">${fmt.md(e.day)}</span> · ${esc(e.memo)}</p></div>
          <div class="led-v"><b class="num ${e.debit ? '' : 'ok'}">${e.debit ? '+' + fmt.yuan(e.debit) : '−' + fmt.yuan(e.credit)}</b><span class="m num">余额 ${fmt.yuan(e.balance)}</span></div>
        </div>`,
          )
          .join('')}</section>`
              })
              .join('')
          : `<section class="card">${empty('这段时间没有往来记录')}</section>`
      }
      ${rows.length > S.led.shown ? `<button class="btn block ghost" data-act="ledMore">再显示 30 笔（还有 ${rows.length - S.led.shown} 笔）</button>` : ''}
      <button class="btn block ghost" data-act="statement">${I('share', 15)}生成对账单发给客户财务</button>`
  }
  const ledRefresh = () => {
    const p = $('.page[data-page="ledger"] .pbody')
    if (p) p.innerHTML = ledgerBody()
  }
  Object.assign(A.act, {
    ledger: () => {
      A.closeSheet(true)
      A.page({ id: 'ledger', title: '客户往来账', sub: C.short, body: ledgerBody() })
    },
    ledRange(d) {
      S.led = { range: d.v, shown: 30 }
      ledRefresh()
    },
    ledMore() {
      S.led.shown += 30
      ledRefresh()
    },
    statement: () => A.toast('对账单已生成，可通过企微发给财务 李敏'),
  })

  /* ================= 应收款余额表 ================= */
  Object.assign(A.act, {
    ar() {
      const b = DB.base()
      const BK = [
        { name: '未到期', tone: 'ok', f: (o) => o.overdue === 0 },
        { name: '逾期 1–30 天', tone: 'warn', f: (o) => o.overdue >= 1 && o.overdue <= 30 },
        { name: '逾期 31–60 天', tone: 'bad', f: (o) => o.overdue > 30 && o.overdue <= 60 },
        { name: '逾期 60 天以上', tone: 'bad2', f: (o) => o.overdue > 60 },
      ]
      BK.forEach((k) => (k.v = b.open.filter(k.f).reduce((s, o) => s + o.rest, 0)))
      const pre = DB.orders.filter((o) => o.status === '执行中' && o.paid > 0)
      A.closeSheet(true)
      A.page({
        id: 'ar',
        title: '应收款余额表',
        sub: C.short + ' · 截至 ' + fmt.ymd(TODAY),
        body: `
        <section class="card ar-top">
          <span>应收账款余额（元）</span><b class="num">${fmt.yuan(b.ar)}</b>
          <div class="ar-g">
            <div><span>其中逾期</span><b class="num bad">${fmt.yuan(b.overdueAmt)}</b></div>
            <div><span>预收账款</span><b class="num">${fmt.yuan(b.pre)}</b></div>
            <div><span>应收总额</span><b class="num">${fmt.yuan(b.total)}</b></div>
          </div>
        </section>
        ${A.card({
          title: '账龄分布',
          sub: '按每张欠款单的到期日算',
          body: `<div class="age-bar">${BK.filter((k) => k.v > 0).map((k) => `<i class="${k.tone}" style="flex:${k.v}"></i>`).join('') || '<i class="none" style="flex:1"></i>'}</div>
            <div class="age-l">${BK.map((k) => `<div><i class="${k.tone}"></i><span>${k.name}</span><b class="num">${fmt.yuan(k.v)}</b><em>${b.ar ? fmt.pct(k.v / b.ar, 0) : '0%'}</em></div>`).join('')}</div>`,
        })}
        ${A.card({
          title: `未结清单据<em class="cnt">${b.open.length}</em>`,
          sub: '账期 ' + b.term + ' 天',
          body: b.open.length
            ? b.open
                .map(
                  (o) => `<button class="ar-i" data-act="order" data-id="${o.id}">
              <div class="ar-h"><b class="num">${o.id}</b>${o.overdue ? tag('逾期 ' + o.overdue + ' 天', 'bad') : tag('未到期', 'ok')}${o.paid > 0 ? tag('部分结算', 'warn') : ''}<span class="sp"></span>${I('right', 14, 'go')}</div>
              <div class="ar-b">
                <div><span>开单 / 到期</span><b class="num">${fmt.md(o.date)} / ${fmt.md(o.payDue)}</b></div>
                <div><span>单据金额</span><b class="num">${fmt.yuan(o.amount)}</b></div>
                <div><span>已收</span><b class="num">${fmt.yuan(o.paid)}</b></div>
                <div><span>未收</span><b class="num bad">${fmt.yuan(o.rest)}</b></div>
              </div></button>`,
                )
                .join('')
            : empty('没有未结清的欠款单', 'yen'),
        })}
        ${A.card({
          title: `预收款项<em class="cnt">${pre.length}</em>`,
          sub: '已收款、货还没发完的订单',
          body: pre.length
            ? pre.map((o) => `<button class="ar-i" data-act="order" data-id="${o.id}"><div class="ar-h"><b class="num">${o.id}</b>${tag(o.status, 'brand')}<span class="sp"></span><b class="num">${fmt.yuan(o.paid)}</b>${I('right', 14, 'go')}</div><p class="m">${o.settle} · ${fmt.ymd(o.date)} 收款 · 预交 ${fmt.md(o.due)}${o.lateDays ? ' · 已超期 ' + o.lateDays + ' 天' : ''}</p></button>`).join('')
            : empty('没有预收款', 'yen'),
        })}
        ${A.card({
          title: '信用',
          body: `<div class="kvs two">${kv('信用额度', fmt.yuan(b.limit))}${kv('剩余信用额度', `<span class="${b.left < 0 ? 'bad' : ''}">${fmt.yuan(b.left)}</span>`)}${kv('账期', b.term + ' 天')}${kv('近 12 月赊账比', fmt.pct(b.creditShare, 0))}</div>`,
        })}
        <div class="two-btn"><button class="btn lg" data-act="ledger">${I('book', 15)}看往来账</button><button class="btn lg pri" data-act="follow" data-task="T2">${I('plus', 15)}记一笔催收跟进</button></div>`,
      })
    },
  })

  /* ================= 询报价记录 ================= */
  S.q = 'all'
  function quotesBody() {
    const cnt = (s) => DB.inquiries.filter((q) => q.status === s).length
    const F = [{ id: 'all', name: '全部', n: DB.inquiries.length }].concat(['待报价', '已成交', '未成交'].map((s) => ({ id: s, name: s, n: cnt(s) })))
    const list = DB.inquiries.filter((q) => S.q === 'all' || q.status === S.q)
    const done = cnt('已成交'),
      closed = done + cnt('未成交')
    return `<div class="stick">${chips('qFilter', F, S.q)}</div>
      <div class="sumline">近 60 天 ${DB.inquiries.length} 次询价，已有结果的 ${closed} 次里成交 <b>${done}</b> 次（${closed ? Math.round((done / closed) * 100) : 0}%）</div>
      <div class="plist">${list.map(quoteCard).join('')}</div>`
  }
  // 列表上每个货品直接带价差：成交了看成交价，没成交看报价，还没报看客户期望价
  function quoteCard(q) {
    const { dsub, dtone } = A
    const n0 = (v) => fmt.num(v, 0)
    const line = (i) => {
      const [k, v, d] = i.deal ? ['成交', i.deal, i.dealDiff] : i.price ? ['报价', i.price, i.diff] : i.expect ? ['期望', i.expect, i.expect - i.list] : ['', 0, 0]
      return `<li><div><b>${esc(i.name)}</b><span class="m">${i.mat} · <span class="num">${fmt.tons(i.tons, i.tons % 1 ? 3 : 0)}</span> 吨</span></div>
        <div class="qt-p">${v ? `<b class="num"><small>${k}</small>${n0(v)}</b><em class="pd ${dtone(d)}">${dsub(d)}</em>` : `<b class="mute">待报价</b>`}</div></li>`
    }
    return `<button class="card qt" data-act="quote" data-id="${q.id}">
      <div class="qt-h"><b class="num">${q.id}</b>${tag(q.status, A.Q_TONE[q.status])}<span class="sp"></span><span class="m num">${q.day.slice(5)} ${q.time}</span></div>
      <ul class="qt-items">${q.items.map(line).join('')}</ul>
      ${q.note ? `<p class="qt-n">${esc(q.note)}</p>` : ''}
      <div class="qt-f"><span class="m">${esc(q.src)} · ${esc(q.who)} · 报价人 ${esc(q.by)}</span><span class="sp"></span>${q.amount ? `<b class="num">${fmt.wan(q.amount)}</b>` : ''}${I('right', 13, 'go')}</div>
    </button>`
  }
  Object.assign(A.act, {
    quotes: () => A.page({ id: 'quotes', title: '询报价记录', sub: C.short, body: quotesBody() }),
    qFilter(d) {
      S.q = d.v
      $('.page[data-page="quotes"] .pbody').innerHTML = quotesBody()
    },
    quote(d) {
      const q = DB.inquiries.find((x) => x.id === d.id)
      A.sheet({
        title: '询报价详情',
        sub: `<span class="num">${q.id}</span>`,
        cls: 'tall',
        body: `<div class="od-top">${tag(q.status, A.Q_TONE[q.status], 'lg')}</div>
        <div class="kvs two">${kv('询价时间', q.day + ' ' + q.time)}${kv('来源', q.src)}${kv('询价人', q.who)}${kv('报价人', q.by)}${kv('合计吨数', fmt.tons(q.tons) + ' 吨')}${kv('报价金额', q.amount ? fmt.yuan(q.amount) : '—')}</div>
        <div class="sub-h">询价货品<em>${q.items.length}</em></div>
        <p class="hint">价格单位 元/吨；价差 = 价格 − 挂牌价，负数表示低于挂牌</p>
        <div class="qis">${q.items.map((i) => quoteItem(q, i)).join('')}</div>
        ${q.note ? note(q.status === '未成交' ? 'warn' : 'info', (q.status === '未成交' ? '未成交原因：' : '备注：') + esc(q.note)) : ''}
        ${q.order ? `<button class="btn block ghost" data-act="order" data-id="${q.order}">${I('doc', 15)}查看成交订单 ${q.order}</button>` : ''}`,
        foot:
          q.status === '待报价'
            ? `<button class="btn lg" data-act="wecom">${I('chat', 15)}企微回复</button><button class="btn lg pri" data-act="doQuote">去报价</button>`
            : `<button class="btn lg pri" data-act="follow" data-cat="${esc(q.items[0].name.split(' ')[0])}">${I('plus', 15)}就这次询价记跟进</button>`,
      })
    },
    doQuote: () => A.toast('跳转到报价工作台（原型未包含）'),
  })

  // 询价货品：挂牌价 / 报价 / 成交价和价差，下面是下次报价要看的几个数
  function quoteItem(q, i) {
    const { px, dnum, dtone, dsub } = A
    const n0 = (v) => fmt.num(v, 0)
    const r = DB.quoteRef(i.cat, i.spec, i.mat)
    const prev = DB.inquiries
      .filter((x) => x.day + x.time < q.day + q.time)
      .sort((a, b) => (a.day + a.time < b.day + b.time ? 1 : -1))
      .map((x) => ({ q: x, i: x.items.find((y) => y.name === i.name && y.mat === i.mat && y.price) }))
      .find((x) => x.i)
    const facts = [
      i.expect ? `<li><span>客户期望价</span><b class="num">${n0(i.expect)}</b><em class="pd ${dtone(i.expect - i.list)}">${dsub(i.expect - i.list)}</em></li>` : '',
      i.rival ? `<li><span>友商报价</span><b class="num">${n0(i.rival)}</b><em class="pd ${dtone(i.rival - i.list)}">${dsub(i.rival - i.list)}</em></li>` : '',
    ].join('')
    const ref = [
      `<li><span>今日挂牌价</span><b class="num">${n0(r.today)}</b>${r.today !== i.list ? `<em>较询价日 ${dnum(r.today - i.list)}</em>` : ''}</li>`,
      r.last
        ? `<li><span>上次成交 ${fmt.md(r.last.day)}</span><b class="num">${n0(r.last.price)}</b><em class="pd ${dtone(r.last.diff)}">较当日挂牌 ${dnum(r.last.diff)}</em></li>
           <li><span>按上次价差折算</span><b class="num">${n0(r.ref)}</b><em>今日挂牌 ${dnum(r.last.diff)}</em></li>`
        : `<li><span>上次成交</span><b>没有成交过</b></li>`,
      prev
        ? `<li><span>上次报价 ${prev.q.day.slice(5)}</span><b class="num">${n0(prev.i.price)}</b><em class="pd ${dtone(prev.i.diff)}">${dsub(prev.i.diff)} · ${prev.q.status}${prev.i.rival ? '，友商 ' + n0(prev.i.rival) : ''}</em></li>`
        : '',
    ].join('')
    return `<div class="qi">
      <div class="qi-h"><b>${esc(i.name)}<small>${i.mat}</small></b><span class="num">${fmt.tons(i.tons, i.tons % 1 ? 3 : 0)} 吨</span></div>
      ${px([
        { k: '询价日挂牌价', v: n0(i.list) },
        i.price ? { k: '报价', v: n0(i.price), sub: dsub(i.diff), cls: 'd ' + dtone(i.diff) } : { k: '报价', v: '待报', cls: 'mute' },
        i.deal ? { k: '实际成交价', v: n0(i.deal), sub: dsub(i.dealDiff), cls: 'd ' + dtone(i.dealDiff) } : { k: '实际成交价', v: q.status === '未成交' ? '未成交' : '—', cls: 'mute' },
      ])}
      ${i.deal && i.dealList !== i.list ? `<p class="qi-n">成交日 ${fmt.md(i.dealDay)} 挂牌价 ${n0(i.dealList)}，成交价差按成交日的挂牌价算</p>` : ''}
      ${facts ? `<ul class="qi-f">${facts}</ul>` : ''}
      <div class="qi-ref"><h5>${I('tag', 12)}下次报价参考</h5><ul class="qi-f">${ref}</ul></div>
    </div>`
  }

  /* ================= 关联与营业执照 ================= */
  Object.assign(A.act, {
    license() {
      const L = DB.license
      A.closeSheet(true)
      A.page({
        id: 'license',
        title: '关联与营业执照',
        sub: C.short,
        body: `
        <section class="lic">
          <div class="lic-h"><i>${I('shield', 14)}</i>工商信息已核验 · ${L.checked}</div>
          <div class="lic-paper">
            <div class="lic-t">营业执照</div>
            <div class="lic-code">统一社会信用代码 <b class="num">${L.code}</b></div>
            <dl>
              <dt>名称</dt><dd>${L.name}</dd>
              <dt>类型</dt><dd>${L.kind}</dd>
              <dt>法定代表人</dt><dd>${L.legal}</dd>
              <dt>注册资本</dt><dd>${L.capital}</dd>
              <dt>成立日期</dt><dd class="num">${L.founded}</dd>
              <dt>营业期限</dt><dd class="num">${L.term}</dd>
              <dt>住所</dt><dd>${L.addr}</dd>
              <dt>经营范围</dt><dd>${L.scope}</dd>
            </dl>
            <div class="lic-f"><span>登记机关：${L.office}</span><i class="seal">登记<br>专用章</i></div>
          </div>
          <div class="lic-a"><button class="btn sm" data-act="licView">${I('image', 13)}查看执照原图</button><button class="btn sm" data-act="licCopy">${I('copy', 13)}复制信用代码</button></div>
        </section>
        ${A.card({
          title: '开票信息',
          right: `<button class="btn sm" data-act="invCopy">${I('copy', 13)}复制</button>`,
          body: `<div class="kvs">${kv('名称', L.name)}${kv('税号', `<span class="num">${L.code}</span>`)}${kv('地址、电话', `${L.addr}<br><span class="num nw">${L.invoice.tel}</span>`)}${kv('开户行及账号', `${L.invoice.bank}<br><span class="num nw">${L.invoice.acct}</span>`)}</div>`,
        })}
        ${A.card({
          title: `关联企业<em class="cnt">${DB.relations.length}</em>`,
          sub: '按法定代表人、联系电话、收货地址自动识别',
          body:
            DB.relations
              .map(
                (r) => `<div class="rel">
            <div class="rel-c"><b>${esc(r.name)}</b><div>${tag(r.rel)}${r.filed ? tag('已建档 · ' + r.owner, 'ok') : tag('未建档', 'mute')}</div><p class="m">${esc(r.note)}</p></div>
            <button class="btn sm" data-act="relGo" data-filed="${r.filed ? 1 : ''}">${r.filed ? '查看' : '去建档'}</button>
          </div>`,
              )
              .join('') + note('info', '关联企业的采购量会合并进「潜力分」。同一老板的几家公司分开下单时，建议一起看账期和额度。'),
        })}`,
      })
    },
    licView: () => A.toast('打开执照原图（原型用版式代替图片）'),
    licCopy: () => copy(DB.license.code, '统一社会信用代码'),
    invCopy: () => copy(DB.license.name + ' ' + DB.license.code, '开票信息'),
    relGo: (d) => A.toast(d.filed ? '打开关联客户详情（原型未包含）' : '进入新建客户档案（原型未包含）'),
  })

  /* ================= 联系人 / 电话 / 企微 / 更多 ================= */
  const contactRows = (mode) =>
    DB.contacts
      .filter((c) => mode !== 'wecom' || c.wecom)
      .map(
        (c) => `<div class="ct">
        <div class="ct-ava">${esc(c.name.slice(0, 1))}</div>
        <div class="ct-c"><b>${esc(c.name)}${c.main ? tag('主联系人', 'brand') : ''}${c.wecom ? tag('已加企微') : ''}</b><span class="m">${esc(c.role)} · <span class="num">${c.phone}</span></span></div>
        ${mode !== 'wecom' ? `<button class="rbtn" data-act="dial" data-n="${esc(c.name)}" aria-label="拨打电话">${I('phone', 17)}</button>` : ''}
        ${c.wecom && mode !== 'call' ? `<button class="rbtn wx" data-act="openWecom" data-n="${esc(c.name)}" aria-label="打开企微">${I('chat', 17)}</button>` : ''}
      </div>`,
      )
      .join('')
  Object.assign(A.act, {
    contacts: () => A.sheet({ title: '联系人', sub: `共 ${DB.contacts.length} 位`, body: contactRows('all') }),
    call: () => A.sheet({ title: '拨打电话', sub: '通话结束后会提醒你补一条跟进记录', body: contactRows('call') }),
    wecom() {
      if ($('.sheet.is-menu')) A.closeSheet(true)
      const t = DB.touches.find((x) => x.state === '未回复')
      A.sheet({
        title: '打开企微',
        sub: '选择要联系的人，跳转到企业微信会话',
        body: (t ? note('warn', `<b>有 1 条消息还没回复</b><br>${esc(t.text)}<br><span class="m">${t.day.slice(5)} ${t.time}</span>`, 'chat') : '') + contactRows('wecom'),
      })
    },
    dial(d) {
      A.closeSheet()
      A.toast('正在呼叫 ' + d.n + '…')
      setTimeout(() => {
        if (A.topPage() || A.topSheet()) return
        A.sheet({
          title: '刚才的通话要记一笔吗',
          sub: `与 ${esc(d.n)} 的通话已结束`,
          body: `<p class="hint">客户来电、顺手打的电话也建议记下来，接手的同事才知道谈到哪了。</p>`,
          foot: `<button class="btn lg" data-act="closeSheet">先不记</button><button class="btn lg pri" data-act="follow" data-way="电话" data-who="${esc(d.n)}">记录跟进</button>`,
        })
      }, 1500)
    },
    openWecom(d) {
      A.closeSheet()
      A.toast('正在打开企业微信，进入与 ' + d.n + ' 的会话…')
    },
    more: () =>
      A.sheet({
        title: '更多操作',
        cls: 'is-menu',
        body: `<div class="menu">
        <button data-act="wecom">${I('chat', 18)}<span>打开企微</span>${I('right', 14)}</button>
        <button data-act="review">${I('shield', 18)}<span>申请标签复核</span>${I('right', 14)}</button>
        <button data-act="follow">${I('edit', 18)}<span>添加跟进 / 拜访记录</span>${I('right', 14)}</button>
        <button data-act="license">${I('idcard', 18)}<span>关联与营业执照</span>${I('right', 14)}</button>
        <button data-act="copyName">${I('copy', 18)}<span>复制客户名称</span></button>
      </div>`,
      }),
    copyName() {
      A.closeSheet()
      copy(C.name, '客户名称')
    },
  })

  /* ================= 申请标签复核 ================= */
  const TAG_OPT = {
    价值等级: ['S级', 'A级', 'B级', 'C级'],
    经营类型: ['高走量流水型', '工程稳采型', '高毛利精品型', '零散补货型'],
    采购节奏: ['高频稳定', '高频波动', '低频稳定', '低频波动'],
    流失风险: ['流失 高', '流失 潜在', '无流失风险'],
    客户层级: ['一级', '二级', '三级'],
  }
  A.act.review = () => {
    A.closeSheet(true)
    const d = { dim: '', to: '', text: '' }
    const pend = () => S.reviews.filter((r) => r.kind === '标签复核' && r.status === '待审核')
    const draw = () => {
      const cur = C.tags.find((t) => t.dim === d.dim)
      return `${pend()
        .map(
          (r) => `<div class="rv pend"><div class="rv-h">${tag('待审核', 'warn')}<span class="m">${r.day.slice(5)} ${r.time} 提交</span><span class="sp"></span><button class="lnk" data-act="rvCancel" data-id="${r.id}">撤回</button></div><b>${esc(r.title)}</b><p>${esc(r.text)}</p><span class="m">审核人 ${esc(r.auditor)}</span></div>`,
        )
        .join('')}
      <div class="form">
        <div class="fld"><span>哪个标签不准</span><div class="opts">${C.tags.map((t) => `<button data-act="rvDim" data-v="${t.dim}" class="${d.dim === t.dim ? 'on' : ''}"><small>${t.dim}</small>${t.t}</button>`).join('')}</div></div>
        ${
          cur
            ? `<div class="fld"><span>你认为应该是</span><div class="opts">${TAG_OPT[d.dim]
                .filter((v) => v !== cur.t)
                .map((v) => `<button data-act="rvTo" data-v="${v}" class="${d.to === v ? 'on' : ''}">${v}</button>`)
                .join('')}</div></div>`
            : ''
        }
        <label class="fld"><span>理由（主管审核时会看到）</span><textarea id="rv-text" rows="3" placeholder="写清楚你看到的事实，例如：客户 12 月仍在下单，并表示价格到位可以切回主力品类">${esc(d.text)}</textarea></label>
      </div>`
    }
    const w = A.sheet({
      title: '申请标签复核',
      sub: 'AI 经营标签每天自动更新；觉得不准可以申请主管复核',
      cls: 'tall',
      body: draw(),
      foot: `<button class="btn lg" data-act="closeSheet">取消</button><button class="btn lg pri" data-act="rvOk">提交申请</button>`,
    })
    const redraw = () => {
      const t = $('#rv-text', w)
      if (t) d.text = t.value
      $('.sh-body', w).innerHTML = draw()
    }
    A.act.rvDim = (x) => {
      d.dim = x.v
      d.to = ''
      redraw()
    }
    A.act.rvTo = (x) => {
      d.to = x.v
      redraw()
    }
    A.act.rvCancel = (x) => {
      S.reviews = S.reviews.filter((r) => r.id !== x.id)
      redraw()
      A.render()
      A.toast('已撤回复核申请')
    }
    A.act.rvOk = () => {
      d.text = $('#rv-text', w).value.trim()
      if (!d.dim) return A.toast('请先选择哪个标签不准')
      if (!d.to) return A.toast('请选择你认为正确的标签')
      if (d.text.length < 5) return A.toast('请写一下理由，至少 5 个字')
      const cur = C.tags.find((t) => t.dim === d.dim)
      S.reviews.unshift({ id: 'R' + Date.now(), day: fmt.ymd(TODAY), time: nowTime(), kind: '标签复核', title: `「${cur.t}」申请改为「${d.to}」`, by: C.owner, text: d.text, status: '待审核', auditor: '刘志强 · 销售总监' })
      A.closeSheet()
      A.render()
      A.toast('复核申请已提交，等待 刘志强 审核')
    }
  }

  /* ================= 添加跟进 / 拜访记录 ================= */
  const WAYS = ['电话', '企微', '客户来电', '客户到访', '其他']
  const FEEDBACK = ['价格敏感', '竞品在供', '交付有抱怨', '账期诉求', '有新需求', '暂无需求', '承诺回款']
  const RESULTS = ['有意向', '已报价', '已成交', '承诺回款', '无明确结论', '无需求']
  const PHRASES = ['客户表示价格需要再看', '已发最新报价单', '约定下周上门', '客户反馈货够用']
  const PHOTO_NAMES = ['门头', '仓库现场', '货签', '报价单']
  A.act.follow = (x = {}) => {
    A.closeSheet(true)
    if ($('.page[data-page="follow"]')) return
    const tasks = A.pendingTasks()
    const overCats = Array.from(DB.hist('cat').values())
      .filter((h) => h.over > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6)
      .map((h) => h.name)
    const catOpts = Array.from(new Set((x.cat ? [x.cat] : []).concat(overCats)))
    const d = {
      kind: '跟进',
      way: x.way || '电话',
      who: [x.who || DB.contacts[0].name],
      text: x.order ? '关于订单 ' + x.order + '：' : '',
      tags: [],
      result: '',
      cats: x.cat ? [x.cat] : [],
      tasks: x.task && tasks.some((t) => t.id === x.task) ? [x.task] : [],
      nextDay: '',
      nextText: '',
      photos: [],
    }
    if (x.plan) {
      const f = S.follows.find((f) => f.id === x.plan)
      if (f && /上门/.test(f.next.text)) d.kind = '拜访'
      if (f && f.cats) d.cats = f.cats.filter((c) => catOpts.includes(c))
      if (f) {
        d.text = '上次约定「' + f.next.text + '」：'
        const who = DB.contacts.find((c) => (f.who || '').startsWith(c.name))
        if (who && !x.who) d.who = [who.name]
      }
    }
    const multi = (k, list, cls = '') => `<div class="opts ${cls}">${list.map((v) => `<button data-act="ffMulti" data-k="${k}" data-v="${esc(v)}" class="${d[k].includes(v) ? 'on' : ''}">${esc(v)}</button>`).join('')}</div>`
    const single = (k, list) => `<div class="opts">${list.map((v) => `<button data-act="ffSet" data-k="${k}" data-v="${esc(v)}" class="${d[k] === v ? 'on' : ''}">${esc(v)}</button>`).join('')}</div>`
    const draw = () => `
      <section class="card form">
        ${seg(
          'ffKind',
          [
            { id: '跟进', name: '跟进（电话 / 企微 / 来电）' },
            { id: '拜访', name: '拜访（上门）' },
          ],
          d.kind,
        )}
        ${
          d.kind === '拜访'
            ? `<div class="checkin"><i>${I('pin', 18)}</i><div><b>已定位到客户地址 120 米内</b><span>${DB.license.addr}</span><span class="m">签到 ${fmt.ymd(TODAY)} ${DB.NOW_TIME} · 保存时记为离开时间</span></div><button class="btn sm" data-act="ffLoc">重新定位</button></div>`
            : `<div class="fld"><span>沟通方式</span>${single('way', WAYS)}</div>`
        }
        <div class="fld"><span>沟通对象</span>${multi('who', DB.contacts.map((c) => c.name))}</div>
      </section>
      <section class="card form">
        <label class="fld"><span>沟通内容 <em>必填</em></span>
          <textarea id="ff-text" rows="5" placeholder="谈了什么、客户怎么说、现场看到了什么。写事实，接手的同事能看懂就行。">${esc(d.text)}</textarea></label>
        <div class="quick">${PHRASES.map((p) => `<button data-act="ffPhrase" data-v="${p}">${p}</button>`).join('')}<button class="voice" data-act="ffVoice">${I('mic', 13)}语音转文字</button></div>
        <div class="fld"><span>现场照片${d.kind === '拜访' ? '（拜访建议至少 1 张）' : ''}</span>
          <div class="phs edit">${d.photos.map((p, i) => `<div class="ph p${(i % 4) + 1}">${I('image', 18)}<span>${p}</span><button data-act="ffPhotoDel" data-i="${i}" aria-label="删除">${I('close', 11)}</button></div>`).join('')}
          ${d.photos.length < 4 ? `<button class="ph add" data-act="ffPhoto">${I('camera', 20)}<span>拍照</span></button>` : ''}</div></div>
      </section>
      <section class="card form">
        <div class="fld"><span>这次的结论 <small>单选，会显示在时间轴上</small></span>${single('result', RESULTS)}</div>
        <div class="fld"><span>客户反馈 <small>可多选</small></span>${multi('tags', FEEDBACK)}</div>
        ${catOpts.length ? `<div class="fld"><span>谈到的品类 <small>已超采购周期的排在前面</small></span>${multi('cats', catOpts)}</div>` : ''}
      </section>
      ${
        tasks.length
          ? `<section class="card form"><div class="fld"><span>顺手关闭任务 <small>勾上的任务保存后记为已完成</small></span>
          <div class="cks">${tasks
            .map((t) => {
              const st = A.taskState(t)
              return `<button class="ck ${d.tasks.includes(t.id) ? 'on' : ''}" data-act="ffMulti" data-k="tasks" data-v="${t.id}"><i>${I('check', 12)}</i><div><b>${esc(t.type)}${tag(st.text, st.tone)}</b><span>${esc(t.text)}</span></div></button>`
            })
            .join('')}</div></div></section>`
          : ''
      }
      <section class="card form">
        <div class="fld"><span>下一步 <small>约好了就写上，到期会出现在待办里</small></span>
          <div class="opts">${NEXT.map((q) => {
            const v = fmt.ymd(TODAY + q[1] * DAY)
            return `<button data-act="ffNext" data-n="${q[1]}" class="${d.nextDay === v ? 'on' : ''}">${q[0]}<small class="num">${v.slice(5)} ${fmt.week(TODAY + q[1] * DAY)}</small></button>`
          }).join('')}
            <label class="dp ${d.nextDay && !quickDay() ? 'on' : ''}">${d.nextDay && !quickDay() ? `${d.nextDay.slice(5)}<small>${fmt.week(DB.D(d.nextDay))}</small>` : `其他<small>选日期</small>`}
              <input type="date" id="ff-nd" value="${d.nextDay}" min="${fmt.ymd(TODAY)}" aria-label="下一步日期"></label>
          </div>
          <input id="ff-nt" placeholder="下次要做什么，例如：带镀锌方管报价上门" value="${esc(d.nextText)}"></div>
      </section>`
    const NEXT = [
      ['明天', 1],
      ['3 天后', 3],
      ['7 天后', 7],
      ['14 天后', 14],
    ]
    const quickDay = () => NEXT.some((q) => fmt.ymd(TODAY + q[1] * DAY) === d.nextDay)
    const pg = A.page({
      id: 'follow',
      title: '添加跟进 / 拜访记录',
      sub: C.short,
      body: draw(),
      foot: `<button class="btn lg minor" data-act="popPage">取消</button><button class="btn lg pri" data-act="ffSave">保存记录</button>`,
    })
    const sync = () => {
      d.text = $('#ff-text', pg).value
      d.nextDay = $('#ff-nd', pg).value
      d.nextText = $('#ff-nt', pg).value
    }
    pg.addEventListener('change', (e) => {
      if (e.target.id === 'ff-nd') redraw()
    })
    // keep=true：调用方已经改过 d 里的输入框字段，不能再被输入框里的旧值盖回去
    const redraw = (keep) => {
      if (!keep) sync()
      const b = $('.pbody', pg)
      const top = b.scrollTop
      b.innerHTML = draw()
      b.scrollTop = top
    }
    Object.assign(A.act, {
      ffKind(v) {
        d.kind = v.v
        redraw()
      },
      ffSet(v) {
        d[v.k] = d[v.k] === v.v && v.k !== 'way' ? '' : v.v
        redraw()
      },
      ffMulti(v) {
        const i = d[v.k].indexOf(v.v)
        if (i >= 0) d[v.k].splice(i, 1)
        else d[v.k].push(v.v)
        redraw()
      },
      ffPhrase(v) {
        sync()
        d.text += (d.text && !/[。；，\s：]$/.test(d.text) ? '；' : '') + v.v
        redraw(true)
      },
      ffVoice: () => A.toast('按住说话，松开后转成文字（原型未接入语音）'),
      ffLoc: () => A.toast('已重新定位：距客户地址 120 米'),
      ffPhoto() {
        d.photos.push(PHOTO_NAMES[d.photos.length % 4])
        redraw()
      },
      ffPhotoDel(v) {
        d.photos.splice(+v.i, 1)
        redraw()
      },
      ffNext(v) {
        sync()
        const day = fmt.ymd(TODAY + +v.n * DAY)
        d.nextDay = d.nextDay === day ? '' : day
        redraw(true)
      },
      ffSave() {
        sync()
        const text = d.text.trim()
        if (text.length < 5) return A.toast('请写一下沟通内容，至少 5 个字')
        if (!d.who.length) return A.toast('请选择沟通对象')
        if (d.nextText.trim() && !d.nextDay) return A.toast('写了下一步，请选一个日期')
        const closed = S.tasks.filter((t) => d.tasks.includes(t.id))
        const time = nowTime()
        closed.forEach((t) => Object.assign(t, { status: '已完成', doneAt: fmt.ymd(TODAY), doneTime: time }))
        S.follows.forEach((f) => delete f.isNew)
        S.follows.unshift({
          id: 'N' + Date.now(),
          day: fmt.ymd(TODAY),
          time,
          kind: d.kind,
          way: d.kind === '拜访' ? '上门拜访' : d.way,
          by: C.owner,
          who: d.who.map((n) => n + ' · ' + DB.contacts.find((c) => c.name === n).role.split(' · ')[0]).join('、'),
          dur: d.kind === '拜访' ? '停留 35 分钟' : '',
          loc: d.kind === '拜访' ? DB.license.addr : '',
          text,
          tags: d.tags.slice(),
          result: d.result,
          next: d.nextDay ? { day: d.nextDay, text: d.nextText.trim() || '再次跟进' } : null,
          task: closed.map((t) => t.type).join('、'),
          cats: d.cats.slice(),
          photos: d.photos.slice(),
          isNew: true,
        })
        A.popPage(true)
        S.tl = 'all'
        A.render()
        A.setTab('timeline', 'sec-tl')
        A.toast(closed.length ? `已保存，并关闭 ${closed.length} 个任务` : '跟进记录已保存')
      },
    })
  }

  /* ================= AI 经营诊断 ================= */
  A.aiCard = () => {
    const head = `<div class="ai-h"><i>${I('spark', 18)}</i><div><h3>AI 经营诊断</h3><p>读取这个客户的成交、往来账、询报价和跟进记录，给出判断和下一步建议</p></div></div>`
    if (!S.ai) return head + `<button class="btn block ai-btn" data-act="ai">${I('spark', 16)}生成 AI 诊断（计 Token）</button><p class="m c">一次约消耗 2,000–3,000 Token，结果保留到下次重新生成</p>`
    if (S.ai === 'loading')
      return head + `<div class="ai-load"><div class="ai-step on">${I('check', 12)}读取近 12 个月成交明细 ${DB.lines.length} 行</div><div class="ai-step on">${I('check', 12)}读取跟进 ${S.follows.length} 条、询报价 ${DB.inquiries.length} 条</div><div class="ai-step run"><span class="spin"></span>正在生成诊断…</div></div>`
    const b = DB.base()
    const after = DB.orders.filter((o) => o.date > DB.D('2026-11-05'))
    const [a6, b6] = DB.rangeOf('m6')
    const s6 = DB.sum(DB.inRange(a6, b6))
    const cats = Array.from(DB.hist('cat').values())
    const lateCats = cats.filter((h) => h.over > 0).sort((x, y) => y.amount - x.amount)
    const soon = Array.from(DB.hist('spec').values())
      .filter((h) => h.cycle && h.silent <= 2 * h.cycle && h.over > 0)
      .sort((x, y) => x.over - y.over)
      .slice(0, 3)
    const lateOrd = DB.orders.find((o) => o.lateDays > 0)
    const li = (list) => `<ul>${list.map((x) => `<li>${x}</li>`).join('')}</ul>`
    return (
      head +
      `<div class="ai-out">
        <div class="ai-verdict">${tag('结论', 'vio')}<b>主力品类集体断购，现在是挽回窗口期</b></div>
        <h4>现状</h4>${li([
          `近 6 个月采购 <b>${fmt.tons(s6.tons, 0)}</b> 吨，但 11-05 之后 ${Math.round((TODAY - DB.D('2026-11-05')) / DAY)} 天只下了 <b>${after.length}</b> 张小单，共 ${fmt.tons(after.reduce((s, o) => s + o.tons, 0))} 吨。`,
          `${cats.length} 个品类里有 <b>${lateCats.length}</b> 个已过采购周期，销售额前三的 ${lateCats.slice(0, 3).map((h) => h.name).join('、')} 全部停了 ${Math.min(...lateCats.slice(0, 3).map((h) => h.over))} 天以上。`,
          '12-03 上门看到友商镀锌方管约 60 吨在库；客户说友商每吨低 30–40 元，并且送货到库。',
        ])}
        <h4>风险</h4>${li([
          `应收逾期 <b>${b.overdueDays}</b> 天、${fmt.wan(b.overdueAmt)}，财务承诺月底前先回 2 万，今天要确认到账。`,
          lateOrd ? `直发订单 ${lateOrd.id} 超预交期 <b>${lateOrd.lateDays}</b> 天还没到货，客户已经催问。交付不解决，谈增量没有说服力。` : '',
        ].filter(Boolean))}
        <h4>机会</h4>${li([
          '客户明确表态：镀锌方管到 4,430 元/吨并保持 30 天账期，可以先切回 30 吨试单。',
          '12-27 客户在企微再次问价，还没有回复。',
          soon.length ? `按采购周期推算，${soon.map((h) => h.name).join('、')} 刚过采购期，适合一起带上报价。` : '',
        ].filter(Boolean))}
        <h4>建议动作</h4>
        <ol class="ai-do">
          <li><b>今天</b>回复企微问价，同时告诉客户直发订单 12-29 发车。<button class="btn sm" data-act="wecom">去回复</button></li>
          <li><b>12-30 上门</b>带镀锌方管、方管报价和账期方案，附一份交付改进说明。<button class="btn sm" data-act="follow" data-plan="F9">记拜访</button></li>
          <li><b>回款</b>2 万到账后再放 30 吨试单的账期；余款 1 月 10 日的节点盯住。<button class="btn sm" data-act="ar">看应收</button></li>
        </ol>
        <div class="ai-f"><span>依据：成交 ${DB.lines.length} 行 · 跟进 ${S.follows.length} 条 · 询报价 ${DB.inquiries.length} 条</span><span>本次消耗 2,318 Token · ${fmt.md(TODAY)} ${DB.NOW_TIME}</span></div>
        <div class="two-btn"><button class="btn" data-act="aiCopy">${I('copy', 14)}复制结论</button><button class="btn" data-act="ai">${I('spark', 14)}重新生成</button></div>
      </div>`
    )
  }
  const aiDraw = () => {
    const el = $('#sec-ai')
    if (el) el.innerHTML = A.aiCard()
  }
  Object.assign(A.act, {
    ai() {
      S.ai = 'loading'
      aiDraw()
      setTimeout(() => {
        S.ai = 'done'
        aiDraw()
      }, 1600)
    },
    aiCopy: () => copy('主力品类集体断购，现在是挽回窗口期', '诊断结论'),
  })
})()
