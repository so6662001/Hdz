import { ref, shallowRef, nextTick, onMounted } from 'vue'

/* 抽屉数据：挂载后请求，拿到数据再滑出 */
export function useDetailData(fetcher) {
  const data = shallowRef(null)
  const open = ref(false)

  async function load() {
    data.value = await fetcher()
    await nextTick()
    open.value = true
  }

  onMounted(() => load().catch(() => {}))

  return { data, open, load }
}
