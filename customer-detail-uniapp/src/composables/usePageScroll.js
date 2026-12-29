/* 页面滚动相关：量元素位置、滚到某个分区 */

/** 查询当前组件里若干选择器的位置。返回 { rects: 与 selectors 一一对应, scrollTop, scrollHeight } */
export function measure(proxy, selectors, all = false) {
  return new Promise((resolve) => {
    const q = uni.createSelectorQuery().in(proxy)
    selectors.forEach((s) => (all ? q.selectAll(s) : q.select(s)).boundingClientRect())
    q.selectViewport().scrollOffset()
    q.exec((res) => {
      const vp = res[res.length - 1] || {}
      resolve({ rects: res.slice(0, -1), scrollTop: vp.scrollTop || 0, scrollHeight: vp.scrollHeight || 0 })
    })
  })
}

/** 把 #id 滚到距离屏幕顶部 offset 的位置 */
export async function scrollToId(proxy, id, offset) {
  const { rects, scrollTop } = await measure(proxy, ['#' + id])
  if (!rects[0]) return
  uni.pageScrollTo({ scrollTop: Math.max(0, Math.round(rects[0].top + scrollTop - offset)), duration: 0 })
}
