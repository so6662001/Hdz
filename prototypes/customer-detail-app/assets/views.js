/* 主页面：客户头部 + 三个页签（基本信息 / 企业价值 / 跟进时间轴） */
;(function () {
  'use strict'
  const A = window.A
  const { DB, $, $$, esc, I, fmt, day, tag, empty, note, seg, chips, S } = A
  const { DAY, TODAY, customer: C } = DB

  Object.assign(S, {
    tab: 'base',
    baseTab: 'todo',
    range: 'm',
    custom: { a: DB.D('2026-10-01'), b: TODAY },
    specTab: 'freq',
    dim: 'cat',
    dimAll: false,
    tl: 'all',
    tlMonths: 3,
    ai: '',
    tasks: DB.tasks.map((t) => Object.assign({}, t)),
    follows: DB.follows.slice(),
    reviews: DB.reviews.slice(),
  })

  const card = (o) =>
    `<section class="card ${o.cls || ''}"${o.id ? ` id="${o.id}"` : ''}>${
      o.title ? `<div class="ch"><div><h3>${o.title}</h3>${o.sub ? `<p>${o.sub}</p>` : ''}</div>${o.right || ''}</div>` : ''
    }${o.body}</section>`
  const more = (act, text, v = '') => `<button class="lnk" data-act="${act}" data-v="${v}">${text}${I('right', 14)}</button>`

  /* ---------- 共用的行 ---------- */
  function taskState(t) {
    if (t.status === '已完成') return { text: '已完成', tone: 'ok' }
    const n = Math.round((day(t.due) - TODAY) / DAY)
    return n < 0 ? { text: '逾期 ' + -n + ' 天', tone: 'bad' } : n === 0 ? { text: '今天到期', tone: 'warn' } : { text: '剩 ' + n + ' 天', tone: 'mute' }
  }
  const pendingTasks = () => S.tasks.filter((t) => t.status !== '已完成')
  // 跟进记录里约定的「下一步」：之后还没有新的跟进记录，就算待执行
  function plans() {
    return S.follows
      .filter((f) => f.next && !S.follows.some((x) => x !== f && day(x.day) >= day(f.next.day) && (day(x.day) > day(f.day) || x.time > f.time)))
      .map((f) => ({ day: day(f.next.day), text: f.next.text, from: f }))
      .sort((a, b) => a.day - b.day)
  }
  function taskRow(t) {
    const st = taskState(t)
    return `<div class="task">
      <div class="task-h">${tag(t.type)}${tag(st.text, st.tone)}<span class="sp"></span><span class="m">${esc(t.src)}</span></div>
      <p>${esc(t.text)}</p>
      <div class="task-f"><span class="m">派发 ${t.from.slice(5)} · 截止 ${t.due.slice(5)}</span>
        <button class="btn sm pri" data-act="follow" data-task="${t.id}">记录跟进</button></div>
    </div>`
  }
  function planRow(p) {
    const n = Math.round((p.day - TODAY) / DAY)
    return `<div class="plan">
      <div class="plan-d ${n <= 0 ? 'now' : ''}"><b>${fmt.md(p.day).slice(3)}</b><span>${fmt.md(p.day).slice(0, 2)} 月</span></div>
      <div class="plan-c"><p>${esc(p.text)}</p><span class="m">${fmt.rel(p.day)} · ${fmt.week(p.day)} · 来自 ${p.from.day.slice(5)} ${esc(p.from.way)}记录</span></div>
      <button class="btn sm" data-act="follow" data-plan="${p.from.id}">去跟进</button>
    </div>`
  }
  const ORD_TONE = { 执行中: 'brand', 已完成: 'ok' }
  // 价差 = 价格 − 挂牌价：负数是低于挂牌（让了多少），正数是高于挂牌
  const dnum = (n) => (n === 0 ? '0' : (n > 0 ? '+' : '−') + fmt.num(Math.abs(n), 0))
  const dtone = (n) => (n < 0 ? 'low' : n > 0 ? 'high' : 'flat')
  const dword = (n) => (n < 0 ? '低于挂牌' : n > 0 ? '高于挂牌' : '与挂牌持平')
  const dsub = (n) => (n === 0 ? '与挂牌持平' : '较挂牌 ' + dnum(n))
  const px = (cells) => `<div class="px">${cells.map((c) => `<div class="${c.cls || ''}"><span>${c.k}</span><b class="num">${c.v}</b>${c.sub ? `<em>${c.sub}</em>` : ''}</div>`).join('')}</div>`
  function orderRow(o, compact) {
    const flags = [
      o.lateDays ? tag('超预交期 ' + o.lateDays + ' 天', 'bad') : '',
      o.overdue ? tag('欠款逾期 ' + o.overdue + ' 天', 'bad') : '',
      o.paid > 0 && o.rest > 0 ? tag('部分结算', 'warn') : '',
    ].join('')
    // 两行一单：左边单号、状态和单据属性，右边金额和吨数；整件、数量进订单详情看
    return `<button class="ord" data-act="order" data-id="${o.id}">
      <div class="ord-c">
        <div class="ord-h"><b class="num">${o.id}</b>${tag(o.status, ORD_TONE[o.status])}</div>
        <p class="m"><span class="num">${fmt.ymd(o.date).slice(compact ? 5 : 2)}</span> ${fmt.week(o.date)} · ${o.type.replace('订单', '')} · ${o.settle} · ${o.audit} · ${o.stock}</p>
        ${flags ? `<div class="ord-fl">${flags}</div>` : ''}
      </div>
      <div class="ord-v"><b class="num">${fmt.wan(o.amount)}</b><span class="num">${fmt.tons(o.tons)} 吨</span></div>
      ${I('right', 13, 'go')}
    </button>`
  }
  const WAY_ICON = { 电话: 'phone', 企微: 'chat', 上门拜访: 'pin', 客户来电: 'phone', 客户到访: 'home', 其他: 'edit' }
  const RESULT_TONE = { 有意向: 'ok', 已成交: 'ok', 小单恢复: 'ok', 承诺回款: 'ok', 约定拜访: '', 已报价: '', 需求确认: '', 对账完成: '', 无明确结论: 'mute', 无需求: 'mute' }
  const PHOTO_TONE = ['p1', 'p2', 'p3', 'p4']
  function followCard(f, full) {
    const photos = (f.photos || []).map((p, i) => `<div class="ph ${PHOTO_TONE[i % 4]}">${I(p === '聊天截图' ? 'chat' : 'image', 18)}<span>${esc(p)}</span></div>`).join('')
    return `<div class="fl ${f.kind === '拜访' ? 'visit' : ''}" data-f="${f.id}">
      <div class="fl-h"><span class="way">${I(WAY_ICON[f.way] || 'edit', 13)}${esc(f.way)}</span><b>${esc(f.by)}</b><span class="m">${f.time}${f.dur ? ' · ' + esc(f.dur) : ''}</span>${f.isNew ? tag('刚刚保存', 'ok') : ''}</div>
      <div class="fl-who">${I('user', 12)}${esc(f.who)}</div>
      <p class="fl-t ${full ? '' : 'clamp'}">${esc(f.text)}</p>
      ${!full && f.text.length > 70 ? `<button class="fl-more" data-act="flMore">展开全文</button>` : ''}
      ${photos ? `<div class="phs">${photos}</div>` : ''}
      ${f.loc ? `<div class="fl-loc">${I('pin', 12)}签到：${esc(f.loc)}</div>` : ''}
      ${(f.tags && f.tags.length) || f.result ? `<div class="fl-tags">${f.result ? tag('结论：' + f.result, RESULT_TONE[f.result] || 'mute') : ''}${(f.tags || []).map((t) => tag(t, 'line')).join('')}</div>` : ''}
      ${f.next ? `<div class="fl-next">${I('flag', 13)}<div><b>下一步 · ${f.next.day.slice(5)} ${fmt.week(day(f.next.day))}</b>${esc(f.next.text)}</div></div>` : ''}
      ${f.task || (f.cats && f.cats.length) ? `<div class="fl-ref">${f.task ? `<span>${I('todo', 12)}任务「${esc(f.task)}」</span>` : ''}${f.cats && f.cats.length ? `<span>${I('box', 12)}${f.cats.map(esc).join('、')}</span>` : ''}</div>` : ''}
    </div>`
  }

  /* ---------- 头部 ---------- */
  function hero() {
    const b = DB.base()
    const c0 = DB.contacts[0]
    const pend = S.reviews.find((r) => r.kind === '标签复核' && r.status === '待审核')
    // 下一步：先看跟进记录里约定的动作，没有再看派发的任务
    const pl = plans()[0]
    const tk = pendingTasks().sort((x, y) => day(x.due) - day(y.due))[0]
    const next = pl
      ? { when: fmt.rel(pl.day), text: pl.text, attr: `data-plan="${pl.from.id}"`, late: pl.day < TODAY }
      : tk
        ? { when: taskState(tk).text, text: tk.text, attr: `data-task="${tk.id}"`, late: day(tk.due) < TODAY }
        : null
    const off = C.bind.filter((x) => !x.on)
    return `<section class="hero">
      <div class="hero-id">
        <div class="ava">${C.avatar}</div>
        <div class="hero-name"><h1>${C.name}</h1><p>${C.type} · ${C.district} · 归属 ${C.owner}</p></div>
      </div>
      <div class="hero-tags">
        ${C.tags
          .map((t) =>
            // 正在申请复核的那个标签，直接在标签上标出来
            pend && pend.title.includes('「' + t.t + '」申请')
              ? `<button class="tag ${t.tone} rv-on" data-act="review">${t.t}<i>复核中</i></button>`
              : `<span class="tag ${t.tone}">${t.t}</span>`,
          )
          .join('')}
      </div>
      <div class="state risk">
        <div class="state-h"><i class="dot"></i><b>${C.state}</b><span>AI 经营状态</span><em>最后交易 <b class="num">${fmt.md(b.lastDay)}</b></em></div>
        <p class="state-t">已 <b class="num">${b.gap}</b> 天没下单，平时约 <b class="num">${b.cycle}</b> 天一单${b.overdueCnt ? `；欠款逾期 <b class="num">${b.overdueDays}</b> 天` : ''}</p>
        ${
          next
            ? `<button class="state-n" data-act="follow" ${next.attr}><span>下一步</span><p><em class="${next.late ? 'bad' : ''}">${next.when}</em>${esc(next.text)}</p><i>去跟进${I('right', 12)}</i></button>`
            : `<button class="state-n" data-act="follow"><span>下一步</span><p>还没有约定下一步</p><i>记跟进${I('right', 12)}</i></button>`
        }
      </div>
      <button class="hero-ct" data-act="contacts">
        <i class="ct-ava">${esc(c0.name.slice(0, 1))}</i>
        <div><b>${c0.name}</b><span>${c0.role}</span><em class="num">${c0.phone}</em></div>
        <span class="lnk">共 ${DB.contacts.length} 位${I('right', 14)}</span>
      </button>
      <div class="hero-bind"><span>已绑定</span>${C.bind
        .filter((x) => x.on)
        .map((x) => `<em>${I('check', 11)}${x.name}</em>`)
        .join('')}${off.length ? `<span class="off">未绑定</span>${off.map((x) => `<em class="off">${x.name}</em>`).join('')}` : ''}</div>
    </section>`
  }

  /* ---------- 基本信息 ---------- */
  const kpi = (label, value, tone, sub, act) =>
    `<button class="kpi ${tone}" data-act="${act || 'noop'}"><span class="kl">${label}${I('right', 12)}</span><div class="kn num">${value}</div><p>${sub}</p></button>`

  function viewBase() {
    const b = DB.base()
    const recent = DB.orders.filter((o) => o.date > TODAY - 30 * DAY)
    const led30 = DB.ledger.filter((e) => e.day > TODAY - 30 * DAY)
    const used = b.ar / b.limit
    const tasks = pendingTasks()
    const pl = plans()
    const touch7 = DB.touches.filter((t) => day(t.day) > TODAY - 7 * DAY).length
    const ENT = [
      { id: 'orders', icon: 'doc', name: '销售订单', sub: '近 30 天 ' + recent.length + ' 笔' },
      { id: 'ledger', icon: 'book', name: '客户往来账', sub: '近 30 天 ' + led30.length + ' 笔' },
      { id: 'ar', icon: 'yen', name: '应收款余额表', sub: b.overdueCnt ? b.overdueCnt + ' 笔逾期' : '无逾期', bad: b.overdueCnt > 0 },
      { id: 'quotes', icon: 'quote', name: '询报价记录', sub: DB.inquiries.length + ' 条 · ' + DB.inquiries.filter((q) => q.status === '待报价').length + ' 待报价' },
      { id: 'tlFollow', icon: 'pin', name: '跟进/拜访记录', sub: S.follows.length + ' 条' },
      { id: 'license', icon: 'idcard', name: '关联与营业执照', sub: DB.relations.length + ' 个关联方' },
    ]
    const BT = [
      { id: 'todo', name: '客户待办', n: tasks.length + pl.length },
      { id: 'review', name: '跟进/复核', n: S.reviews.length },
      { id: 'touch', name: '最近互动', n: touch7 },
    ]
    let tabBody = ''
    if (S.baseTab === 'todo')
      tabBody =
        (tasks.length ? `<div class="sub-h">跟进任务<em>${tasks.length}</em></div>` + tasks.map(taskRow).join('') : '') +
        (pl.length ? `<div class="sub-h">约定的下一步<em>${pl.length}</em></div>` + pl.map(planRow).join('') : '') +
        (!tasks.length && !pl.length ? empty('这个客户暂时没有待办', 'todo') : '')
    else if (S.baseTab === 'review')
      tabBody = S.reviews
        .map(
          (r) => `<div class="rv">
          <div class="rv-h">${tag(r.kind)}${tag(r.status, r.status === '待审核' ? 'warn' : 'ok')}<span class="sp"></span><span class="m">${r.day.slice(5)} ${r.time}</span></div>
          <b>${esc(r.title)}</b><p>${esc(r.text)}</p>
          <span class="m">${r.kind === '标签复核' ? '申请人 ' + esc(r.by) + ' · 审核人 ' + esc(r.auditor) : '复核人 ' + esc(r.auditor)}</span>
        </div>`,
        )
        .join('')
    else
      tabBody =
        `<p class="hint">近 7 天 ${touch7} 次互动，共 ${DB.touches.length} 条</p>` +
        DB.touches
          .map(
            (t) => `<div class="tch">
          <div class="tch-ic ${t.ch === '企微' ? 'wx' : 'bag'}">${I(t.ch === '企微' ? 'chat' : 'bag', 16)}</div>
          <div class="tch-c"><div class="tch-h"><b>${esc(t.title)}</b>${t.state ? tag(t.state, 'bad') : ''}<span class="sp"></span><span class="m">${t.day.slice(5)} ${t.time}</span></div>
          <p>${esc(t.text)}</p><span class="m">${t.ch}</span></div>
        </div>`,
          )
          .join('') +
        `<button class="btn block ghost" data-act="wecom">${I('chat', 15)}打开企微回复</button>`

    return `
    <section class="card kpis" id="sec-kpi">
      ${kpi('断单 / 周期', `${b.gap}<i>/</i>${b.cycle}<small>天</small>`, 'bad', `平时约 ${b.cycle} 天下一单`, 'goValue')}
      ${kpi('近12月量 / 毛利', `${fmt.tons(b.tons, 1)}<small>吨</small>`, '', `毛利 <b class="num">${fmt.wan(b.profit)}</b> · 单吨 ${fmt.ppt(b.profit / b.tons)} 元`, 'goValue')}
      ${kpi('逾期', b.overdueCnt ? `${b.overdueDays}<small>天</small>` : '无', b.overdueCnt ? 'bad' : 'ok', b.overdueCnt ? `${b.overdueCnt} 笔欠款 · <b class="num">${fmt.wan(b.overdueAmt)}</b>` : '没有到期未回的款', 'ar')}
      ${kpi('赊账比 / 账期', `${Math.round(b.creditShare * 100)}<small>%</small><i>/</i>${b.term}<small>天</small>`, '', '近 12 月赊账金额占比', 'ar')}
    </section>

    ${card({
      id: 'sec-fin',
      cls: 'fin',
      title: '资金与信用',
      right: more('ar', '应收余额表'),
      body: `
      <div class="fin-top">
        <div><span>应收总额（元）</span><b class="num ${b.total > 0 ? '' : 'ok'}">${fmt.yuan(b.total)}</b></div>
        ${b.overdueCnt ? tag('逾期 ' + b.overdueDays + ' 天', 'bad') : tag('无逾期', 'ok')}
      </div>
      <div class="fin-eq"><span>应收账款 <b class="num">${fmt.yuan(b.ar)}</b></span><i>−</i><span>预收账款 <b class="num">${fmt.yuan(b.pre)}</b></span></div>
      <div class="fin-grid">
        <div><span>已订货金额</span><b class="num">${fmt.yuan(b.ordered)}</b></div>
        <div><span>账期</span><b class="num">${b.term}<small> 天</small></b></div>
        <div><span>信用额度</span><b class="num">${fmt.yuan(b.limit)}</b></div>
      </div>
      <div class="credit">
        <div class="credit-h"><span>剩余信用额度</span><b class="num ${b.left < 0 ? 'bad' : ''}">${fmt.yuan(b.left)}</b></div>
        <div class="bar"><i class="${used > 0.8 ? 'bad' : ''}" style="width:${Math.min(100, Math.max(2, used * 100)).toFixed(1)}%"></i></div>
        <div class="credit-f"><span>已占用 ${fmt.pct(used)}</span><span>${b.left < 0 ? '已超额，新单需要审批' : '额度内可直接开欠款单'}</span></div>
      </div>`,
    })}

    <section class="card ent" id="sec-ent">
      ${ENT.map(
        (e) => `<button data-act="${e.id}"><i>${I(e.icon, 20)}</i><b>${e.name}</b><span class="${e.bad ? 'bad' : ''}">${e.sub}</span></button>`,
      ).join('')}
    </section>

    ${card({
      id: 'sec-orders',
      title: '近期交易',
      sub: `近 30 天 ${recent.length} 笔 · ${fmt.tons(recent.reduce((s, o) => s + o.tons, 0))} 吨`,
      right: more('orders', '全部订单'),
      body: recent.length ? recent.slice(0, 3).map((o) => orderRow(o, true)).join('') : empty('近 30 天没有订单'),
    })}

    <section class="card" id="sec-todo">
      ${seg('baseTab', BT, S.baseTab, 'line')}
      <div class="bt-body">${tabBody}</div>
    </section>`
  }

  /* ---------- 企业价值 ---------- */
  const delta = (cur, prev) => {
    if (prev == null || !prev) return ''
    const d = (cur - prev) / Math.abs(prev)
    return `<em class="delta ${d >= 0 ? 'up' : 'dn'}">较上期 ${d >= 0 ? '+' : '−'}${Math.abs(d * 100).toFixed(0)}%</em>`
  }
  function specLists() {
    const H = Array.from(DB.hist('spec').values())
    const all = H.reduce((s, h) => s + h.tons, 0)
    const soon = H.filter((h) => h.cycle && h.silent <= 2 * h.cycle && h.over > -15)
    return {
      count: H.length,
      all,
      freq: H.slice().sort((a, b) => b.buys - a.buys || b.tons - a.tons).slice(0, 7),
      vol: H.slice().sort((a, b) => b.tons - a.tons).slice(0, 7),
      soon: soon.filter((h) => h.over > 0).sort((a, b) => a.over - b.over).concat(soon.filter((h) => h.over <= 0).sort((a, b) => b.over - a.over)).slice(0, 8),
    }
  }
  function specRow(h, kind, i, all) {
    let line
    if (kind === 'freq') line = `买过 <b>${h.buys}</b> 回 · 约 ${h.cycle} 天一回 · ${fmt.tons(h.tons)} 吨`
    else if (kind === 'vol') line = `<b>${fmt.tons(h.tons)}</b> 吨 · 占吨 ${fmt.pct(h.tons / all)} · 单吨净利 <span class="${h.ppt < 0 ? 'bad' : ''}">${fmt.ppt(h.ppt)}</span> 元`
    else line = `${h.over > 0 ? `<b class="bad">已超期 ${h.over} 天</b>` : `<b class="ok">约 ${-h.over} 天后</b>`} · 上次 ${fmt.ymd(h.last)} · 约 ${h.cycle} 天一回`
    return `<button class="spec" data-act="spec" data-k="${esc(h.key)}"><i class="rk ${i < 3 ? 'top' : ''}">${i + 1}</i><div><b>${esc(h.name)}<small>${esc(h.sub)}</small></b><p>${line}</p></div>${I('right', 14, 'go')}</button>`
  }
  function overTag(h) {
    if (h.over == null) return '<span class="m">—</span>'
    return h.over > 0 ? tag('已超期 ' + h.over + ' 天', 'bad') : tag('约 ' + -h.over + ' 天后', 'ok')
  }
  function goodsRow(g, i) {
    const h = g.h
    return `<div class="gd">
      <div class="gd-h"><i class="rk ${i < 3 ? 'top' : ''}">${i + 1}</i><b>${esc(g.name)}${g.sub ? `<small>${esc(g.sub)}</small>` : ''}</b><span class="sp"></span>${overTag(h)}</div>
      <div class="gd-w">
        <div><span>销售额 <em>${fmt.pct(g.wAmount)}</em></span><b class="num">${fmt.wan(g.amount)}</b><div class="bar"><i style="width:${(g.wAmount * 100).toFixed(1)}%"></i></div></div>
        <div><span>销量 <em>${fmt.pct(g.wTons)}</em></span><b class="num">${fmt.tons(g.tons)}<small>吨</small></b><div class="bar lt"><i style="width:${(g.wTons * 100).toFixed(1)}%"></i></div></div>
        <div><span>单吨净利</span><b class="num ${g.ppt < 0 ? 'bad' : ''}">${fmt.ppt(g.ppt)}<small>元</small></b></div>
      </div>
      <div class="gd-f">
        <span>${h.cycle ? '约 ' + h.cycle + ' 天一回' : '只买过一次'} · ${g.cnt} 次 · 上次 ${fmt.md(h.last)}</span>
        <span class="gd-a">${S.dim !== 'spec' ? `<button class="lnk" data-act="drillSpec" data-k="${esc(g.key)}">规格${I('right', 12)}</button>` : ''}<button class="lnk" data-act="drillDeal" data-k="${esc(g.key)}">明细${I('right', 12)}</button></span>
      </div>
    </div>`
  }

  const ANCHORS = [
    ['sec-metric', '经营表现'],
    ['sec-score', 'AI 评分'],
    ['sec-trend', '采购趋势'],
    ['sec-spec', '规格洞察'],
    ['sec-last', '最近采购'],
    ['sec-goods', '常买货品'],
    ['sec-task', '跟进任务'],
    ['sec-hist', '跟进历史'],
    ['sec-ai', 'AI 诊断'],
  ]
  // 分区导航跟着滚动走：吸顶后多出一个「当前时间范围」，当前分区高亮
  function spy() {
    const nav = $('#anchors')
    if (!nav) return
    const body = $('#body')
    const top = body.getBoundingClientRect().top
    const tabsH = $('#tabs').offsetHeight
    nav.classList.toggle('stuck', nav.getBoundingClientRect().top - top <= tabsH + 0.5)
    const btns = $$('button:not(.rg)', nav)
    let cur = btns[0]
    btns.forEach((b) => {
      const el = document.getElementById(b.dataset.v)
      if (el && el.getBoundingClientRect().top - top <= tabsH + nav.offsetHeight + 24) cur = b
    })
    if (body.scrollTop + body.clientHeight >= body.scrollHeight - 2) cur = btns[btns.length - 1]
    if (cur.classList.contains('on')) return
    btns.forEach((b) => b.classList.toggle('on', b === cur))
    const box = nav.firstElementChild
    box.scrollLeft = cur.offsetLeft - (box.clientWidth - cur.offsetWidth) / 2
  }

  function viewValue() {
    const [a, b] = DB.rangeOf(S.range, S.custom)
    const span = Math.round((b - a) / DAY) + 1
    const ls = DB.inRange(a, b)
    const s = DB.sum(ls)
    const prev = a - span * DAY >= DB.START ? DB.sum(DB.inRange(a - span * DAY, a - DAY)) : null
    const tr = DB.trend(a, b)
    const rangeName = DB.RANGES.find((r) => r.id === S.range).name
    const rangeText = fmt.ymd(a) + ' ~ ' + fmt.ymd(b)
    const sp = specLists()
    const SP = [
      { id: 'freq', name: '常采购', n: sp.freq.length, d: '按买过的回数排（同一天多单算一回）' },
      { id: 'vol', name: '用量大', n: sp.vol.length, d: '按吨排，报价与备货看这栏' },
      { id: 'soon', name: '即将采购', n: sp.soon.length, d: '按各自周期推算，刚超期的排最前' },
    ]
    const spCur = SP.find((x) => x.id === S.specTab)

    // 最近一次采购
    const lastDay = DB.lines[DB.lines.length - 1].day
    const lastLs = DB.lines.filter((l) => l.day === lastDay).sort((x, y) => y.tons - x.tons)
    const lastSum = DB.sum(lastLs)
    const HS = DB.hist('spec')
    const isFirst = (l) => HS.get(DB.DIMS.spec.key(l)).buys === 1
    const firstN = lastLs.filter(isFirst).length
    const lastDiff = Math.round(lastLs.reduce((t, l) => t + l.diff * l.tons, 0) / lastSum.tons)

    // 常买货品
    const dimName = DB.DIMS[S.dim].name
    const rows = DB.group(ls, S.dim)
    const topW = rows.slice().sort((x, y) => y.tons - x.tons)[0]
    const topA = rows[0]
    const late = rows.filter((g) => g.h.over > 0)
    const shown = S.dimAll ? rows : rows.slice(0, 5)

    const pending = pendingTasks()
    const ppts = tr.map((k) => k.ppt)

    // 经营表现的一句结论：量和利各自比上期变了 5% 以上才算变化
    const dT = prev && prev.tons ? s.tons / prev.tons - 1 : null
    const dP = prev && prev.profit > 0 ? s.profit / prev.profit - 1 : null
    const verdict =
      !s.lines || dT == null || dP == null
        ? null
        : dT <= -0.05 && dP <= -0.05
          ? ['量利齐降', 'bad']
          : dT >= 0.05 && dP >= 0.05
            ? ['量利齐升', 'ok']
            : dT >= 0.05 && dP <= -0.05
              ? ['量增利减', 'warn']
              : dT <= -0.05 && dP >= 0.05
                ? ['量减利增', '']
                : ['与上期持平', '']

    // 采购趋势的一句结论：按周、按月时才有意义
    const peak = tr.reduce((m, k) => (k.tons > m.tons ? k : m), tr[0])
    const lastK = tr[tr.length - 1]
    const unit = span <= 100 ? '当周' : ''
    const trendLead =
      span > 14 && tr.length >= 3 && peak !== lastK && peak.tons > 0
        ? `<p class="lead">最高在 ${peak.label}${unit}，<b class="num">${fmt.tons(peak.tons, 1)}</b> 吨；${
            lastK.tons > 0 ? `最近一期（${lastK.label}${unit}）<b class="num">${fmt.tons(lastK.tons, 1)}</b> 吨，是最高时的 <b class="num">${Math.round((lastK.tons / peak.tons) * 100)}%</b>` : `最近一期（${lastK.label}${unit}）没有采购`
          }</p>`
        : ''

    // 短范围里采购日太少时，权重和周期都没法看，给一个一键切到近6月的提示
    const m6 = S.range === 'm6' || S.range === 'y' ? null : DB.sum(DB.inRange(...DB.rangeOf('m6')))
    const thin = m6 && s.days < 3 && m6.days > s.days
    const thinTip = thin
      ? `<div class="range-tip">${I('info', 14)}<p>${s.days ? `${rangeName}只有 <b>${s.days}</b> 个采购日、<b class="num">${fmt.tons(s.tons)}</b> 吨，货品权重和趋势参考意义不大。` : `${rangeName}没有采购记录。`}近6月有 <b>${m6.days}</b> 个采购日。</p><button class="btn sm pri" data-act="range" data-v="m6">看近6月</button></div>`
      : ''

    return `
    <section class="card rangebar" id="sec-range">
      ${seg('range', DB.RANGES, S.range)}
      <button class="daterange" data-act="customRange">${I('cal', 14)}<b class="num">${rangeText}</b><span>共 ${span} 天</span>${I('down', 14)}</button>
      ${thinTip}
      <div class="prof" id="sec-prof"><span>行业<b>${C.industry}</b></span><span>区域<b>${C.region}</b></span><span>归属销售<b>${C.owner}</b></span></div>
    </section>

    <nav class="anchors" id="anchors"><div class="chips">
      <button class="rg" data-act="anchor" data-v="sec-range">${I('cal', 13)}${rangeName}</button>
      ${ANCHORS.map((x, i) => `<button data-act="anchor" data-v="${x[0]}" class="${i ? '' : 'on'}">${x[1]}</button>`).join('')}
    </div></nav>

    ${card({
      id: 'sec-metric',
      title: '经营表现',
      sub: rangeName + ' · ' + rangeText,
      right: verdict ? tag(verdict[0], verdict[1], 'lg') : '',
      body: s.lines
        ? `<div class="mt-top">
        <div><span>采购量</span><b class="num">${fmt.tons(s.tons, s.tons >= 100 ? 1 : 3)}<small>吨</small></b>${delta(s.tons, prev && prev.tons)}</div>
        <div><span>业务净利</span><b class="num ${s.profit < 0 ? 'bad' : ''}">${fmt.wan(s.profit)}</b>${delta(s.profit, prev && prev.profit)}</div>
      </div>
      <div class="mt-row">
        <div><span>单吨净利</span><b class="num ${s.ppt < 0 ? 'bad' : ''}">${fmt.ppt(s.ppt)}<small>元</small></b>${window.Charts.spark(ppts)}</div>
        <div><span>采购间隔</span><b class="num">${s.gap == null ? '—' : s.gap}<small>${s.gap == null ? '' : '天'}</small></b><em>${s.days} 个采购日</em></div>
        <div><span>平均账期</span><b class="num">${s.term}<small>天</small></b><em>${s.orders} 单</em></div>
      </div>`
        : empty(rangeName + '没有采购记录，换个时间范围看看', 'bars'),
    })}

    ${card({
      id: 'sec-score',
      title: 'AI 评分',
      sub: '每天凌晨按近 12 个月数据更新，不随上面的时间范围变化',
      body: `<div class="sc">
        <div><span>潜力分</span><b class="num">${C.potential.toFixed(2)}<small>/ 10</small></b><div class="bar"><i style="width:${C.potential * 10}%"></i></div><em>同级客户前 12%</em></div>
        <div><span>流失分</span><b class="num bad">${C.churn}<small>/ 100</small></b><div class="bar"><i class="bad" style="width:${C.churn}%"></i></div><em class="bad">高于 60 为高风险</em></div>
        <div><span>复购信号</span><b>${tag(C.signal, 'bad', 'lg')}</b><em>主力品类已断购</em></div>
        <div><span>复购概率</span><b class="num">${Math.round(C.repurchase * 100)}<small>%</small></b><div class="bar"><i class="warn" style="width:${C.repurchase * 100}%"></i></div><em>未来 30 天主力品类回单</em></div>
      </div>`,
    })}

    ${card({
      id: 'sec-trend',
      title: '采购趋势',
      sub: rangeName + ' · ' + (span <= 14 ? '按天' : span <= 100 ? '按周' : '按月'),
      right: `<div class="legend"><span><i class="sw s-bar"></i>采购吨</span><span><i class="sw s-ln"></i>采购额(万)</span></div>`,
      body: s.lines ? `${trendLead}<div class="axis-u"><span>吨</span><span>万</span></div><div class="chart" id="ch-trend"></div>` : empty(rangeName + '没有采购记录', 'bars'),
    })}

    ${card({
      id: 'sec-spec',
      title: '规格洞察 · 带什么货去谈',
      sub: `近 12 个月共 ${sp.count} 个规格（品类 · 规格 · 材质）`,
      body: `${seg('specTab', SP, S.specTab)}
        <p class="hint">${spCur.d}</p>
        <div class="specs">${sp[S.specTab].length ? sp[S.specTab].map((h, i) => specRow(h, S.specTab, i, sp.all)).join('') : empty('暂时没有到采购期的规格')}</div>
        <details class="rule"><summary>${I('info', 13)}这三栏是怎么算的</summary><p>常采购按去重下单日数排（同一天开几张单算一回买）；用量大按吨排；即将采购 = 上次采购日 + 该规格自己的采购周期。静默超过 2 个周期的算法失准、不进队列。点任意规格可看构成它的成交单据。</p></details>`,
    })}

    ${card({
      id: 'sec-last',
      title: '最近一次采购清单',
      sub: `${fmt.ymd(lastDay)} · ${lastSum.orders} 张单 · ${lastLs.length} 个规格<br>${fmt.tons(lastSum.tons)} 吨 · ${fmt.wan(lastSum.amount)} · 单吨净利 ${fmt.ppt(lastSum.ppt)} 元`,
      right: `<button class="btn sm" data-act="dayOrders" data-d="${lastDay}">当天全部单据</button>`,
      body: `${firstN ? note('warn', `这次有 <b>${firstN}</b> 个规格是第一次买：可能是试单或从别家转过来的货，值得当面问清用途与后续用量。`) : ''}
        <p class="px-sum">${I('tag', 13)}<span>成交价平均${lastDiff === 0 ? '与挂牌价持平' : `${lastDiff < 0 ? '低于' : '高于'}挂牌 <b class="num">${Math.abs(lastDiff)}</b> 元/吨`}</span><em>按吨加权</em></p>
        <div class="lp">${lastLs
          .map((l) => {
            const h = HS.get(DB.DIMS.spec.key(l))
            const today = DB.listPrice(l.cat, DB.TODAY)
            return `<button class="lp-i" data-act="order" data-id="${l.order.id}">
            <div class="lp-h"><b>${esc(l.cat)} ${esc(l.spec)}<small>${l.mat}</small></b>${isFirst(l) ? tag('首次采购', 'warn') : tag('常买 · 约 ' + h.cycle + ' 天一回', 'mute')}</div>
            ${px([
              { k: '实际成交价', v: fmt.num(l.price, 0) },
              { k: '当日挂牌价', v: fmt.num(l.list, 0) },
              { k: '价差', v: dnum(l.diff), sub: dword(l.diff), cls: 'd ' + dtone(l.diff) },
            ])}
            <p class="px-ref">今日挂牌 <b class="num">${fmt.num(today, 0)}</b>，按这次价差折算 <b class="num">${fmt.num(today + l.diff, 0)}</b></p>
            <div class="lp-g">
              <div><span>销量</span><b class="num">${fmt.tons(l.tons)}吨</b></div>
              <div><span>金额</span><b class="num">${fmt.wan(l.amount)}</b></div>
              <div><span>单吨净利</span><b class="num ${l.ppt < 0 ? 'bad' : ''}">${fmt.ppt(l.ppt)}元</b></div>
              <div><span>结算</span><b>${l.order.settle}</b></div>
            </div>
            <div class="lp-f"><span class="m num">${l.order.id}</span>${I('right', 13, 'go')}</div>
          </button>`
          })
          .join('')}</div>
        <details class="rule"><summary>${I('info', 13)}价差怎么看</summary><p>价格单位都是元/吨。价差 = 实际成交价 − 开单当天的挂牌价，负数表示比挂牌低了多少。「按这次价差折算」= 今天的挂牌价 + 这次的价差，是照上次让价幅度算出来的数，不是系统建议价；报价前还要看询报价记录里客户的期望价和友商报价。</p></details>`,
    })}

    ${card({
      id: 'sec-goods',
      title: '常买货品 · 权重与采购周期',
      sub: rows.length ? `${rangeName} · ${rows.length} 个${dimName} · ${fmt.tons(s.tons, s.tons >= 100 ? 1 : 3)} 吨 · ${fmt.wan(s.amount)} · ${s.orders} 单` : rangeName + '没有采购记录',
      body: `${seg(
        'dim',
        Object.keys(DB.DIMS).map((k) => ({ id: k, name: DB.DIMS[k].name })),
        S.dim,
      )}
      ${
        rows.length
          ? `<ul class="pts">
          ${
            topW !== topA
              ? `<li class="p-warn">走量最大的是「${esc(topW.name)}」（占吨 ${fmt.pct(topW.wTons)}），销售额最高的是「${esc(topA.name)}」（占额 ${fmt.pct(topA.wAmount)}），报价和备货要分开看。</li>`
              : `<li>「${esc(topA.name)}」走量和销售额都是第一（占额 ${fmt.pct(topA.wAmount)}、占吨 ${fmt.pct(topA.wTons)}），是这个客户的基本盘。</li>`
          }
          ${late.length ? `<li class="p-bad"><b>${late.length}</b> 个${dimName}已超过采购周期没来：${late.slice(0, 3).map((g) => esc(g.name)).join('、')}${late.length > 3 ? ' 等' : ''}。建议优先带这些货去报价。</li>` : ''}
        </ul>
        <div class="gds">${shown.map(goodsRow).join('')}</div>
        ${rows.length > 5 ? `<button class="btn block ghost" data-act="dimAll">${S.dimAll ? '收起' : `展开全部 ${rows.length} 个${dimName}`}${I('down', 14, S.dimAll ? 'flip' : '')}</button>` : ''}
        <details class="rule"><summary>${I('info', 13)}权重和周期是怎么算的</summary><p>额权重 = 该${dimName}销售额 ÷ 客户总销售额；重量权重同理按吨数。采购周期 = 该${dimName}（末次 − 首次）÷（去重下单日数 − 1），同一天多单只算一次采购；只买过一次的不推算周期。周期按近 12 个月全部记录推算，不随时间范围变化。</p></details>`
          : empty('换个时间范围看看', 'bars')
      }`,
    })}

    ${card({
      id: 'sec-task',
      title: `该客户跟进任务<em class="cnt">${pending.length}</em>`,
      body: pending.length ? pending.map(taskRow).join('') : empty('任务都处理完了', 'todo'),
    })}

    ${card({
      id: 'sec-hist',
      title: `跟进历史<em class="cnt">${S.follows.length}</em>`,
      right: `<button class="btn sm" data-act="follow">${I('plus', 13)}记一笔跟进</button>`,
      body: S.follows.length
        ? `<div class="mini-tl">${S.follows
            .slice(0, 3)
            .map(
              (f) => `<div class="mini"><i></i><div><div class="mini-h"><b>${f.day.slice(5)}</b><span class="way">${I(WAY_ICON[f.way] || 'edit', 12)}${esc(f.way)}</span><span class="m">${esc(f.by)}</span>${f.result ? tag(f.result, RESULT_TONE[f.result] || 'mute') : ''}</div><p>${esc(f.text)}</p></div></div>`,
            )
            .join('')}</div>
          <button class="btn block ghost" data-act="tlFollow">查看完整跟进时间轴${I('right', 14)}</button>`
        : `<p class="hint">还没有跟进记录。客户来电、路过顺访这类沟通也建议随手记一笔，接手的同事才知道谈到哪了。</p>`,
    })}

    <section class="card ai" id="sec-ai">${A.aiCard ? A.aiCard() : ''}</section>`
  }

  function mountValue() {
    const el = $('#ch-trend')
    if (!el) return
    const [a, b] = DB.rangeOf(S.range, S.custom)
    const tr = DB.trend(a, b)
    window.Charts.combo(el, {
      labels: tr.map((k) => k.label),
      tips: tr.map((k) => k.tip),
      bar: tr.map((k) => k.tons),
      line: tr.map((k) => k.amount / 1e4),
      barName: '采购吨',
      lineName: '采购额',
      fmtBar: (v) => fmt.tons(v) + ' 吨',
      fmtLine: (v) => v.toFixed(2) + ' 万',
      extra: (i) => `<div><i class="sw"></i>单吨净利<span>${tr[i].ppt == null ? '—' : fmt.ppt(tr[i].ppt) + ' 元'}</span></div>`,
    })
  }

  /* ---------- 跟进时间轴 ---------- */
  const TL = {
    follow: { name: '跟进拜访', icon: 'chat' },
    task: { name: '任务', icon: 'todo' },
    trade: { name: '交易', icon: 'doc' },
    quote: { name: '询报价', icon: 'quote' },
    pay: { name: '回款', icon: 'yen' },
    touch: { name: '互动', icon: 'bag' },
    change: { name: '变更', icon: 'swap' },
  }
  const Q_TONE = { 待报价: 'warn', 已成交: 'ok', 未成交: 'mute' }
  // 时间轴上只有跟进记录是卡片，其余事件都是平铺的一两行：标题、标签、时间在同一行
  function tlBody(e) {
    if (e.type === 'follow') return followCard(e.f)
    const tm = `<time class="num">${e.time}</time>`
    const go = I('right', 13, 'go')
    if (e.type === 'task') {
      const t = e.task
      const st = taskState(t)
      return e.phase === '派发'
        ? `<div class="tn"><div class="tn-h"><b>任务派发 · ${esc(t.type)}</b>${tag(st.text, st.tone)}${tm}</div><p>${esc(t.text)}</p><div class="tn-f"><span class="m">${esc(t.src)} · 截止 ${t.due.slice(5)}</span>${
            t.status !== '已完成' ? `<button class="btn sm pri" data-act="follow" data-task="${t.id}">记录跟进</button>` : ''
          }</div></div>`
        : `<div class="tn"><div class="tn-h"><b>任务完成 · ${esc(t.type)}</b>${tag('已完成', 'ok')}${tm}</div><p class="m">已通过跟进记录关闭</p></div>`
    }
    if (e.type === 'trade') {
      if (e.order) {
        const o = e.order
        return `<button class="tn tap" data-act="order" data-id="${o.id}"><div class="tn-h"><b>下单 · ${o.type}</b>${tag(o.status, ORD_TONE[o.status])}${o.lateDays ? tag('超预交期 ' + o.lateDays + ' 天', 'bad') : ''}${o.overdue ? tag('欠款逾期', 'bad') : ''}${tm}${go}</div>
          <p><span class="num">${fmt.tons(o.tons)}</span> 吨 · <span class="num">${fmt.wan(o.amount)}</span> · ${o.settle}</p><p class="m num">${o.id}</p></button>`
      }
      return `<button class="tn tap roll" data-act="weekOrders" data-w="${e.week}"><div class="tn-h"><b>当周成交 ${e.orders.length} 单</b><span class="m num">${fmt.md(e.week)} ~ ${fmt.md(e.week + 6 * DAY)}</span>${go}</div><p><span class="num">${fmt.tons(e.tons, 1)}</span> 吨 · <span class="num">${fmt.wan(e.amount)}</span></p></button>`
    }
    if (e.type === 'pay') {
      if (e.alert) return `<div class="tn warn"><div class="tn-h"><b>${esc(e.title)}</b>${tag('预警', 'bad')}${tm}</div><p>${esc(e.text)}</p><div class="tn-f"><span class="m">系统</span><button class="btn sm" data-act="ar">看应收</button></div></div>`
      if (e.pay) return `<button class="tn tap" data-act="ledger"><div class="tn-h"><b>${e.pay.kind} <span class="num ok">${fmt.yuan(e.pay.credit)}</span></b>${tm}${go}</div><p class="m">${esc(e.pay.memo)}</p></button>`
      return `<button class="tn tap roll" data-act="ledger"><div class="tn-h"><b>当周回款 ${e.pays.length} 笔</b><span class="m num">${fmt.md(e.week)} ~ ${fmt.md(e.week + 6 * DAY)}</span>${go}</div><p><span class="num ok">${fmt.wan(e.amount)}</span></p></button>`
    }
    if (e.type === 'quote') {
      const q = e.q
      return `<button class="tn tap" data-act="quote" data-id="${q.id}"><div class="tn-h"><b>询价 · ${esc(q.src)}</b>${tag(q.status, Q_TONE[q.status])}${tm}${go}</div>
        <p>${q.items.map((i) => esc(i.name) + ' ' + fmt.tons(i.tons, i.tons % 1 ? 3 : 0) + ' 吨').join('；')}${q.items[0].price && q.items.length === 1 ? ' · 报 ' + fmt.num(q.items[0].price, 0) + ' 元/吨（' + dsub(q.items[0].diff) + '）' : ''}</p>
        ${q.note ? `<p class="m">${esc(q.note)}</p>` : ''}</button>`
    }
    if (e.type === 'touch') {
      const t = e.touch
      return `<div class="tn"><div class="tn-h"><b>${esc(t.title)}</b>${tag(t.ch)}${t.state ? tag(t.state, 'bad') : ''}${tm}</div><p>${esc(t.text)}</p>${
        t.state ? `<div class="tn-f"><span class="m">客户在等回复</span><button class="btn sm pri" data-act="wecom">去回复</button></div>` : ''
      }</div>`
    }
    return `<div class="tn"><div class="tn-h"><b>${esc(e.title)}</b>${tm}</div><p>${esc(e.text)}</p><p class="m">${esc(e.by)}</p></div>`
  }

  function viewTimeline() {
    const ev = DB.timeline(S)
    const cnt = {}
    ev.forEach((e) => (cnt[e.type] = (cnt[e.type] || 0) + 1))
    const F = [{ id: 'all', name: '全部', n: ev.length }].concat(Object.keys(TL).map((k) => ({ id: k, name: TL[k].name, n: cnt[k] || 0 })))
    const list = ev.filter((e) => S.tl === 'all' || e.type === S.tl)

    // 概览
    const fs = S.follows.slice().sort((x, y) => day(y.day) - day(x.day) || (x.time < y.time ? 1 : -1))
    const last = fs[0]
    const gap = last ? Math.round((TODAY - day(last.day)) / DAY) : null
    const f90 = fs.filter((f) => day(f.day) > TODAY - 90 * DAY)
    const pl = plans()
    const w0 = DB.weekStart(TODAY)
    const weeks = []
    for (let i = 11; i >= 0; i--) {
      const a = w0 - i * 7 * DAY
      const n = fs.filter((f) => day(f.day) >= a && day(f.day) < a + 7 * DAY).length
      weeks.push({ a, n })
    }
    const covered = weeks.filter((w) => w.n).length
    const late = gap != null && gap > C.followRule

    // 按月分组；只展开最近几个月，其余点「更早」再加载
    const months = []
    list.forEach((e) => {
      const k = fmt.ymd(e.day).slice(0, 7)
      let m = months[months.length - 1]
      if (!m || m.k !== k) months.push((m = { k, items: [] }))
      m.items.push(e)
    })
    const shown = S.tl === 'all' || S.tl === 'trade' || S.tl === 'pay' ? months.slice(0, S.tlMonths) : months
    const rest = months.length - shown.length

    const monthHtml = shown
      .map((m) => {
        let prev = null
        const fc = m.items.filter((e) => e.type === 'follow').length
        return `<div class="tl-m"><div class="tl-mh"><b>${m.k.slice(0, 4)} 年 ${+m.k.slice(5)} 月</b><span>${m.items.length} 条记录${S.tl === 'all' ? ' · 跟进 ' + fc + ' 次' : ''}</span></div>
        <ul class="tl">${m.items
          .map((e) => {
            const first = prev !== e.day
            prev = e.day
            return `<li class="tl-i t-${e.type}${e.alert ? ' alert' : ''}${e.f && e.f.kind === '拜访' ? ' visit' : ''}">
            <div class="tl-d">${first ? `<b class="num">${fmt.md(e.day).slice(3)}</b><span>${fmt.week(e.day)}</span>` : ''}</div>
            <div class="tl-x"><i>${I(e.f ? WAY_ICON[e.f.way] || 'chat' : TL[e.type].icon, 12)}</i></div>
            <div class="tl-c">${tlBody(e)}</div>
          </li>`
          })
          .join('')}</ul></div>`
      })
      .join('')

    return `
    <section class="card tls" id="sec-tls">
      <div class="tls-g">
        <div><span>最近跟进</span><b class="num ${late ? 'bad' : ''}">${gap == null ? '—' : gap === 0 ? '今天' : gap + '<small>天前</small>'}</b><em>${last ? last.day.slice(5) + ' ' + esc(last.way) : '还没有记录'}</em></div>
        <div><span>近 90 天跟进</span><b class="num">${f90.length}<small>次</small></b><em>${f90.length > 1 ? '平均 ' + Math.round(90 / f90.length) + ' 天一次' : '次数偏少'}</em></div>
        <div><span>下一步计划</span><b class="num">${pl.length ? fmt.rel(pl[0].day) : '—'}</b><em>${pl.length ? esc(pl[0].text.slice(0, 9)) + (pl[0].text.length > 9 ? '…' : '') : '没有约定下一步'}</em></div>
      </div>
      <div class="wk">
        <div class="wk-h"><span>近 12 周跟进覆盖</span><b>${covered} / 12 周</b></div>
        <div class="wk-c">${weeks.map((w) => `<i class="${w.n ? (w.n > 1 ? 'n2' : 'n1') : ''}" title="${fmt.md(w.a)} 当周 ${w.n} 次"></i>`).join('')}</div>
        <div class="wk-f"><span>${fmt.md(weeks[0].a)}</span><span class="${late ? 'bad' : 'ok'}">${C.level} 级客户要求每 ${C.followRule} 天至少跟进 1 次${late ? '，已超 ' + (gap - C.followRule) + ' 天' : '，当前达标'}</span><span>本周</span></div>
      </div>
    </section>

    ${
      pl.length
        ? card({ id: 'sec-plan', title: `待执行的下一步<em class="cnt">${pl.length}</em>`, sub: '来自跟进记录里约定的下次动作', body: pl.map(planRow).join('') })
        : ''
    }

    <div class="tl-filter" id="sec-tl">${chips('tl', F, S.tl)}</div>
    ${
      list.length
        ? monthHtml +
          (rest > 0 ? `<button class="btn block ghost tl-more" data-act="tlMore">查看更早的记录（还有 ${rest} 个月）${I('down', 14)}</button>` : `<p class="tl-end">已显示近 12 个月的全部记录</p>`)
        : `<section class="card">${empty('这个分类下还没有记录', 'clock')}</section>`
    }`
  }

  /* ---------- 外壳 ---------- */
  const TABS = [
    { id: 'base', name: '基本信息' },
    { id: 'value', name: '企业价值' },
    { id: 'timeline', name: '跟进时间轴' },
  ]
  function shell() {
    $('#app').innerHTML = `
    <div class="screen" id="main">
      <header class="nav">
        <button class="nb" data-act="back" aria-label="返回">${I('back', 22)}</button>
        <div class="nt"><b id="nav-title">客户详情</b></div>
        <button class="nb" data-act="more" aria-label="更多">${I('more', 22)}</button>
      </header>
      <div class="body" id="body">
        <div id="hero"></div>
        <div class="tabs" id="tabs"></div>
        <div class="tabc" id="tabc"></div>
      </div>
      <footer class="abar">
        <button data-act="call">${I('phone', 20)}<span>电话</span></button>
        <button data-act="wecom">${I('chat', 20)}<span>企微</span></button>
        <button data-act="review">${I('shield', 20)}<span>标签复核</span></button>
        <button class="main" data-act="follow">${I('plus', 18)}添加跟进 / 拜访记录</button>
      </footer>
    </div>
    <div id="pages"></div><div id="sheets"></div><div id="toast" role="status"></div>`
    const body = $('#body')
    body.addEventListener(
      'scroll',
      () => {
        const on = body.scrollTop > 56
        $('#nav-title').textContent = on ? C.short : '客户详情'
        $('#main').classList.toggle('scrolled', body.scrollTop > 4)
        spy()
      },
      { passive: true },
    )
    render()
  }
  function renderTabs() {
    $('#tabs').innerHTML = TABS.map((t) => `<button data-act="tab" data-v="${t.id}" class="${t.id === S.tab ? 'on' : ''}">${t.name}${t.id === 'timeline' ? `<em>${S.follows.length}</em>` : ''}</button>`).join('')
  }
  function renderTab() {
    renderTabs()
    $('#tabc').innerHTML = S.tab === 'base' ? viewBase() : S.tab === 'value' ? viewValue() : viewTimeline()
    if (S.tab === 'value') mountValue()
    spy()
  }
  function render() {
    $('#hero').innerHTML = hero()
    renderTab()
  }
  // 切换页签后，如果头部已经滚出屏幕，内容从页签下方开始显示
  function toTabTop() {
    const body = $('#body')
    const top = $('#tabs').offsetTop
    if (body.scrollTop > top) body.scrollTop = top
  }
  function scrollToSec(id) {
    const el = document.getElementById(id)
    if (!el) return
    const body = $('#body')
    // 目标可能是吸顶元素（时间轴筛选条），先回到顶部再量，量到的才是它在文档里的原位
    body.scrollTop = 0
    // 分区导航吸顶后会盖住一截，排在它后面的分区要多让出它的高度
    const nav = $('#anchors')
    const gap = nav && nav.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING ? nav.offsetHeight : 8
    body.scrollTop = el.getBoundingClientRect().top - body.getBoundingClientRect().top - $('#tabs').offsetHeight - gap
  }
  function setTab(t, secId) {
    S.tab = t
    renderTab()
    if (secId) scrollToSec(secId)
    else toTabTop()
  }

  Object.assign(A.act, {
    noop() {},
    back: () => A.toast('返回客户列表（原型只做了客户详情这一页）'),
    tab: (d) => setTab(d.v),
    goValue: () => setTab('value'),
    anchor: (d) => scrollToSec(d.v),
    baseTab(d) {
      S.baseTab = d.v
      renderTab()
    },
    range(d) {
      if (d.v === 'c') return A.act.customRange()
      S.range = d.v
      renderTab()
    },
    specTab(d) {
      S.specTab = d.v
      renderTab()
    },
    dim(d) {
      S.dim = d.v
      S.dimAll = false
      renderTab()
    },
    dimAll() {
      S.dimAll = !S.dimAll
      renderTab()
      if (!S.dimAll) scrollToSec('sec-goods')
    },
    tl(d) {
      S.tl = d.v
      renderTab()
      scrollToSec('sec-tl')
    },
    tlMore() {
      S.tlMonths += 3
      renderTab()
    },
    tlFollow() {
      S.tl = 'follow'
      setTab('timeline', 'sec-tl')
    },
    flMore(d, el) {
      const p = el.previousElementSibling
      p.classList.toggle('clamp')
      el.textContent = p.classList.contains('clamp') ? '展开全文' : '收起'
    },
  })

  window.addEventListener('resize', () => {
    if (S.tab === 'value') mountValue()
  })

  Object.assign(A, { px, dnum, dtone, dword, dsub, shell, render, renderTab, setTab, scrollToSec, card, orderRow, followCard, taskRow, taskState, pendingTasks, plans, overTag, ORD_TONE, Q_TONE, RESULT_TONE, WAY_ICON })
})()
