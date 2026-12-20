/* 图表配置生成：每个函数返回一个 ECharts option，交给 <EChart :option="…" /> 渲染。
 *
 * barOption({ cats, series, horiz, pct, max, y2, unit, barW, grid, legend, rotate, tipExtra })
 *   柱 / 线组合。series：[{ name, data, color, stack, line, y2, label, dash, area, unit, pct, ext }]
 *   - line：画成折线；y2：使用右侧坐标轴；label：显示数值（可传函数 (value, index) => 文本）
 *   - horiz：横向条形；pct：数值轴按百分比显示；y2：{ pct, max, unit } 右轴设置
 *   - tipExtra：(dataIndex) => 追加到提示框里的 HTML
 * pieOption({ data: [{ name, value, color }], title, sub, unit })  环形图
 * heatOption({ xs, ys, data: [[xi, yi, value]], max, fmt, colors })  热力图
 * radarOption({ inds, series: [{ name, data, color, dash }] })  雷达图（各维度 0–100）
 * waterfallOption({ unit, items: [{ name, value, total, note }] })  瀑布图，total 为真表示从 0 起的合计柱
 *
 * 需要这里没有的图形时，直接手写 option 并复用 axisCat / axisVal / tooltip / legend。 */
import { PAL } from './echarts'

const INK = '#1c2430'
const INK2 = '#56616f'
const INK3 = '#8a94a2'
const LINE = '#e2e7ee'

export { PAL }

export const axisCat = (data, o) =>
  Object.assign(
    {
      type: 'category',
      data,
      axisLine: { lineStyle: { color: LINE } },
      axisTick: { show: false },
      axisLabel: { color: INK2, fontSize: 12, interval: 0, hideOverlap: true },
    },
    o || {},
  )

export const axisVal = (o) =>
  Object.assign(
    {
      type: 'value',
      splitLine: { lineStyle: { color: '#eef1f5' } },
      axisLabel: { color: INK3, fontSize: 11 },
      axisLine: { show: false },
      nameTextStyle: { color: INK3, fontSize: 11 },
    },
    o || {},
  )

export const tooltip = (o) =>
  Object.assign(
    {
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(27,79,138,.05)' } },
      backgroundColor: '#fff',
      borderColor: LINE,
      borderWidth: 1,
      padding: [8, 10],
      textStyle: { color: INK, fontSize: 12 },
      extraCssText: 'box-shadow:none;border-radius:4px;',
    },
    o || {},
  )

export const legend = (o) =>
  Object.assign(
    { top: 0, right: 0, itemWidth: 10, itemHeight: 10, icon: 'rect', textStyle: { color: INK2, fontSize: 12 } },
    o || {},
  )

