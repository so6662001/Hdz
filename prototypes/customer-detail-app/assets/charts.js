/* 轻量 SVG 图表：柱 + 线双轴组合图、迷你折线。不依赖第三方库。 */
;(function () {
  'use strict'
  const niceStep = (x) => {
    if (x <= 0) return 1
    const p = Math.pow(10, Math.floor(Math.log10(x)))
    const n = x / p
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
  }
  const axis = (max) => {
    const step = niceStep(max / 4)
    return { step, max: step * 4 }
  }
  const tick = (v) => (Math.abs(v) >= 100 || Number.isInteger(v) ? String(Math.round(v * 100) / 100) : v.toFixed(v < 1 ? 2 : 1).replace(/\.?0+$/, ''))

  // 单调三次插值：曲线不会在两个点之间冲到 0 以下
  function mono(pts) {
    const n = pts.length
    if (n < 3) return 'M' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L')
    const dx = [],
      s = [],
      t = []
    for (let i = 0; i < n - 1; i++) {
      dx[i] = pts[i + 1][0] - pts[i][0]
      s[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]
    }
    t[0] = s[0]
    t[n - 1] = s[n - 2]
    for (let i = 1; i < n - 1; i++) t[i] = s[i - 1] * s[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / s[i - 1] + (dx[i] + 2 * dx[i - 1]) / s[i])
    let d = 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1)
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i],
        b = pts[i + 1],
        h = dx[i] / 3
      d += `C${(a[0] + h).toFixed(1)},${(a[1] + t[i] * h).toFixed(1)} ${(b[0] - h).toFixed(1)},${(b[1] - t[i + 1] * h).toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}`
    }
    return d
  }

  /* o: { labels, tips, bar, line, barName, lineName, barUnit, lineUnit, fmtBar, fmtLine, extra(i) } */
  function combo(el, o) {
    const W = el.clientWidth || 340,
      H = o.h || 196
    const m = { l: 34, r: 34, t: 10, b: 24 }
    const iw = W - m.l - m.r,
      ih = H - m.t - m.b
    const n = o.labels.length
    const ab = axis(Math.max(0, ...o.bar)),
      al = axis(Math.max(0, ...o.line))
    const x = (i) => m.l + (iw * (i + 0.5)) / n
    const bw = Math.max(5, Math.min(20, (iw / n) * 0.46))
    const yb = (v) => m.t + ih * (1 - v / ab.max),
      yl = (v) => m.t + ih * (1 - v / al.max)
    let g = ''
    for (let i = 0; i <= 4; i++) {
      const y = m.t + (ih * i) / 4
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}" class="${i === 4 ? 'ax' : 'gd'}"/>`
      g += `<text x="${m.l - 6}" y="${y + 3.5}" text-anchor="end" class="tk">${tick(ab.step * (4 - i))}</text>`
      g += `<text x="${W - m.r + 6}" y="${y + 3.5}" class="tk">${tick(al.step * (4 - i))}</text>`
    }
    const every = Math.ceil(n / 6)
    let bars = '',
      dots = '',
      xl = ''
    o.bar.forEach((v, i) => {
      const y = yb(v),
        h = Math.max(0, m.t + ih - y)
      if (h > 0) bars += `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(4, bw / 2, h)}" class="c-bar"/>`
      dots += `<circle cx="${x(i).toFixed(1)}" cy="${yl(o.line[i]).toFixed(1)}" r="3" class="c-dot"/>`
      if (i % every === 0) xl += `<text x="${x(i).toFixed(1)}" y="${H - 7}" text-anchor="middle" class="tk">${o.labels[i]}</text>`
    })
    const pts = o.line.map((v, i) => [x(i), yl(v)])
    const lp = mono(pts)
    const area = n > 1 ? `<path d="${lp}L${pts[n - 1][0].toFixed(1)},${m.t + ih}L${pts[0][0].toFixed(1)},${m.t + ih}Z" class="c-area"/>` : ''
    el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs>
        <linearGradient id="cg-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5B8CFF"/><stop offset="1" stop-color="#A9C3FF"/></linearGradient>
        <linearGradient id="cg-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F59E0B" stop-opacity=".16"/><stop offset="1" stop-color="#F59E0B" stop-opacity="0"/></linearGradient>
      </defs>
      ${g}<rect class="c-hl" x="0" y="${m.t}" width="${(iw / n).toFixed(1)}" height="${ih}" rx="6" style="display:none"/>
      ${bars}${area}<path d="${lp}" class="c-ln"/>${dots}${xl}
    </svg><div class="ctip" hidden></div>`
    const tip = el.querySelector('.ctip'),
      hl = el.querySelector('.c-hl')
    let cur = -1
    function show(i) {
      if (i === cur) return
      cur = i
      if (i < 0) {
        tip.hidden = true
        hl.style.display = 'none'
        return
      }
      hl.style.display = ''
      hl.setAttribute('x', (m.l + (iw * i) / n).toFixed(1))
      tip.hidden = false
      tip.innerHTML = `<b>${o.tips ? o.tips[i] : o.labels[i]}</b>
        <div><i class="sw s-bar"></i>${o.barName}<span>${o.fmtBar(o.bar[i])}</span></div>
        <div><i class="sw s-ln"></i>${o.lineName}<span>${o.fmtLine(o.line[i])}</span></div>${o.extra ? o.extra(i) : ''}`
      const tw = tip.offsetWidth
      tip.style.left = Math.max(4, Math.min(W - tw - 4, x(i) - tw / 2)) + 'px'
    }
    const at = (e) => {
      const r = el.getBoundingClientRect()
      const px = ((e.clientX - r.left) / r.width) * W
      if (px < m.l || px > W - m.r) return -1
      return Math.max(0, Math.min(n - 1, Math.floor(((px - m.l) / iw) * n)))
    }
    el.onpointerdown = el.onpointermove = (e) => show(at(e))
    // 触屏抬手后提示留着，点图表外面才收起；鼠标移出即收起
    el.onpointerleave = (e) => {
      if (e.pointerType === 'mouse') show(-1)
    }
    if (el._out) document.removeEventListener('pointerdown', el._out)
    el._out = (e) => {
      if (!el.isConnected) return document.removeEventListener('pointerdown', el._out)
      if (!el.contains(e.target)) show(-1)
    }
    document.addEventListener('pointerdown', el._out)
    return { show }
  }

  function spark(vals, w = 68, h = 24, color = '#2B63F6') {
    const v = vals.filter((x) => x != null)
    if (v.length < 2) return ''
    const mn = Math.min(...v),
      mx = Math.max(...v),
      sp = mx - mn || 1
    const pts = v.map((y, i) => [2 + ((w - 4) * i) / (v.length - 1), 3 + (h - 6) * (1 - (y - mn) / sp)])
    const last = pts[pts.length - 1]
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="spark"><path d="${mono(pts)}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.2" fill="${color}"/></svg>`
  }

  window.Charts = { combo, spark }
})()
