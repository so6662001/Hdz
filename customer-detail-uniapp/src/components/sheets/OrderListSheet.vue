<template>
  <BottomSheet :open="open" :title="p.title" :sub="sub" tall>
    <LoadState v-if="!d" :error="error" @retry="load" />
    <view v-else class="ols">
      <OrderRow
        v-for="(o, i) in rows"
        :key="o.id"
        :order="o"
        :first="!i"
        :compact="p.from !== p.to"
        @open="(id) => sheets.open('order', { id })"
      />
    </view>
  </BottomSheet>
</template>

<script setup>
/* 某一天或某一周的全部订单。p: { title, from, to }，from = to 时是单日 */
import { computed } from 'vue'
import BottomSheet from '../BottomSheet.vue'
import LoadState from '../LoadState.vue'
import OrderRow from '../OrderRow.vue'
import { getOrders } from '@/api/customer'
import { useLoad } from '@/composables/useLoad'
import { useSheets } from '@/composables/useSheets'
import { store } from '@/store/detail'
import { fmt } from '@/utils/format'

const props = defineProps({ open: Boolean, p: { type: Object, required: true } })
const sheets = useSheets()
const {
  data: d,
  error,
  load,
} = useLoad(() => getOrders(store.id, { range: 'c', from: props.p.from, to: props.p.to, limit: 200 }))
const rows = computed(() => d.value.groups.reduce((all, g) => all.concat(g.rows), []))
const sub = computed(() => {
  const { from, to } = props.p
  if (!d.value) return from === to ? from : fmt.md(from) + ' ~ ' + fmt.md(to)
  return from === to
    ? `${from} · ${d.value.total} 单`
    : `${fmt.md(from)} ~ ${fmt.md(to)} · ${d.value.total} 单 · ${fmt.tons(d.value.tons, 1)} 吨`
})
</script>

<style>
.ols {
  margin-top: -8px;
}
</style>
