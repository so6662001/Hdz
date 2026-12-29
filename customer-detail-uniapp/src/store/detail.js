/* 客户详情的页面状态。详情页的三个页签、弹层和子页面都读写这一份，
 * 所以从子页面保存跟进回来以后，详情页能直接切到时间轴并刷新。
 * 没用 Pinia：只有这一组页面共享状态，一个 reactive 对象够用，也少一个依赖。 */
import { reactive } from 'vue'
import * as api from '@/api/customer'

const res = () => ({ data: null, loading: false, error: '' })

export const RANGES = [
  { id: 'w', name: '本周' },
  { id: 'm', name: '本月' },
  { id: 'm3', name: '近3月' },
  { id: 'm6', name: '近6月' },
  { id: 'y', name: '近1年' },
  { id: 'c', name: '自定义' },
]

export const store = reactive({
  id: '',
  // 页签和各页签里的选择
  tab: 'base',
  baseTab: 'todo',
  range: 'm',
  custom: { from: '', to: '' },
  specTab: 'freq',
  dim: 'cat',
  dimAll: false,
  tl: 'all',
  tlMonths: 3,
  ai: { status: '', data: null },
  // 接口数据
  header: res(),
  basic: res(),
  value: res(),
  goods: res(),
  timeline: res(),
  // 页面布局：吸顶元素要让出的顶部高度（自定义导航栏 + 页签）
  stickTop: 88,
  // 详情页的滚动位置，页签里的分区导航靠它判断当前分区
  scrollTop: 0,
  // 切换页签后要滚到的分区 id
  goto: '',
  // 从子页面带回来的提示
  flash: '',
  // 子页面改了数据，回到详情页时需要重新拉取
  dirty: false,
  // 子页面要求详情页回来以后切到哪个页签、滚到哪个分区：{ tab, goto }
  back: null,
})

const seqs = {}
async function load(key, fn) {
  const r = store[key]
  const seq = (seqs[key] = (seqs[key] || 0) + 1)
  r.loading = true
  r.error = ''
  try {
    const d = await fn()
    if (seq === seqs[key]) r.data = d
  } catch (e) {
    if (seq === seqs[key]) r.error = e.message || '加载失败'
  } finally {
    if (seq === seqs[key]) r.loading = false
  }
}

export const rangeQuery = () =>
  store.range === 'c' ? { range: 'c', from: store.custom.from, to: store.custom.to } : { range: store.range }

export const loadHeader = () => load('header', () => api.getHeader(store.id))
export const loadBasic = () => load('basic', () => api.getBasic(store.id))
export const loadValue = () => load('value', () => api.getValue(store.id, rangeQuery()))
export const loadGoods = () => load('goods', () => api.getGoods(store.id, rangeQuery(), store.dim))
export const loadTimeline = () => load('timeline', () => api.getTimeline(store.id, store.tl, store.tlMonths))

/** 拉当前页签的数据。已有数据时先显示旧的，新数据回来再替换 */
export function loadTab() {
  if (store.tab === 'base') return loadBasic()
  if (store.tab === 'value') return Promise.all([loadValue(), loadGoods()])
  return loadTimeline()
}
export const refresh = () => Promise.all([loadHeader(), loadTab()])

export function setTab(tab, goto = '') {
  store.goto = goto
  if (store.tab !== tab) store.tab = tab
  return loadTab()
}

export function init(id) {
  if (store.id === id) return
  Object.assign(store, {
    id,
    tab: 'base',
    baseTab: 'todo',
    range: 'm',
    custom: { from: '', to: '' },
    specTab: 'freq',
    dim: 'cat',
    dimAll: false,
    tl: 'all',
    tlMonths: 3,
    ai: { status: '', data: null },
    header: res(),
    basic: res(),
    value: res(),
    goods: res(),
    timeline: res(),
    goto: '',
    flash: '',
    dirty: false,
    back: null,
  })
}
