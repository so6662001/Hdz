/* 拉一份数据：data / error / loading 三个状态 + reload。
 * 重新加载时保留旧数据，页面不会闪成加载占位；只有第一次加载或加载失败且没有旧数据时才显示占位。 */
import { ref } from 'vue'

export function useLoad(fn, { immediate = true } = {}) {
  const data = ref(null)
  const error = ref('')
  const loading = ref(false)
  let seq = 0
  async function load() {
    const my = ++seq
    loading.value = true
    error.value = ''
    try {
      const d = await fn()
      if (my === seq) data.value = d
    } catch (e) {
      if (my === seq) error.value = e.message || '加载失败'
    } finally {
      if (my === seq) loading.value = false
    }
  }
  if (immediate) load()
  return { data, error, loading, load }
}
