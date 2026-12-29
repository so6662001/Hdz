/* 页面跳转、提示、复制这些跨端能力的薄封装 */
import { store, init } from '@/store/detail'

const qs = (o) =>
  Object.keys(o)
    .filter((k) => o[k] !== undefined && o[k] !== null && o[k] !== '')
    .map((k) => k + '=' + encodeURIComponent(o[k]))
    .join('&')

export const DEMO_ID = import.meta.env.VITE_DEMO_CUSTOMER_ID || ''

export function toast(title) {
  uni.showToast({ title, icon: 'none', duration: 2200 })
}

export function copy(text, what) {
  uni.setClipboardData({
    data: String(text),
    showToast: false,
    success: () => toast('已复制' + what),
    fail: () => toast('复制失败，请手动选择文字复制'),
  })
}

function currentRoute() {
  const pages = getCurrentPages()
  return pages.length ? pages[pages.length - 1].route || '' : ''
}

/** 打开客户的子页面：orders / ledger / receivable / quotes / license / follow */
export function open(name, query = {}) {
  const path = 'pages/customer/' + name
  if (currentRoute() === path) return
  uni.navigateTo({ url: '/' + path + '?' + qs({ id: store.id, ...query }) })
}

/** 记一笔跟进。from 里可以带 task / plan / order / cat / way / who，表单会按它预填 */
export const openFollow = (from = {}) => open('follow', from)

/** 回到客户详情页（子页面可能叠了好几层） */
export function backToDetail() {
  const pages = getCurrentPages()
  const i = pages.findIndex((p) => p.route === 'pages/customer/detail')
  if (i >= 0 && i < pages.length - 1) uni.navigateBack({ delta: pages.length - 1 - i })
  else uni.reLaunch({ url: '/pages/customer/detail?' + qs({ id: store.id }) })
}

/** 子页面 onLoad 时调用：确定当前客户。直接打开子页面（例如 H5 上刷新）时 store 里还没有客户编号 */
export function usePageCustomer(query) {
  init((query && query.id) || store.id || DEMO_ID)
  return store.id
}