export function barOption(o) {
  const cat = axisCat(
    o.cats,
    o.rotate ? { axisLabel: { color: INK2, fontSize: 12, interval: 0, rotate: o.rotate } } : null,
  )
  const val = axisVal({
    name: o.unit || '',
    axisLabel: { color: INK3, fontSize: 11, formatter: o.pct ? (v) => Math.round(v * 100) + '%' : undefined },
    max: o.max,
  })
  const val2 = o.y2
    ? axisVal({
        name: o.y2.unit || '',
        splitLine: { show: false },
        axisLabel: { color: INK3, fontSize: 11, formatter: o.y2.pct ? (v) => Math.round(v * 100) + '%' : undefined },
        min: 0,
        max: o.y2.max,
      })
    : null
  const vf = (s, v) =>
    v == null || v === '-'
      ? '—'
      : s.pct || (o.pct && !s.y2) || (s.y2 && o.y2 && o.y2.pct)
        ? (v * 100).toFixed(1) + '%'
        : Number(v).toLocaleString('zh-CN', { maximumFractionDigits: 1 }) + (s.unit || '')
  const series = o.series.map((s) =>
    Object.assign(
      {
        name: s.name,
        type: s.line ? 'line' : 'bar',
        data: s.data,
        stack: s.stack,
        yAxisIndex: !o.horiz && s.y2 ? 1 : 0,
        xAxisIndex: o.horiz && s.y2 ? 1 : 0,
        itemStyle: { color: s.color },
        barMaxWidth: o.barW || 26,
        emphasis: { disabled: true },
        label: s.label
          ? {
              show: true,
              position: s.stack ? 'inside' : o.horiz ? 'right' : 'top',
              color: s.stack ? '#fff' : INK2,
              fontSize: 11,
              fontFamily: 'Arial',
              formatter: (p) =>
                p.value ? (typeof s.label === 'function' ? s.label(p.value, p.dataIndex) : vf(s, p.value)) : '',
            }
          : undefined,
      },
      s.line
        ? {
            symbol: 'circle',
            symbolSize: 6,
            lineStyle: { width: 2, color: s.color, type: s.dash ? 'dashed' : 'solid' },
            areaStyle: s.area ? { color: s.color, opacity: 0.08 } : undefined,
            connectNulls: false,
          }
        : {},
      s.ext || {},
    ),
  )
  return {
    grid: Object.assign(
      { left: 8, right: o.y2 ? 8 : 14, top: o.legend === false ? 16 : 34, bottom: 4, containLabel: true },
      o.grid || {},
    ),
    legend: o.legend === false ? { show: false } : legend(),
    tooltip: tooltip({
      formatter: (ps) =>
        `<b>${ps[0].axisValueLabel}</b>` +
        ps.map((p) => `<br>${p.marker}${p.seriesName}　<b>${vf(o.series[p.seriesIndex], p.value)}</b>`).join('') +
        (o.tipExtra ? o.tipExtra(ps[0].dataIndex) : ''),
    }),
    xAxis: o.horiz ? (val2 ? [val, val2] : val) : cat,
    yAxis: o.horiz ? Object.assign(cat, { inverse: true }) : val2 ? [val, val2] : val,
    series,
  }
}

export function pieOption(o) {
  const total = o.data.reduce((s, d) => s + d.value, 0)
  return {
    tooltip: tooltip({
      trigger: 'item',
      formatter: (p) =>
        `${p.marker}${p.name}　<b>${Number(p.value).toLocaleString('zh-CN', { maximumFractionDigits: 1 })}${o.unit || ''}</b>　${p.percent}%`,
    }),
    legend: legend({
      orient: 'vertical',
      top: 'middle',
      right: 4,
      formatter: (n) => {
        const d = o.data.find((x) => x.name === n)
        return n + '  ' + (total ? ((d.value / total) * 100).toFixed(0) : 0) + '%'
      },
    }),
    title: o.title
      ? {
          text: o.title,
          subtext: o.sub || '',
          left: '31%',
          top: '38%',
          textAlign: 'center',
          textStyle: { fontSize: 20, color: INK, fontFamily: 'Arial', fontWeight: 600 },
          subtextStyle: { fontSize: 12, color: INK3 },
          itemGap: 4,
        }
      : undefined,
    series: [
      {
        type: 'pie',
        radius: ['52%', '76%'],
        center: ['32%', '50%'],
        data: o.data.map((d, i) => ({
          name: d.name,
          value: d.value,
          itemStyle: { color: d.color || PAL[i % PAL.length], borderColor: '#fff', borderWidth: 2 },
        })),
        label: { show: false },
        emphasis: { scale: false },
      },
    ],
  }
}

/* 热力：data = [[xi, yi, value]] */
export function heatOption(o) {
  return {
    grid: { left: 8, right: 14, top: 10, bottom: 30, containLabel: true },
    tooltip: tooltip({
      trigger: 'item',
      formatter: (p) => `${o.ys[p.value[1]]} · ${o.xs[p.value[0]]}<br><b>${o.fmt ? o.fmt(p.value[2]) : p.value[2]}</b>`,
    }),
    xAxis: axisCat(o.xs, { splitArea: { show: false }, position: 'top' }),
    yAxis: axisCat(o.ys, { inverse: true }),
    visualMap: {
      min: o.min || 0,
      max: o.max,
      show: false,
      inRange: { color: o.colors || ['#f2f5f9', '#b9cde3', '#1b4f8a'] },
    },
    series: [
      {
        type: 'heatmap',
        data: o.data,
        label: {
          show: true,
          fontSize: 11,
          fontFamily: 'Arial',
          color: INK,
          formatter: (p) => (o.fmt ? o.fmt(p.value[2]) : p.value[2]),
        },
        itemStyle: { borderColor: '#fff', borderWidth: 2 },
        emphasis: { disabled: true },
      },
    ],
  }
}

