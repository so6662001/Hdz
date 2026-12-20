import { ref, shallowRef, watch, toValue } from 'vue'
import { useFilterParams } from './useFilterParams'

/* 页面汇总数据：筛选变化时自动重新请求。
 * fetcher(params) 是 src/api 里的接口函数；extra 是页面自己的额外参数（可以是 ref / getter）。
 * 返回 data（接口返回的 data）、loading、error、reload、params（当前筛选参数） */
export function usePageData(fetcher, extra) {
  const params = useFilterParams()
  const data = shallowRef(null)
  const loading = ref(false)
  const error = ref(null)
  let seq = 0

  async function reload() {
    const id = ++seq
    loading.value = true
    error.value = null
    try {
      const res = await fetcher({ ...params.value, ...(extra ? toValue(extra) : {}) })
      if (id === seq) data.value = res
    } catch (e) {
      if (id === seq) error.value = e
    } finally {
      if (id === seq) loading.value = false
    }
  }

  watch(() => JSON.stringify([params.value, extra ? toValue(extra) : null]), reload, { immediate: true })

  return { data, loading, error, reload, params }
}
