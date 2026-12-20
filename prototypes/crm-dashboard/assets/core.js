/* CRM 数据看板 · 公共层：筛选器、指标计算、界面组件、明细抽屉、页面框架 */
(function (w) {
  const C = w.CRM, NOW = C.NOW, DAY = C.DAY, H = C.H, RULES = C.RULES;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const p2 = (n) => String(n).padStart(2, '0');

  /* ---------- 格式化 ---------- */
  const fmt = {
    n: (v, d) => v == null || isNaN(v) ? '—' : Number(v).toLocaleString('zh-CN', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }),
    wan: (v) => v == null || isNaN(v) ? '—' : fmt.n(v, Math.abs(v) < 100 ? 1 : 0),
    pct: (v, d) => v == null || isNaN(v) ? '—' : (v * 100).toFixed(d == null ? 1 : d) + '%',
    date: (t) => { if (!t) return '—'; const d = new Date(t); return p2(d.getMonth() + 1) + '-' + p2(d.getDate()); },
    ymd: (t) => { if (!t) return '—'; const d = new Date(t); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); },
    dt: (t) => { if (!t) return '—'; const d = new Date(t); return p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); },
    dur: (h) => h == null || isNaN(h) ? '—' : h < 1 ? Math.max(1, Math.round(h * 60)) + ' 分钟' : h < 48 ? h.toFixed(1) + ' 小时' : (h / 24).toFixed(1) + ' 天',
    days: (d) => d == null || isNaN(d) ? '—' : Math.floor(d) + ' 天',
    ago: (t) => { if (!t) return '从未'; const d = Math.floor((NOW - t) / DAY); return d <= 0 ? '今天' : d + ' 天前'; },
  };

  /* ---------- 聚合 ---------- */
  const M = {
    sum: (list, f) => { let s = 0; for (const x of list) s += f(x) || 0; return s; },
    avg: (list, f) => list.length ? M.sum(list, f) / list.length : null,
    median: (list, f) => { if (!list.length) return null; const a = list.map(f).sort((x, y) => x - y); return a[a.length >> 1]; },
    rate: (a, b) => b ? a / b : null,
    group: (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; },
    amt: (list) => M.sum(list, (o) => o.amount),
    /* 成交口径：赢单率 = 赢单数 ÷（赢单数 + 输单数），按结案时间归属 */
    deal: (won, lost) => ({ n: won.length, amt: M.amt(won), lost: lost.length, win: M.rate(won.length, won.length + lost.length), avg: won.length ? M.amt(won) / won.length : null }),
    /* 成交周期：线索创建 → 赢单，单位天 */
    cycle: (won) => M.avg(won, (o) => (o.closedAt - C.lead(o.lead).createdAt) / DAY),
    /* 线索漏斗（同期群口径）：以这批线索为分母，看它们截至今天走到了哪一步 */
    funnel: (leads) => {
      const f = { n: leads.length, contacted: 0, judged: 0, valid: 0, conv: 0, won: 0, wonAmt: 0, pending: 0 };
      for (const l of leads) {
        if (l.contactAt) f.contacted++; if (l.valid !== null) f.judged++; if (l.valid) f.valid++;
        if (l.opp) { f.conv++; const o = C.opp(l.opp); if (o.status === 'WON') { f.won++; f.wonAmt += o.amount; } else if (o.status === 'OPEN') f.pending++; }
        else if (l.status === 'NEW' || l.status === 'FOLLOWING') f.pending++;
      }
      f.validRate = M.rate(f.valid, f.judged); f.convRate = M.rate(f.conv, f.n); f.wonRate = M.rate(f.won, f.n); f.oppWin = M.rate(f.won, f.conv);
      return f;
    },
    /* 首响：分配 → 首次联系。达标率分母 = 已联系 + 已超时仍未联系 */
    resp: (leads, slaH) => {
      const xs = leads.filter((l) => l.source !== 'SELF' && l.assignedAt); let ok = 0, due = 0; const hs = [];
      for (const l of xs) { if (l.contactAt) { due++; hs.push(l.respH); if (l.respH <= slaH) ok++; } else if (NOW - l.assignedAt > slaH * H) due++; }
      hs.sort((a, b) => a - b);
      return { n: xs.length, due, ok, rate: M.rate(ok, due), median: hs.length ? hs[hs.length >> 1] : null, never: xs.filter((l) => !l.contactAt).length };
    },
  };

  /* ---------- 时间范围 ---------- */
  const nd = new Date(NOW), Y = nd.getFullYear(), Mo = nd.getMonth();
  const ms = (y, m) => new Date(y, m, 1).getTime();
  const RANGES = { m: '本月', pm: '上月', q: '本季度', d90: '近 90 天', y: '今年' };
  const Period = {
    of(key) {
      let p;
      if (key === 'pm') p = { a: ms(Y, Mo - 1), b: ms(Y, Mo), end: ms(Y, Mo), prev: { a: ms(Y, Mo - 2), b: ms(Y, Mo - 1) }, label: `上月（${Mo} 月）`, cmp: `环比 ${Mo - 1} 月`, short: `${Mo} 月` };
      else if (key === 'q') { const qs = Mo - Mo % 3; const a = ms(Y, qs); p = { a, b: NOW, end: ms(Y, qs + 3), prev: { a: ms(Y, qs - 3), b: ms(Y, qs - 3) + (NOW - a) }, label: `本季度（${qs + 1} 月 1 日 – ${Mo + 1} 月 ${nd.getDate()} 日）`, cmp: '对比上季度同期', short: `Q${qs / 3 + 1}` }; }
      else if (key === 'd90') p = { a: NOW - 90 * DAY, b: NOW, end: NOW, prev: { a: NOW - 180 * DAY, b: NOW - 90 * DAY }, label: '近 90 天', cmp: '对比前 90 天', short: '近 90 天' };
      else if (key === 'y') p = { a: ms(Y, 0), b: NOW, end: ms(Y + 1, 0), prev: null, label: `今年（1 月 1 日 – ${Mo + 1} 月 ${nd.getDate()} 日）`, cmp: 'CRM 自 2025 年 10 月启用，暂无完整同比', short: `${Y} 年` };
      else { key = 'm'; const a = ms(Y, Mo); p = { a, b: NOW, end: ms(Y, Mo + 1), prev: { a: ms(Y, Mo - 1), b: ms(Y, Mo - 1) + (NOW - a) }, label: `本月（${Mo + 1} 月 1 日 – ${nd.getDate()} 日）`, cmp: '对比上月同期', short: `${Mo + 1} 月` }; }
      p.key = key; p.progress = p.end > p.a ? Math.min(1, (NOW - p.a) / (p.end - p.a)) : 1; p.closed = p.b < NOW;
      return p;
    },
    /* 最近 n 个自然月（含当月） */
    months(n) { const out = []; for (let i = n - 1; i >= 0; i--) { const d = new Date(Y, Mo - i, 1); const a = d.getTime(); if (a < C.START) continue; out.push({ a, b: Math.min(ms(d.getFullYear(), d.getMonth() + 1), NOW + 1), end: ms(d.getFullYear(), d.getMonth() + 1), y: d.getFullYear(), m: d.getMonth(), label: (d.getMonth() === 0 || out.length === 0 ? String(d.getFullYear()).slice(2) + '年' : '') + (d.getMonth() + 1) + '月', cur: i === 0 }); } return out; },
    /* 最近 n 周（周一起算） */
    weeks(n) { const d0 = new Date(Y, Mo, nd.getDate()); const dow = (d0.getDay() + 6) % 7; const w0 = d0.getTime() - dow * DAY; const out = []; for (let i = n - 1; i >= 0; i--) { const a = w0 - i * 7 * DAY; out.push({ a, b: Math.min(a + 7 * DAY, NOW + 1), label: fmt.date(a), cur: i === 0 }); } return out; },
  };

  /* ---------- 筛选状态 ---------- */
  const Store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const F = Object.assign({ range: 'm', team: '', rep: '', src: '' }, Store.get('crm:filter', {}));
  new URLSearchParams(location.search).forEach((v, k) => { if (k in F) F[k] = v; });
  if (!RANGES[F.range]) F.range = 'm'; if (F.team && !C.team(F.team)) F.team = ''; if (F.rep && !C.rep(F.rep)) F.rep = ''; if (F.src && !C.SOURCES[F.src]) F.src = '';
  const S = { reps: null, src: '' };
  const byRep = (x) => !S.reps || S.reps.has(x.owner);
  const bySrc = (x) => !S.src || x.source === S.src;
  const sc = (x) => byRep(x) && bySrc(x);
  const inP = (t, p) => t >= p.a && t < p.b;

  /* 演示操作：改派在本机生效，刷新后仍保留，可在左下角重置 */
  const reassign = Store.get('crm:reassign', {});
  Object.keys(reassign).forEach((id) => { const l = C.lead(id); if (!l || !C.rep(reassign[id])) return; l.owner = reassign[id]; if (!l.contactAt) l.assignedAt = NOW; if (l.opp) C.opp(l.opp).owner = reassign[id]; });

  /* ---------- 索引 ---------- */
  const IDX = {
    _ref: null, _touch: null,
    fuOf(id) { if (!this._ref) { this._ref = new Map(); for (const f of C.fus) { if (!this._ref.has(f.ref)) this._ref.set(f.ref, []); this._ref.get(f.ref).push(f); } } return this._ref.get(id) || []; },
    lastTouch(custId) { if (!this._touch) { this._touch = new Map(); for (const f of C.fus) if (f.cust) this._touch.set(f.cust, f.at); } return this._touch.get(custId) || null; },
  };

  /* ---------- 取数（全部受全局筛选约束） ---------- */
  const Q = {
    leads: (p) => C.leads.filter((l) => sc(l) && inP(l.createdAt, p)),
    oppsNew: (p) => C.opps.filter((o) => sc(o) && inP(o.createdAt, p)),
    won: (p) => C.opps.filter((o) => o.status === 'WON' && sc(o) && inP(o.closedAt, p)),
    lost: (p) => C.opps.filter((o) => o.status === 'LOST' && sc(o) && inP(o.closedAt, p)),
    open: () => C.opps.filter((o) => o.status === 'OPEN' && sc(o)),
    openAt: (t) => C.opps.filter((o) => sc(o) && o.createdAt <= t && (!o.closedAt || o.closedAt > t)),
    fus: (p) => C.fus.filter((f) => byRep(f) && (!S.src || f.src === S.src) && inP(f.at, p)),
    reps: () => C.reps.filter((r) => !S.reps || S.reps.has(r.id)),
    sc, byRep,
    leadsAll: () => C.leads.filter(sc),
    /* 超时未首联：已分配、尚未联系、且已超过该来源的首响时限（营销 2 小时 / 转介绍 24 小时） */
    lateLeads: () => C.leads.filter((l) => sc(l) && l.status === 'NEW' && l.assignedAt && l.source !== 'SELF' && NOW - l.assignedAt > (l.source === 'MKT' ? RULES.mktSlaH : RULES.csSlaH) * H),
    stageAt: (o, t) => { let s = o.hist[0].stage; for (const h of o.hist) if (h.at <= t) s = h.stage; return s; },
    /* 目标：按自然月目标汇总；跨月区间按天数折算。目标不按来源拆分 */
    targetOf(repId, p) { let t = 0; for (let d = new Date(new Date(p.a).getFullYear(), new Date(p.a).getMonth(), 1); d.getTime() < p.end; d.setMonth(d.getMonth() + 1)) { const a = d.getTime(), b = ms(d.getFullYear(), d.getMonth() + 1); const ov = Math.min(b, p.end) - Math.max(a, p.a); if (ov > 0) t += C.targetOf(repId, d.getFullYear(), d.getMonth()) * ov / (b - a); } return t; },
    target(p) { if (S.src) return null; return M.sum(Q.reps(), (r) => Q.targetOf(r.id, p)); },
    /* 商机健康度：超期 = 当前阶段停留 > 标准时长；停滞 = 停留 > 2 倍标准 或 14 天无跟进 */
    health(o) {
      const cur = o.hist[o.hist.length - 1], st = C.stage(o.stage); const dwell = (NOW - cur.at) / DAY, noFu = (NOW - (o.lastFuAt || o.createdAt)) / DAY; const reasons = [];
      const stallDw = dwell > st.std * RULES.stallX, stallFu = noFu > RULES.oppNoFollowD, over = dwell > st.std;
      if (stallDw) reasons.push(`「${st.name}」已停留 ${Math.floor(dwell)} 天（标准 ${st.std} 天）`); else if (over) reasons.push(`「${st.name}」停留 ${Math.floor(dwell)} 天，超标准 ${Math.floor(dwell - st.std)} 天`);
      if (stallFu) reasons.push(`${Math.floor(noFu)} 天无跟进`);
      const planLate = !o.nextPlanAt || o.nextPlanAt < NOW - 3 * DAY; if (planLate) reasons.push(o.nextPlanAt ? '跟进计划已逾期' : '未约定下次跟进');
      return { dwell, noFu, std: st.std, over, stall: stallDw || stallFu, level: stallDw || stallFu ? 'stall' : over ? 'over' : 'ok', reasons, planLate };
    },
    /* 转介绍案例：一条客服转介绍线索从提交到结果的完整状态 */
    refCase(l) {
      const o = l.opp ? C.opp(l.opp) : null; let st, open = false, end = null;
      if (!l.owner) { st = '待分配'; open = true; }
      else if (o) { st = o.status === 'WON' ? '已成交' : o.status === 'LOST' ? '已输单' : '商机推进中'; open = o.status === 'OPEN'; end = o.closedAt; }
      else if (l.status === 'NEW') { st = '待首联'; open = true; }
      else if (l.status === 'FOLLOWING') { st = '线索跟进中'; open = true; }
      else { st = l.status === 'INVALID' ? '无效关闭' : l.closeReason === '超期未跟进回收' ? '超期回收' : '未转化关闭'; end = l.closedAt; }
      const lastFu = o ? o.lastFuAt : l.lastFuAt; const base = lastFu || l.assignedAt || l.createdAt;
      const c = { l, o, id: l.id, st, open, end, owner: l.owner, referrer: l.referrer, age: (NOW - l.createdAt) / DAY, lastFu, noFu: (NOW - base) / DAY, amount: o ? o.amount : l.estAmt, nextPlanAt: o ? o.nextPlanAt : l.nextPlanAt, risk: 0, reasons: [], codes: [] };
      if (!open) return c;
      const up = (lv, r, code) => { c.risk = Math.max(c.risk, lv); c.reasons.push(r); c.codes.push(code); };
      if (st === '待分配') { const h = (NOW - l.createdAt) / H; if (h > RULES.csAssignH) up(3, `提交 ${fmt.dur(h)}仍未分配`, '超时未分配'); else c.risk = 1; }
      else if (st === '待首联') { const h = (NOW - l.assignedAt) / H; if (h > RULES.csSlaH) up(3, `分配 ${fmt.dur(h)}仍未首联`, '超时未首联'); else c.risk = 1; }
      else {
        if (o) { const hl = Q.health(o); c.health = hl; if (hl.dwell > hl.std * RULES.stallX) up(3, `商机停滞：「${C.stage(o.stage).name}」已停留 ${Math.floor(hl.dwell)} 天`, '商机停滞'); else if (hl.over) up(2, `阶段超期 ${Math.floor(hl.dwell - hl.std)} 天`, '阶段超期'); }
        if (c.noFu > RULES.refFollowRiskD) up(3, `${Math.floor(c.noFu)} 天无跟进`, '超 14 天无跟进'); else if (c.noFu > RULES.refFollowWarnD) up(2, `${Math.floor(c.noFu)} 天无跟进`, '超 7 天无跟进');
        if (c.age > 60) up(2, `账龄 ${Math.floor(c.age)} 天`, '账龄超 60 天');
        if (!c.nextPlanAt) up(2, '未约定下次跟进', '无下次跟进计划'); else if (c.nextPlanAt < NOW - 3 * DAY) up(2, '跟进计划已逾期', '跟进计划逾期');
        if (!c.risk) c.risk = 1;
      }
      return c;
    },
    /* 转介绍案例集合：只受团队 / 销售筛选；待分配案例仅在未选团队和销售时出现 */
    refCases: () => C.leads.filter((l) => l.source === 'CS' && (l.owner ? byRep(l) : !S.reps)).map(Q.refCase),
    /* 成交客户回访：A / B / C 级分别要求 7 / 14 / 30 天内至少触达一次（含商机跟进） */
    custs: () => C.customers.filter((c) => c.firstDealAt && byRep(c)).map((c) => { const last = IDX.lastTouch(c.id); const limit = RULES.custTouch[c.tier]; const gap = (NOW - (last || Math.max(c.firstDealAt, C.START))) / DAY; return { c, last, gap, limit, overdue: gap > limit, over: gap - limit }; }),
  };

  /* ---------- 界面组件 ---------- */
  const ICON = {
    home: '<path d="M2.5 7.5 8 3l5.5 4.5V13a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5z"/><path d="M6.5 13.5v-4h3v4"/>',
    src: '<circle cx="8" cy="8" r="5.5"/><path d="M8 2.5V8l4 3"/>',
    ref: '<circle cx="4" cy="4.5" r="2"/><circle cx="12" cy="11.5" r="2"/><path d="M6 4.5h3.5a2 2 0 0 1 2 2v3M10 7.5l1.5 2 1.5-2"/>',
    pipe: '<path d="M2 3h12l-4.5 5v4.5l-3 1V8z"/>',
    fu: '<path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/><path d="M5 6.5h6M5 8.5h4"/>',
    deal: '<path d="M2.5 13.5h11M4 11V7.5M8 11V3.5M12 11V6"/>',
    team: '<circle cx="5.5" cy="5.5" r="2"/><circle cx="11" cy="6" r="1.6"/><path d="M2 13c0-2 1.6-3.3 3.5-3.3S9 11 9 13M10 9.6c1.9-.3 3.8.9 4 3.2"/>',
    rev: '<path d="M4 2.5h6l2.5 2.5v8.5H4z"/><path d="M6 8h4.5M6 10.5h4.5M6 5.5h2.5"/>',
    rep: '<rect x="2.5" y="3" width="11" height="10" rx=".5"/><path d="M2.5 6.5h11M6.5 6.5V13M10 6.5V13"/>',
    book: '<path d="M3 3.5h4a1 1 0 0 1 1 1V13a1 1 0 0 0-1-1H3zM13 3.5H9a1 1 0 0 0-1 1V13a1 1 0 0 1 1-1h4z"/>',
    dl: '<path d="M8 2.5v7.5M5 7.5l3 3 3-3M3 13h10"/>', bell: '<path d="M4 11V7.5a4 4 0 0 1 8 0V11l1 1.5H3zM6.8 13.5a1.3 1.3 0 0 0 2.4 0"/>', print: '<path d="M4.5 6V2.5h7V6M4.5 11H3V6h10v5h-1.5M4.5 9.5h7v4h-7z"/>',
    arr: '<path d="M3 8h9M9 5l3 3-3 3"/>', swap: '<path d="M3 5.5h9l-2.5-2.5M13 10.5H4l2.5 2.5"/>',
  };
  const ic = (k) => `<svg class="ic" viewBox="0 0 16 16">${ICON[k] || ''}</svg>`;
  const UI = {
    ic,
    /* 环比：默认相对变化；pp = 百分点差；inv = 数值越低越好；abs = 直接相减并带单位 */
    delta(cur, prev, o) {
      o = o || {}; if (cur == null || prev == null || isNaN(cur) || isNaN(prev)) return '';
      let d, txt; if (o.pp) { d = (cur - prev) * 100; txt = Math.abs(d).toFixed(1) + 'pp'; } else if (o.abs) { d = cur - prev; txt = fmt.n(Math.abs(d), o.d == null ? 1 : o.d) + (o.unit || ''); } else { if (!prev) return ''; d = (cur - prev) / prev * 100; txt = Math.abs(d).toFixed(1) + '%'; }
      if (Math.abs(d) < 0.05) return '<span class="dl flat">持平</span>';
      const good = o.inv ? d < 0 : d > 0;
      return `<span class="dl ${o.neutral ? 'flat' : good ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${txt}</span>`;
    },
    tip: (t) => t ? `<i class="tip" data-tip="${esc(t)}">?</i>` : '',
    kpi(o) {
      const inner = `<div class="lb">${o.label}${UI.tip(o.tip)}</div><div class="v">${o.value}${o.unit ? `<small>${o.unit}</small>` : ''}</div>` +
        (o.prog ? `<div class="prog"><i style="width:${Math.min(100, Math.max(0, o.prog.v * 100))}%;${o.prog.color ? 'background:' + o.prog.color : ''}"></i>${o.prog.mark != null ? `<em style="left:${Math.min(100, o.prog.mark * 100)}%" title="时间进度"></em>` : ''}</div>` : '') +
        `<div class="ft">${o.delta || ''}${o.foot ? `<span>${o.foot}</span>` : ''}</div>`;
      return o.href ? `<a class="kpi ${o.cls || ''}" href="${o.href}">${inner}</a>` : `<div class="kpi ${o.cls || ''}">${inner}</div>`;
    },
    card(title, body, o) { o = o || {}; return `<div class="card ${o.cls || ''}"${o.id ? ` id="${o.id}"` : ''}><div class="hd"><h3>${title}</h3>${o.tip ? UI.tip(o.tip) : ''}${o.sub ? `<span class="sub">${o.sub}</span>` : ''}${o.ex ? `<div class="ex">${o.ex}</div>` : ''}</div><div class="bd${o.flush ? ' flush' : ''}">${body}</div>${o.ft ? `<div class="ft">${o.ft}</div>` : ''}</div>`; },
    chart: (id, h) => `<div class="chart" id="${id}" style="height:${h || 280}px"></div>`,
    tag: (t, tone) => `<span class="tag ${tone || ''}">${esc(t)}</span>`,
    src: (id) => `<span class="tag ${{ SELF: 'pri', MKT: 'teal', CS: 'acc' }[id]}">${C.SOURCES[id].name}</span>`,
    stage: (o) => o.status === 'WON' ? UI.tag('已赢单', 'ok') : o.status === 'LOST' ? UI.tag('已输单') : UI.tag(C.stage(o.stage).name, 'pri'),
    risk: (lv) => lv >= 3 ? UI.tag('高风险', 'bad') : lv === 2 ? UI.tag('需关注', 'warn') : UI.tag('正常', 'ok'),
    pbar: (v, tone, txt) => `<span class="pbar ${tone || ''}"><i style="width:${Math.max(0, Math.min(100, (v || 0) * 100))}%"></i></span><span class="num">${txt == null ? fmt.pct(v, 0) : txt}</span>`,
    ach: (v) => v == null ? '—' : UI.pbar(v, v >= 1 ? 'ok' : v >= .7 ? '' : v >= .5 ? 'warn' : 'bad'),
    /* 带底色的比率单元格：越高越深；inv 时越高越红 */
    heat(v, max, txt, o) { if (v == null || isNaN(v)) return '<span class="heat" style="color:#8a94a2">—</span>'; const a = Math.max(0, Math.min(1, v / (max || 1))); const rgb = o && o.inv ? '201,42,42' : o && o.acc ? '232,89,12' : '27,79,138'; return `<span class="heat" style="background:rgba(${rgb},${(.06 + a * .5).toFixed(2)});color:${a > .7 ? '#fff' : '#1c2430'}">${txt}</span>`; },
    seg: (name, opts, cur, cls) => `<span class="seg ${cls || ''}" data-seg="${name}">${opts.map((o) => `<button data-v="${o[0]}" class="${String(o[0]) === String(cur) ? 'on' : ''}">${o[1]}</button>`).join('')}</span>`,
    funnel(steps, o) {
      o = o || {}; const max = steps[0].value || 1;
      return `<div class="fn">${steps.map((s, i) => { const wd = Math.max(.5, s.value / max * 100); const prev = i ? steps[i - 1].value : null; return `<div class="row"><div class="nm">${s.name}</div><div class="barw"><i style="width:${wd}%;background:${s.color || o.color || '#1b4f8a'};opacity:${1 - i * .12}"></i><b class="${wd < 14 ? 'out' : ''}" style="${wd < 14 ? `left:calc(${wd}% + 8px)` : ''}">${fmt.n(s.value)}${s.ext ? `<span style="font:400 12px sans-serif;margin-left:6px;opacity:.85">${s.ext}</span>` : ''}</b></div><div class="rt">${i ? `${s.rateName || '转化'} <b>${fmt.pct(M.rate(s.value, prev))}</b>${s.cmp || ''}` : (s.cmp || '')}</div></div>`; }).join('')}</div>`;
    },
    ins: (items) => `<ul class="ins">${items.map((x) => `<li class="${x[0]}">${x[1]}</li>`).join('')}</ul>`,
    /* 可排序、分页的数据表。col: {t 标题, k 字段, v 排序值, f 单元格 HTML, x 导出文本, r 右对齐, c 居中, nw 不换行, tip} */
    table(el, cfg) {
      if (typeof el === 'string') el = $(el);
      const st = { rows: cfg.rows || [], sort: cfg.sort || null, page: 1, size: cfg.size || 0 };
      const val = (c, r) => c.v ? c.v(r) : r[c.k];
      function draw() {
        let rows = st.rows.slice();
        if (st.sort) { const c = cfg.cols[st.sort.i]; const dir = st.sort.dir; rows.sort((a, b) => { const x = val(c, a), y = val(c, b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'zh', { numeric: true })) * dir; }); }
        const total = rows.length, pages = st.size ? Math.max(1, Math.ceil(total / st.size)) : 1; if (st.page > pages) st.page = pages;
        const view = st.size ? rows.slice((st.page - 1) * st.size, st.page * st.size) : rows;
        const th = cfg.cols.map((c, i) => `<th class="${c.r ? 'r ' : ''}${c.c ? 'c ' : ''}${c.nosort ? '' : 's'}" data-i="${i}"${c.w ? ` style="width:${c.w}px"` : ''}>${c.t}${c.tip ? ' ' + UI.tip(c.tip) : ''}${st.sort && st.sort.i === i ? `<span class="ar">${st.sort.dir > 0 ? '▲' : '▼'}</span>` : ''}</th>`).join('');
        const cell = (c, r) => `<td class="${c.r ? 'r ' : ''}${c.c ? 'c ' : ''}${c.nw ? 'nw' : ''}">${c.f ? c.f(r) : esc(r[c.k])}</td>`;
        const body = view.length ? view.map((r, i) => `<tr data-r="${i}" class="${cfg.onRow ? 'click' : ''}">${cfg.cols.map((c) => cell(c, r)).join('')}</tr>`).join('') : `<tr><td colspan="${cfg.cols.length}"><div class="empty">${cfg.empty || '当前筛选条件下没有数据'}</div></td></tr>`;
        const sum = cfg.sum && total ? `<tr class="sum">${cfg.cols.map((c, i) => `<td class="${c.r ? 'r' : ''}${c.c ? 'c' : ''}">${cfg.sum[i] == null ? '' : cfg.sum[i]}</td>`).join('')}</tr>` : '';
        el.innerHTML = `<div class="tw"><table class="t"><thead><tr>${th}</tr></thead><tbody>${body}${sum}</tbody></table></div>` + (st.size && total > st.size ? `<div class="pager"><span>共 ${total} 条</span><span class="sp"></span><button class="btn sm" data-pg="-1"${st.page <= 1 ? ' disabled' : ''}>上一页</button><span class="num">${st.page} / ${pages}</span><button class="btn sm" data-pg="1"${st.page >= pages ? ' disabled' : ''}>下一页</button></div>` : st.size ? `<div class="pager"><span>共 ${total} 条</span></div>` : '');
        st.view = view; st.sorted = rows;
      }
      el.onclick = (e) => {
        const th = e.target.closest('th.s'); if (th && !e.target.closest('.tip')) { const i = +th.dataset.i; st.sort = st.sort && st.sort.i === i ? { i, dir: -st.sort.dir } : { i, dir: cfg.cols[i].asc ? 1 : -1 }; st.page = 1; draw(); return; }
        const pg = e.target.closest('[data-pg]'); if (pg) { st.page += +pg.dataset.pg; draw(); return; }
        const act = e.target.closest('[data-act]'); const tr = e.target.closest('tbody tr[data-r]'); if (!tr) return; const row = st.view[+tr.dataset.r];
        if (act) { e.preventDefault(); cfg.onAct && cfg.onAct(act.dataset.act, row); return; }
        if (e.target.closest('a')) return; cfg.onRow && cfg.onRow(row);
      };
      draw();
      return { set(rows) { st.rows = rows; st.page = 1; draw(); }, rows: () => st.sorted, redraw: draw };
    },
    csv(name, cols, rows) {
      const q = (v) => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      const txt = '\ufeff' + [cols.map((c) => q(c.t)).join(',')].concat(rows.map((r) => cols.map((c) => q(c.x ? c.x(r) : c.v ? c.v(r) : r[c.k])).join(','))).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = name + '_' + fmt.ymd(NOW) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
      UI.toast(`已导出 ${rows.length} 行：${a.download}`);
    },
    toast(msg) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = msg; t.classList.add('on'); clearTimeout(UI._tt); UI._tt = setTimeout(() => t.classList.remove('on'), 2400); },
  };

  /* ---------- 抽屉与弹窗 ---------- */
  function ensureLayer() { if ($('.mask')) return; document.body.insertAdjacentHTML('beforeend', '<div class="mask"></div><aside class="drawer"><div class="dh"><div><h3></h3><p></p></div><button class="x" aria-label="关闭">×</button></div><div class="db"></div><div class="df"></div></aside><div class="modal"><div class="dh"></div><div class="db"></div><div class="df"></div></div>'); $('.mask').onclick = () => { if ($('.modal').classList.contains('on')) Modal.close(); else Drawer.close(); }; $('.drawer .x').onclick = () => Drawer.close(); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('.modal').classList.contains('on')) Modal.close(); else Drawer.close(); } }); }
  const Drawer = {
    open(title, sub, html, foot) { ensureLayer(); const d = $('.drawer'); $('h3', d).innerHTML = title; $('.dh p', d).innerHTML = sub || ''; $('.db', d).innerHTML = html; $('.df', d).innerHTML = foot || ''; $('.df', d).style.display = foot ? '' : 'none'; $('.db', d).scrollTop = 0; d.classList.add('on'); $('.mask').classList.add('on'); return d; },
    close() { const d = $('.drawer'); if (d) d.classList.remove('on'); const m = $('.mask'); if (m) m.classList.remove('on'); },
  };
  const Modal = {
    open(title, html, foot) { ensureLayer(); const m = $('.modal'); $('.dh', m).innerHTML = title; $('.db', m).innerHTML = html; $('.df', m).innerHTML = foot || ''; m.classList.add('on'); $('.mask').classList.add('on'); $('.mask').style.zIndex = 105; return m; },
    close() { const m = $('.modal'); if (m) m.classList.remove('on'); const k = $('.mask'); if (k) { k.style.zIndex = ''; if (!$('.drawer').classList.contains('on')) k.classList.remove('on'); } },
  };

  /* ---------- 明细 ---------- */
  const rn = (id) => id ? C.rep(id).name : '未分配';
  function fuList(list, n) { const xs = list.slice().sort((a, b) => b.at - a.at).slice(0, n || 10); if (!xs.length) return '<div class="empty" style="padding:14px 0">暂无跟进记录</div>'; return `<ul class="tl">${xs.map((f) => `<li><div class="tm">${fmt.dt(f.at)} · ${f.type} · ${rn(f.owner)}</div><div>${esc(f.note)}</div><div class="m" style="color:${f.hasNext ? '#8a94a2' : '#b96f00'};font-size:12px">${f.hasNext ? '下次计划 ' + fmt.date(f.nextAt) : '未约定下次跟进'}</div></li>`).join('')}</ul>`; }
  function track(o) { const ci = o.status === 'OPEN' ? C.stageIdx(o.stage) : -1; const hl = o.status === 'OPEN' ? Q.health(o) : null; return `<div class="track">${C.STAGES.map((s, i) => { const h = o.hist[i]; const nx = o.hist[i + 1]; const end = nx ? nx.at : (o.closedAt || NOW); const cls = !h ? '' : i === ci ? 'cur ' + (hl.level === 'stall' ? 'stall' : hl.level === 'over' ? 'over' : '') : 'done'; return `<div class="${cls}"><b>${s.name}</b>${h ? `${fmt.date(h.at)} 进入 · ${Math.max(0, Math.floor((end - h.at) / DAY))} 天` : `标准 ${s.std} 天`}</div>`; }).join('')}</div>`; }
  const Detail = {
    opp(id) {
      const o = C.opp(id), l = C.lead(o.lead), fl = IDX.fuOf(o.id); const hl = o.status === 'OPEN' ? Q.health(o) : null;
      const advice = !hl ? '' : hl.stall ? '建议：主管本周内与销售一对一过单，确认卡点（价格 / 决策人 / 竞品），约定 3 天内的下一步动作；两周仍无进展则降级或关闭，避免虚胖管道。' : hl.over ? '建议：要求销售补充下一步计划与预计成交日期，并在周会上跟踪。' : '推进正常，按计划跟进。';
      Drawer.open(esc(o.company), `${o.id} · ${o.product} · 负责人 ${rn(o.owner)}`,
        `<div class="kv k3"><div><span>商机金额</span><b class="num">${fmt.wan(o.amount)} 万元</b></div><div><span>来源</span><b>${UI.src(o.source)}</b></div><div><span>状态</span><b>${UI.stage(o)}${hl && hl.level !== 'ok' ? ' ' + UI.tag(hl.level === 'stall' ? '停滞' : '超期', hl.level === 'stall' ? 'bad' : 'warn') : ''}</b></div>
         <div><span>来源明细</span><b>${esc(o.sub)}</b></div><div><span>创建日期</span><b class="num">${fmt.ymd(o.createdAt)}</b></div><div><span>${o.closedAt ? '结案日期' : '预计成交'}</span><b class="num">${fmt.ymd(o.closedAt || o.expectAt)}</b></div>
         <div><span>客户类型</span><b>${o.isOldCust ? '老客户' : '新客户'}</b></div><div><span>行业 / 区域</span><b>${o.industry} · ${o.region}</b></div><div><span>联系人</span><b>${esc(o.contact)}</b></div></div>
         <h4>阶段推进</h4>${track(o)}${o.status === 'LOST' ? `<div class="note" style="margin-top:8px">输单于「${C.stage(o.lostStage).name}」阶段，原因：<b>${o.lostReason}</b></div>` : ''}
         ${hl && hl.reasons.length ? `<div style="margin-top:8px">${hl.reasons.map((r) => UI.tag(r, hl.level === 'stall' ? 'bad' : 'warn')).join(' ')}</div>` : ''}${advice ? `<div class="note" style="margin-top:8px">${advice}</div>` : ''}
         <h4>跟进记录（共 ${fl.length} 次，最近 ${Math.min(10, fl.length)} 条）</h4>${fuList(fl)}
         <h4>来源线索</h4><div class="kv k3"><div><span>线索编号</span><b>${l.id}</b></div><div><span>线索创建</span><b class="num">${fmt.ymd(l.createdAt)}</b></div><div><span>首次响应</span><b>${l.source === 'SELF' ? '自开发' : fmt.dur(l.respH)}</b></div>${l.referrer ? `<div><span>转介绍人（客服）</span><b>${C.csr(l.referrer).name}</b></div>` : ''}<div><span>线索 → 商机</span><b>${fmt.days((l.convAt - l.createdAt) / DAY)}</b></div></div>`);
    },
    lead(id) {
      const l = C.lead(id); if (l.source === 'CS') return Detail.ref(id); if (l.opp) return Detail.opp(l.opp); const fl = IDX.fuOf(l.id);
      const stName = { NEW: '待联系', FOLLOWING: '跟进中', INVALID: '无效', CLOSED: '已关闭', CONVERTED: '已转商机' }[l.status];
      Drawer.open(esc(l.company), `${l.id} · 负责人 ${rn(l.owner)}`,
        `<div class="kv k3"><div><span>来源</span><b>${UI.src(l.source)}</b></div><div><span>来源明细</span><b>${esc(l.sub)}</b></div><div><span>状态</span><b>${UI.tag(stName, l.status === 'NEW' ? 'warn' : '')}</b></div><div><span>创建时间</span><b class="num">${fmt.dt(l.createdAt)}</b></div><div><span>分配时间</span><b class="num">${fmt.dt(l.assignedAt)}</b></div><div><span>首次响应</span><b>${l.contactAt ? fmt.dur(l.respH) : '尚未联系'}</b></div><div><span>行业 / 区域</span><b>${l.industry} · ${l.region}</b></div><div><span>联系人</span><b>${esc(l.contact)}</b></div><div><span>${l.closeReason ? '关闭原因' : '预估金额'}</span><b>${l.closeReason || fmt.wan(l.estAmt) + ' 万元'}</b></div></div><h4>跟进记录（共 ${fl.length} 次）</h4>${fuList(fl)}`);
    },
    /* 转介绍案例：完整闭环时间线 + 催办 / 改派 */
    ref(id, onChange) {
      const l = C.lead(id), c = Q.refCase(l), o = c.o; const tl = [];
      const asgH = l.assignedAt ? (l.assignedAt - l.createdAt) / H : null;
      tl.push(['key', l.createdAt, `客服 <b>${C.csr(l.referrer).name}</b> 提交转介绍`, esc(l.sub) + (l.isOldCust ? ' · 老客户' : ' · 新客户')]);
      if (l.assignedAt) tl.push([asgH > RULES.csAssignH ? 'bad' : '', l.assignedAt, `分配给销售 <b>${rn(l.owner)}</b>`, `用时 ${fmt.dur(asgH)}${asgH > RULES.csAssignH ? '，超出 4 小时分配时限' : ''}`]); else tl.push(['bad', null, '尚未分配销售', `已等待 ${fmt.dur((NOW - l.createdAt) / H)}`]);
      if (l.contactAt) tl.push([l.respH > RULES.csSlaH ? 'bad' : 'ok', l.contactAt, '销售首次联系客户', `首响 ${fmt.dur(l.respH)}${l.respH > RULES.csSlaH ? '，超出 24 小时时限' : '，达标'}`]); else if (l.assignedAt) tl.push(['bad', null, '销售尚未首次联系', l.status === 'CLOSED' ? '超 30 天未联系，已回收公海' : `已等待 ${fmt.dur((NOW - l.assignedAt) / H)}`]);
      if (l.contactAt) tl.push(l.feedbackAt ? ['', l.feedbackAt, '销售已向客服回执', '客服可见进展，可同步回复客户'] : ['acc', null, '销售未向客服回执', '客服无法得知进展，闭环缺失']);
      if (o) { tl.push(['key', o.createdAt, `转为商机 ${o.id}`, `金额 ${fmt.wan(o.amount)} 万元 · ${o.product}`]); o.hist.slice(1).forEach((h) => tl.push(['', h.at, `进入「${C.stage(h.stage).name}」`, ''])); if (o.status === 'WON') tl.push(['ok', o.closedAt, '赢单', `从转介绍到成交 ${fmt.days((o.closedAt - l.createdAt) / DAY)}`]); if (o.status === 'LOST') tl.push(['bad', o.closedAt, '输单', `原因：${o.lostReason}`]); }
      else if (l.closedAt) tl.push(['bad', l.closedAt, c.st, `原因：${l.closeReason}`]);
      const fl = IDX.fuOf(l.id).concat(o ? IDX.fuOf(o.id) : []);
      const urged = Store.get('crm:urge', {})[l.id];
      const foot = c.open ? `<button class="btn" data-ref-act="reassign">${ic('swap')}${l.owner ? '改派' : '分配'}</button>${l.owner ? `<button class="btn acc" data-ref-act="urge">${ic('bell')}${urged ? '再次催办' : '催办销售'}</button>` : ''}` : '';
      const d = Drawer.open(esc(l.company), `${l.id} · 客服转介绍 · ${c.st}`,
        `<div class="kv k3"><div><span>当前状态</span><b>${UI.tag(c.st, c.open ? 'acc' : c.st === '已成交' ? 'ok' : '')} ${c.open ? UI.risk(c.risk) : ''}</b></div><div><span>${o ? '商机金额' : '预估金额'}</span><b class="num">${fmt.wan(c.amount)} 万元</b></div><div><span>账龄</span><b class="num">${fmt.days(c.age)}</b></div>
         <div><span>转介绍人（客服）</span><b>${C.csr(l.referrer).name}</b></div><div><span>接收销售</span><b>${rn(l.owner)}${l.owner ? ' · ' + C.team(C.rep(l.owner).team).name : ''}</b></div><div><span>最近跟进</span><b>${c.lastFu ? fmt.ago(c.lastFu) : '无'}</b></div>
         <div><span>联系人</span><b>${esc(l.contact)}</b></div><div><span>行业 / 区域</span><b>${l.industry} · ${l.region}</b></div><div><span>下次计划</span><b>${c.open ? (c.nextPlanAt ? fmt.date(c.nextPlanAt) + (c.nextPlanAt < NOW ? '（已过期）' : '') : '未约定') : '—'}</b></div></div>
         ${c.open && c.reasons.length && c.risk > 1 ? `<div style="margin-top:10px">${c.reasons.map((r) => UI.tag(r, c.risk >= 3 ? 'bad' : 'warn')).join(' ')}</div>` : ''}${urged ? `<div class="note" style="margin-top:8px">已于 ${fmt.dt(urged)} 催办，系统将在 24 小时后复查；仍无跟进则升级至销售主管。</div>` : ''}
         ${o && o.status === 'OPEN' ? `<h4>商机阶段</h4>${track(o)}` : ''}
         <h4>转介绍闭环时间线</h4><ul class="tl">${tl.map((x) => `<li class="${x[0]}"><div class="tm">${x[1] ? fmt.dt(x[1]) : '—'}</div><div>${x[2]}</div>${x[3] ? `<div style="color:#8a94a2;font-size:12px">${x[3]}</div>` : ''}</li>`).join('')}</ul>
         <h4>跟进记录（共 ${fl.length} 次，最近 ${Math.min(8, fl.length)} 条）</h4>${fuList(fl, 8)}`, foot);
      $$('[data-ref-act]', d).forEach((b) => b.onclick = () => b.dataset.refAct === 'urge' ? Act.urge([l.id], () => { Detail.ref(id, onChange); onChange && onChange(); }) : Act.reassign(l.id, () => { Detail.ref(id, onChange); onChange && onChange(); }));
    },
    cust(id) {
      const c = C.cust(id); const os = C.opps.filter((o) => o.cust === id).sort((a, b) => b.createdAt - a.createdAt); const fl = C.fus.filter((f) => f.cust === id); const last = IDX.lastTouch(id); const limit = RULES.custTouch[c.tier];
      Drawer.open(esc(c.company), `${c.id} · ${c.tier} 级客户 · 负责人 ${rn(c.owner)}`,
        `<div class="kv k3"><div><span>客户等级</span><b>${UI.tag(c.tier + ' 级', c.tier === 'A' ? 'acc' : c.tier === 'B' ? 'pri' : '')}</b></div><div><span>累计成交</span><b class="num">${fmt.wan(c.wonAmt)} 万元 / ${c.wonCount} 单</b></div><div><span>首次成交</span><b class="num">${fmt.ymd(c.firstDealAt)}</b></div><div><span>最近触达</span><b>${fmt.ago(last)}</b></div><div><span>回访要求</span><b>${limit} 天内至少一次</b></div><div><span>行业 / 区域</span><b>${c.industry} · ${c.region}</b></div></div>
         <h4>商机记录（CRM 启用以来 ${os.length} 个）</h4>${os.length ? `<table class="t"><thead><tr><th>创建</th><th>产品</th><th>来源</th><th class="r">金额（万元）</th><th>状态</th></tr></thead><tbody>${os.slice(0, 8).map((o) => `<tr><td class="nw num">${fmt.ymd(o.createdAt)}</td><td>${o.product}</td><td>${UI.src(o.source)}</td><td class="r">${fmt.wan(o.amount)}</td><td>${UI.stage(o)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty" style="padding:12px 0">暂无</div>'}
         <h4>跟进记录（共 ${fl.length} 次）</h4>${fuList(fl, 10)}`);
    },
  };
  const Act = {
    urge(ids, done) { const u = Store.get('crm:urge', {}); ids.forEach((id) => u[id] = Date.now()); Store.set('crm:urge', u); const names = Array.from(new Set(ids.map((id) => rn(C.lead(id).owner)))); UI.toast(`已向 ${names.slice(0, 3).join('、')}${names.length > 3 ? ' 等 ' + names.length + ' 人' : ''}发送催办（企业微信 + CRM 待办），并抄送其主管`); done && done(); },
    urged: (id) => Store.get('crm:urge', {})[id],
    reassign(id, done) {
      const l = C.lead(id);
      const cases = C.leads.filter((x) => x.source === 'CS').map(Q.refCase).filter((c) => c.open);
      const opt = C.reps.filter((r) => r.id !== l.owner).map((r) => { const n = cases.filter((c) => c.owner === r.id).length; const rs = M.resp(C.leads.filter((x) => x.source === 'CS' && x.owner === r.id && x.createdAt > NOW - 90 * DAY), RULES.csSlaH); return { r, n, rate: rs.rate }; }).sort((a, b) => (b.rate || 0) - (a.rate || 0));
      const m = Modal.open(l.owner ? '改派转介绍' : '分配转介绍', `<div class="form"><label>客户</label><div><b>${esc(l.company)}</b>${l.owner ? `　当前负责人：${rn(l.owner)}` : ''}</div><label>改派给（按近 90 天转介绍 24 小时首联达标率排序）</label><select class="sel" id="ra-rep">${opt.map((x) => `<option value="${x.r.id}">${x.r.name} · ${C.team(x.r.team).name} · 达标率 ${fmt.pct(x.rate, 0)} · 在手转介绍 ${x.n} 条</option>`).join('')}</select><label>原因</label><select class="sel" id="ra-why"><option>超时未首联</option><option>长期无跟进</option><option>销售负荷过高</option><option>客户要求更换对接人</option></select><div class="note" style="margin-top:12px">改派后：原负责人收到通知，新负责人 24 小时首联计时重新开始，客服转介绍人同步收到变更。</div></div>`, '<button class="btn" id="ra-no">取消</button><button class="btn pri" id="ra-ok">确认</button>');
      $('#ra-no', m).onclick = Modal.close; $('#ra-ok', m).onclick = () => { const to = $('#ra-rep', m).value; const ra = Store.get('crm:reassign', {}); ra[id] = to; Store.set('crm:reassign', ra); l.owner = to; if (!l.contactAt) l.assignedAt = NOW; if (l.opp) C.opp(l.opp).owner = to; Modal.close(); UI.toast(`已改派给 ${rn(to)}${l.contactAt ? '，历史跟进记录随单移交' : '，首联计时重新开始'}`); done && done(); };
    },
  };

  /* ---------- 页面框架 ---------- */
  const NAV = [['总览', [['index', '管理驾驶舱', 'home']]], ['过程管理', [['source', '来源分析', 'src'], ['referral', '转介绍专项', 'ref'], ['pipeline', '商机推进', 'pipe'], ['followup', '客户跟进', 'fu']]], ['结果与团队', [['deals', '成交分析', 'deal'], ['team', '团队与个人', 'team']]], ['复盘与报表', [['review', '复盘报告', 'rev'], ['reports', '报表中心', 'rep'], ['metrics', '指标口径', 'book']]]];
  const App = {
    F, P: null, cfg: null,
    mount(cfg) {
      App.cfg = cfg; const use = cfg.filters || ['range', 'team', 'rep', 'src']; const ranges = cfg.ranges || Object.keys(RANGES);
      if (use.includes('range') && !ranges.includes(F.range)) F.range = ranges[0];
      S.reps = null; const hi = C.leads.filter((l) => l.source === 'CS').map(Q.refCase).filter((c) => c.open && c.risk >= 3).length;
      document.body.innerHTML = `<div class="app"><aside class="side"><div class="brand"><b>营销销售数据看板</b><span>CRM · 线索 / 商机 / 客户 / 跟进</span></div><nav class="nav">${NAV.map((g) => `<div class="grp">${g[0]}</div>` + g[1].map((n) => `<a href="${n[0]}.html" class="${n[0] === cfg.active ? 'on' : ''}">${ic(n[2])}<span>${n[1]}</span>${n[0] === 'referral' && hi ? `<span class="badge" title="转介绍未成交高风险">${hi}</span>` : ''}</a>`).join('')).join('')}</nav><div class="foot">演示数据 · 截至 ${fmt.ymd(NOW)} 18:00<br><a id="reset-demo">重置演示操作</a></div></aside>
        <div class="main"><header class="top"><div><h1>${cfg.title}</h1><p>${cfg.desc || ''}</p></div><div class="sp"></div><div class="asof">${cfg.actions || ''}</div></header>
        ${use.length ? `<div class="filters noprint">${use.includes('range') ? `<div class="fl"><span>时间</span>${UI.seg('range', ranges.map((k) => [k, RANGES[k]]), F.range)}</div>` : ''}${use.includes('team') ? `<div class="fl"><span>团队</span><select class="sel" id="f-team"></select></div>` : ''}${use.includes('rep') ? `<div class="fl"><span>销售</span><select class="sel" id="f-rep"></select></div>` : ''}${use.includes('src') ? `<div class="fl"><span>来源</span>${UI.seg('src', [['', '全部']].concat(Object.values(C.SOURCES).map((s) => [s.id, s.name])), F.src)}</div>` : ''}<div class="cmp" id="f-cmp"></div></div>` : ''}
        <div class="view" id="view"></div></div></div>`;
      $('#reset-demo').onclick = () => { ['crm:urge', 'crm:reassign', 'crm:actions', 'crm:subs'].forEach((k) => localStorage.removeItem(k)); location.reload(); };
      const fill = () => { const ts = $('#f-team'), rs = $('#f-rep'); if (ts) ts.innerHTML = '<option value="">全部团队</option>' + C.teams.map((t) => `<option value="${t.id}"${t.id === F.team ? ' selected' : ''}>${t.name}</option>`).join(''); if (rs) rs.innerHTML = '<option value="">全部销售</option>' + C.reps.filter((r) => !F.team || r.team === F.team).map((r) => `<option value="${r.id}"${r.id === F.rep ? ' selected' : ''}>${r.name}</option>`).join(''); };
      const run = () => {
        if (F.rep && F.team && C.rep(F.rep).team !== F.team) F.rep = '';
        Store.set('crm:filter', F); fill();
        S.reps = !use.includes('team') && !use.includes('rep') ? null : F.rep ? new Set([F.rep]) : F.team ? new Set(C.reps.filter((r) => r.team === F.team).map((r) => r.id)) : null;
        S.src = use.includes('src') ? F.src : '';
        const P = App.P = Period.of(use.includes('range') ? F.range : 'm');
        const cmp = $('#f-cmp'); if (cmp) cmp.innerHTML = use.includes('range') ? `${P.label} · ${P.cmp}` : `<span class="snap">当前快照</span> 截至 ${fmt.ymd(NOW)} 18:00`;
        if (w.CH) w.CH.disposeAll();
        cfg.render({ F, P, el: $('#view'), scopeName: F.rep ? C.rep(F.rep).name : F.team ? C.team(F.team).name : '全公司' });
      };
      App.rerender = run;
      const bar = $('.filters'); if (bar) {
        bar.addEventListener('click', (e) => { const b = e.target.closest('[data-seg] button'); if (!b) return; const k = b.parentNode.dataset.seg; if (!(k in F)) return; F[k] = b.dataset.v; $$('button', b.parentNode).forEach((x) => x.classList.toggle('on', x === b)); run(); });
        bar.addEventListener('change', (e) => { if (e.target.id === 'f-team') { F.team = e.target.value; F.rep = ''; run(); } if (e.target.id === 'f-rep') { F.rep = e.target.value; run(); } });
      }
      run();
    },
    /* 页面内的局部分段开关：data-seg 不在全局筛选里时回调 */
    onSeg(el, name, fn) { const s = $(`[data-seg="${name}"]`, el); if (!s) return; s.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $$('button', s).forEach((x) => x.classList.toggle('on', x === b)); fn(b.dataset.v); }); },
  };

  Object.assign(w, { $, $$, esc, fmt, M, Q, UI, Period, Drawer, Modal, Detail, Act, App, Store, IDX, RANGES });
})(window);
