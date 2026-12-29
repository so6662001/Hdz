/* 底部弹层栈。页面里调 useSheetHost() 并放一个 <SheetHost />，
 * 页面和它下面的任何组件都可以用 useSheets().open('order', { id }) 打开弹层；弹层里还能再开弹层。 */
import { reactive, provide, inject, onUnmounted } from 'vue'

const KEY = 'sheets'
const LEAVE = 260

export function useSheetHost() {
  const stack = reactive([])
  let seq = 0
  const leave = (item) => {
    if (!item || !item.open) return
    item.open = false
    setTimeout(() => {
      const i = stack.indexOf(item)
      if (i >= 0) stack.splice(i, 1)
    }, LEAVE)
  }
  const api = {
    stack,
    /** type 对应 SheetHost.vue 里的一种弹层，props 原样传给它 */
    open(type, props = {}) {
      stack.push({ key: ++seq, type, props, open: true })
    },
    /** 关掉最上面的一层 */
    close() {
      leave(stack.filter((s) => s.open).pop())
    },
    closeAll() {
      stack.slice().forEach(leave)
    },
    has: () => stack.some((s) => s.open),
  }
  // #ifdef H5
  // 手机上弹层外壳已经拦住了 touchmove；电脑上还要拦鼠标滚轮，否则会带着后面的页面一起滚。
  // 不能用「给 html 加 overflow: hidden」的办法：那样页面会跳回顶部。
  const onWheel = (e) => {
    if (!stack.length) return
    const body = e.target.closest && e.target.closest('.sheet-body')
    const el =
      body && Array.from(body.querySelectorAll('.uni-scroll-view')).find((x) => x.scrollHeight > x.clientHeight + 1)
    const atEnd = el && (e.deltaY < 0 ? el.scrollTop <= 0 : el.scrollTop + el.clientHeight >= el.scrollHeight - 1)
    if (!el || atEnd) e.preventDefault()
  }
  window.addEventListener('wheel', onWheel, { passive: false })
  onUnmounted(() => window.removeEventListener('wheel', onWheel))
  // #endif
  provide(KEY, api)
  return api
}

export const useSheets = () => inject(KEY)
