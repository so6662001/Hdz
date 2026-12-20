import { ref, watch, toValue } from 'vue'

/* 后端分页的表格。
 * fetcher(params) 返回 { list, total, page, size }；params 是筛选条件（ref / getter），变化时回到第一页。
 * 配合 <DataTable remote v-bind="table.bind" @change="table.onChange" /> 使用 */
export function useRemoteTable(fetcher, params, { size = 12, sort = null } = {}) {
  const rows = ref([])
  const total = ref(0)
  const page = ref(1)
  const sortState = ref(sort)
  const loading = ref(false)
  let seq = 0

  async function load() {
    const id = ++seq
    loading.value = true
    try {
      const res = await fetcher({
        ...toValue(params),
        page: page.value,
        size,
        sortBy: sortState.value ? sortState.value.key : undefined,
        order: sortState.value ? sortState.value.order : undefined,
      })
      if (id !== seq) return
      rows.value = res.list
      total.value = res.total
    } finally {
      if (id === seq) loading.value = false
    }
  }

  function onChange({ page: p, sort: s }) {
    page.value = p
    sortState.value = s
    load()
  }

  /* 当前的筛选 + 排序参数（不含分页），导出时用 */
  const query = () => ({
    ...toValue(params),
    sortBy: sortState.value ? sortState.value.key : undefined,
    order: sortState.value ? sortState.value.order : undefined,
  })

  watch(
    () => JSON.stringify(toValue(params)),
    () => {
      page.value = 1
      load()
    },
    { immediate: true },
  )

  return { rows, total, page, size, sort: sortState, loading, load, onChange, query }
}