export function radarOption(o) {
  return {
    legend: legend({ top: 0, left: 'center', right: 'auto' }),
    tooltip: tooltip({ trigger: 'item' }),
    radar: {
      indicator: o.inds.map((n) => ({ name: n, max: 100 })),
      radius: '62%',
      center: ['50%', '56%'],
      splitNumber: 4,
      axisName: { color: INK2, fontSize: 12 },
      splitLine: { lineStyle: { color: LINE } },
      splitArea: { areaStyle: { color: ['#fff', '#f8f9fb'] } },
      axisLine: { lineStyle: { color: LINE } },
    },
    series: [
      {
        type: 'radar',
        symbolSize: 4,
        data: o.series.map((s, i) => ({
          name: s.name,
          value: s.data,
          lineStyle: { color: s.color || PAL[i], width: 2, type: s.dash ? 'dashed' : 'solid' },
          itemStyle: { color: s.color || PAL[i] },
          areaStyle: { color: s.color || PAL[i], opacity: s.dash ? 0 : 0.1 },
        })),
      },
    ],
  }
}

export function waterfallOption(o) {
  let run = 0
  const base = [],
    up = [],
    down = [],
    tot = []
  o.items.forEach((it) => {
    if (it.total) {
      base.push(0)
      tot.push(it.value)
      up.push('-')
      down.push('-')
      run = it.value
    } else {
      tot.push('-')
      if (it.value >= 0) {
        base.push(run)
        up.push(it.value)
        down.push('-')
      } else {
        base.push(run + it.value)
        up.push('-')
        down.push(-it.value)
      }
      run += it.value
    }
  })
  const lab = (sign) => ({
    show: true,
    position: 'top',
    fontSize: 11,
    fontFamily: 'Arial',
    color: INK2,
    formatter: (p) =>
      p.value === '-' ? '' : sign + Number(p.value).toLocaleString('zh-CN', { maximumFractionDigits: 1 }),
  })
  return {
    grid: { left: 8, right: 14, top: 26, bottom: 4, containLabel: true },
    tooltip: tooltip({
      formatter: (ps) => {
        const i = ps[0].dataIndex,
          it = o.items[i]
        return `<b>${it.name}</b><br>${it.total ? '' : it.value >= 0 ? '+' : ''}${Number(it.value).toLocaleString('zh-CN', { maximumFractionDigits: 1 })}${o.unit || ''}${it.note ? '<br><span style="color:#8a94a2">' + it.note + '</span>' : ''}`
      },
    }),
    xAxis: axisCat(o.items.map((i) => i.name)),
    yAxis: axisVal({ name: o.unit || '' }),
    series: [
      {
        type: 'bar',
        stack: 'w',
        data: base,
        itemStyle: { color: 'transparent' },
        emphasis: { disabled: true },
        silent: true,
        barMaxWidth: 44,
      },
      {
        type: 'bar',
        stack: 'w',
        name: '合计',
        data: tot,
        itemStyle: { color: '#1b4f8a' },
        label: lab(''),
        emphasis: { disabled: true },
      },
      {
        type: 'bar',
        stack: 'w',
        name: '增加',
        data: up,
        itemStyle: { color: '#1f8a4c' },
        label: lab('+'),
        emphasis: { disabled: true },
      },
      {
        type: 'bar',
        stack: 'w',
        name: '减少',
        data: down,
        itemStyle: { color: '#c92a2a' },
        label: lab('−'),
        emphasis: { disabled: true },
      },
    ],
  }
}
