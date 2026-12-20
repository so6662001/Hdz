import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useFilterStore } from '@/stores/filter'

export const ALL_FILTERS = ['range', 'team', 'rep', 'source']

/* 当前页面生效的筛选参数。页面不支持的筛选项不会出现在参数里（见路由 meta.filters） */
export function useFilterParams() {
  const route = useRoute()
  const filter = useFilterStore()
  return computed(() => {
    const use = route.meta.filters || ALL_FILTERS
    const p = {}
    if (use.includes('range')) p.range = filter.range
    if (use.includes('team') && filter.teamId) p.teamId = filter.teamId
    if (use.includes('rep') && filter.repId) p.repId = filter.repId
    if (use.includes('source') && filter.source) p.source = filter.source
    return p
  })
}
