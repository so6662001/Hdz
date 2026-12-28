/* 基础设施：图标、格式化、子页面 / 底部弹层 / 轻提示、事件分发 */
;(function () {
  'use strict'
  const DB = window.DB
  const { DAY, TODAY } = DB
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s))
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

  const P = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    right: '<path d="M9 6l6 6-6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    more: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    chat: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><path d="M7 7h.01"/>',
    filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 7h7M9 11h5"/>',
    yen: '<circle cx="12" cy="12" r="10"/><path d="M8.5 7.5l3.5 4.5 3.5-4.5M12 12v5.5M9 13h6"/>',
    quote: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.5 7l2.5 3 2.5-3M12 10v4M10 11.5h4"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    idcard: '<rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="8" cy="10.5" r="2"/><path d="M14 9.5h4M14 13.5h4M5 16c.6-1.4 1.7-2 3-2s2.4.6 3 2"/>',
    todo: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    mic: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/>',
    swap: '<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    truck: '<path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    card: '<rect x="1" y="4" width="22" height="16" rx="2"/><path d="M1 10h22"/>',
    up: '<path d="M23 6l-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/>',
    box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    bag: '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    bars: '<path d="M12 20V10M18 20V4M6 20v-4"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  }
  const I = (n, s = 18, cls = '') =>
    `<svg class="ic ${cls}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`

  const num = (v, d = 2) => Number(v).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d })
  const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  const fmt = {
    num,
    ymd: DB.ymd,
    md: (t) => DB.ymd(t).slice(5),
    week: (t) => WEEK[new Date(t).getUTCDay()],
    tons: (v, d = 3) => num(v, d),
    yuan: (v) => num(v, 2),
    // 与 PC 一致：满 1 万按「万」显示，否则显示到分
    wan: (v) => (Math.abs(v) >= 1e4 ? num(v / 1e4, 2) + '万' : num(v, 2)),
    pct: (v, d = 1) => (v * 100).toFixed(d) + '%',
    ppt: (v) => (v == null ? '—' : v.toFixed(2)),
    // 相对今天：今天 / 昨天 / N 天前 / N 天后
    rel(t) {
      const n = Math.round((TODAY - t) / DAY)
      if (n === 0) return '今天'
      if (n === 1) return '昨天'
      if (n === 2) return '前天'
      if (n === -1) return '明天'
      if (n === -2) return '后天'
      return n > 0 ? n + ' 天前' : -n + ' 天后'
    },
  }
  const day = (s) => (typeof s === 'string' ? DB.D(s) : s)

  /* ---------- 小组件 ---------- */
  const tag = (text, tone = '', extra = '') => `<span class="tag ${tone} ${extra}">${esc(text)}</span>`
  const empty = (text, icon = 'doc') => `<div class="empty">${I(icon, 30)}<p>${esc(text)}</p></div>`
  const kv = (k, v, cls = '') => `<div class="kv ${cls}"><span>${esc(k)}</span><b>${v}</b></div>`
  const note = (tone, html, icon) => `<div class="note ${tone}">${I(icon || (tone === 'bad' ? 'alert' : 'info'), 15)}<div>${html}</div></div>`
  const seg = (act, items, cur, cls = '') =>
    `<div class="seg ${cls}">${items.map((x) => `<button data-act="${act}" data-v="${esc(x.id)}" class="${x.id === cur ? 'on' : ''}">${esc(x.name)}${x.n != null ? `<em>${x.n}</em>` : ''}</button>`).join('')}</div>`
  const chips = (act, items, cur, cls = '') =>
    `<div class="chips ${cls}">${items.map((x) => `<button data-act="${act}" data-v="${esc(x.id)}" class="${x.id === cur ? 'on' : ''}">${esc(x.name)}${x.n != null ? `<em>${x.n}</em>` : ''}</button>`).join('')}</div>`

  /* ---------- 轻提示 ---------- */
  let toastTimer
  function toast(msg) {
    const el = $('#toast')
    el.textContent = msg
    el.classList.add('on')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => el.classList.remove('on'), 2200)
  }

  /* ---------- 底部弹层 ---------- */
  function sheet({ title, sub, body, foot, cls = '', onOpen }) {
    const wrap = document.createElement('div')
    wrap.className = 'sheet-wrap'
    wrap.innerHTML = `<div class="mask" data-act="closeSheet"></div>
      <div class="sheet ${cls}" role="dialog" aria-modal="true">
        <div class="grab"></div>
        <div class="sh-head"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div><button class="x" data-act="closeSheet" aria-label="关闭">${I('close', 18)}</button></div>
        <div class="sh-body">${body}</div>
        ${foot ? `<div class="sh-foot">${foot}</div>` : ''}
      </div>`
    $('#sheets').appendChild(wrap)
    void wrap.offsetWidth
    wrap.classList.add('on')
    if (onOpen) onOpen(wrap)
    return wrap
  }
  function closeSheet(all) {
    const list = $$('#sheets .sheet-wrap.on')
    ;(all ? list : list.slice(-1)).forEach((w) => {
      w.classList.remove('on')
      setTimeout(() => w.remove(), 260)
    })
  }
  const topSheet = () => $$('#sheets .sheet-wrap.on').slice(-1)[0]

  /* ---------- 子页面（从右侧推入） ---------- */
  function page({ id, title, sub, right = '', body, foot, onOpen }) {
    const el = document.createElement('div')
    el.className = 'page'
    el.dataset.page = id
    el.innerHTML = `<header class="pnav">
        <button class="nb" data-act="popPage" aria-label="返回">${I('back', 22)}</button>
        <div class="pt"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>
        <div class="pr">${right}</div>
      </header>
      <div class="pbody">${body}</div>${foot ? `<div class="pfoot">${foot}</div>` : ''}`
    $('#pages').appendChild(el)
    void el.offsetWidth
    el.classList.add('on')
    syncStatus()
    if (onOpen) onOpen(el)
    return el
  }
  function popPage(all) {
    const list = $$('#pages .page.on')
    ;(all ? list : list.slice(-1)).forEach((p) => {
      p.classList.remove('on')
      setTimeout(() => p.remove(), 280)
    })
    syncStatus()
  }
  const topPage = () => $$('#pages .page.on').slice(-1)[0]
  // 子页面是白色导航栏，状态栏文字要换成深色
  function syncStatus() {
    const ph = $('#phone')
    if (ph) ph.classList.toggle('dark-status', !!topPage())
  }

  /* ---------- 事件分发 ---------- */
  const act = {
    closeSheet: () => closeSheet(),
    popPage: () => popPage(),
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]')
    if (!el || el.disabled) return
    const fn = act[el.dataset.act]
    if (fn) fn(el.dataset, el, e)
  })

  window.A = { DB, $, $$, esc, I, fmt, day, tag, empty, kv, note, seg, chips, toast, sheet, closeSheet, topSheet, page, popPage, topPage, act, S: {} }
})()
