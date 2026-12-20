<script setup>
/* 数据表：排序、分页、行点击、合计行。
 *
 * columns：[{
 *   key        字段名，也是单元格插槽名：#cell-<key>="{ row, value, index }"
 *   title      表头
 *   align      right | center
 *   width      列宽（px）
 *   nowrap     不换行
 *   tip        表头问号提示
 *   sortable   是否可排序，默认 true
 *   sortKey    排序字段（本地排序时取 row[sortKey]；后端排序时作为 sortBy 传给接口），默认等于 key
 *   asc        第一次点击按升序（文字列常用），默认降序
 *   format     (value, row) => 文本，没有插槽时使用
 * }]
 *
 * 两种模式：
 * - 本地（默认）：rows 是全部数据，组件自己排序和分页（pageSize > 0 时分页）
 * - 后端（remote）：rows 是当前页，另传 total / page / sort，翻页或排序时触发 change 事件
 *   @change="({ page, sort }) => …"，sort 为 { key, order: 'asc' | 'desc' } 或 null
 *
 * summary：合计行，{ 字段名: 文本 }；也可用 #sum-<key> 插槽
 * clickable + @row-click：整行可点 */
import { computed, ref, watch } from 'vue'

const props = defineProps({
  columns: { type: Array, required: true },
  rows: { type: Array, default: () => [] },
  rowKey: { type: String, default: 'id' },
  pageSize: { type: Number, default: 0 },
  defaultSort: { type: Object, default: null },
  remote: { type: Boolean, default: false },
  total: { type: Number, default: 0 },
  page: { type: Number, default: 1 },
  sort: { type: Object, default: null },
  summary: { type: Object, default: null },
  clickable: { type: Boolean, default: false },
  emptyText: { type: String, default: '当前筛选条件下没有数据' },
})
const emit = defineEmits(['change', 'row-click'])

const localSort = ref(props.defaultSort)
const localPage = ref(1)
const curSort = computed(() => (props.remote ? props.sort : localSort.value))
const curPage = computed(() => (props.remote ? props.page : localPage.value))

const sortKeyOf = (c) => c.sortKey || c.key

const sorted = computed(() => {
  if (props.remote || !curSort.value) return props.rows
  const { key, order } = curSort.value
  const dir = order === 'asc' ? 1 : -1
  return props.rows.slice().sort((a, b) => {
    const x = a[key]
    const y = b[key]
    if (x == null && y == null) return 0
    if (x == null) return 1
    if (y == null) return -1
    return (
      (typeof x === 'number' && typeof y === 'number'
        ? x - y
        : String(x).localeCompare(String(y), 'zh', { numeric: true })) * dir
    )
  })
})

const count = computed(() => (props.remote ? props.total : props.rows.length))
const pages = computed(() => (props.pageSize ? Math.max(1, Math.ceil(count.value / props.pageSize)) : 1))
const view = computed(() => {
  if (props.remote || !props.pageSize) return sorted.value
  const p = Math.min(localPage.value, pages.value)
  return sorted.value.slice((p - 1) * props.pageSize, p * props.pageSize)
})

watch(
  () => props.rows,
  () => {
    if (!props.remote) localPage.value = 1
  },
)

function toggleSort(c) {
  if (c.sortable === false) return
  const key = sortKeyOf(c)
  const cur = curSort.value
  const next =
    cur && cur.key === key
      ? { key, order: cur.order === 'asc' ? 'desc' : 'asc' }
      : { key, order: c.asc ? 'asc' : 'desc' }
  if (props.remote) emit('change', { page: 1, sort: next })
  else {
    localSort.value = next
    localPage.value = 1
  }
}

function go(step) {
  const p = Math.min(pages.value, Math.max(1, curPage.value + step))
  if (props.remote) emit('change', { page: p, sort: curSort.value })
  else localPage.value = p
}

function onRow(row, e) {
  if (!props.clickable) return
  if (e.target.closest('button, a, input, select')) return
  emit('row-click', row)
}

const cls = (c) => [c.align === 'right' ? 'r' : c.align === 'center' ? 'c' : '', c.nowrap ? 'nw' : '']

/* 当前排序后的全部行（本地模式），导出时用 */
defineExpose({ sortedRows: () => sorted.value })
</script>

<template>
  <div class="tw">
    <table class="t">
      <thead>
        <tr>
          <th
            v-for="c in columns"
            :key="c.key"
            :class="[cls(c), c.sortable === false ? '' : 's']"
            :style="c.width ? { width: c.width + 'px' } : null"
            @click="toggleSort(c)"
          >
            {{ c.title }}
            <TipIcon v-if="c.tip" :text="c.tip" @click.stop />
            <span v-if="curSort && curSort.key === sortKeyOf(c) && c.sortable !== false" class="ar">{{
              curSort.order === 'asc' ? '▲' : '▼'
            }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!view.length">
          <td :colspan="columns.length">
            <div class="empty">{{ emptyText }}</div>
          </td>
        </tr>
        <tr
          v-for="(row, i) in view"
          :key="row[rowKey] != null ? row[rowKey] : i"
          :class="{ click: clickable }"
          @click="onRow(row, $event)"
        >
          <td v-for="c in columns" :key="c.key" :class="cls(c)">
            <slot :name="'cell-' + c.key" :row="row" :value="row[c.key]" :index="i">
              {{ c.format ? c.format(row[c.key], row) : row[c.key] }}
            </slot>
          </td>
        </tr>
        <tr v-if="(summary || $slots.summary) && view.length" class="sum">
          <slot name="summary">
            <td v-for="c in columns" :key="c.key" :class="cls(c)">
              <slot :name="'sum-' + c.key">{{ summary[c.key] == null ? '' : summary[c.key] }}</slot>
            </td>
          </slot>
        </tr>
      </tbody>
    </table>
  </div>
  <div v-if="pageSize && count > pageSize" class="pager">
    <span>共 {{ count }} 条</span>
    <span class="sp" />
    <button class="btn sm" :disabled="curPage <= 1" @click="go(-1)">上一页</button>
    <span class="num">{{ Math.min(curPage, pages) }} / {{ pages }}</span>
    <button class="btn sm" :disabled="curPage >= pages" @click="go(1)">下一页</button>
  </div>
  <div v-else-if="pageSize" class="pager">
    <span>共 {{ count }} 条</span>
  </div>
</template>
