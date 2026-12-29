<template>
  <BottomSheet :open="open" :title="p.name + (p.by === 'spec' ? ' · 规格' : ' · 成交明细')" :sub="sub" tall>
    <LoadState v-if="!d" :error="error" @retry="load" />
    <block v-else-if="p.by === 'spec'">
      <view
        v-for="(g, i) in d.rows"
        :key="g.key"
        class="spec"
        :class="{ last: i === d.rows.length - 1 }"
        hover-class="hv-dim"
        @tap="sheets.open('spec', { key: g.key, name: g.name })"
      >
        <text class="rk" :class="{ top: i < 3 }">{{ i + 1 }}</text>
        <view class="spec-c">
          <view>
            <text class="spec-t">{{ g.name }}</text><text class="sm-sub">{{ g.sub }}</text>
          </view>
          <view class="spec-p">
            <text class="spec-b">{{ fmt.wan(g.amount) }}</text> · {{ fmt.tons(g.tons) }} 吨 · 占额
            {{ fmt.pct(g.wAmount) }} · 单吨净利
            <text :class="{ 'c-bad': g.ppt < 0 }">{{ fmt.ppt(g.ppt) }}</text>
          </view>
          <view class="m">
            {{ g.cycle ? '约 ' + g.cycle + ' 天一回' : '仅一次' }} · 上次 {{ fmt.md(g.last) }}
            <text v-if="g.over > 0" class="c-bad">已超期 {{ g.over }} 天</text>
          </view>
        </view>
        <view class="spec-go"><AppIcon name="right" :size="14" color="tx4" /></view>
      </view>
    </block>
    <block v-else>
      <DealList :deals="d.deals" @open="(id) => sheets.open('order', { id })" />
      <view v-if="d.count > d.deals.length" class="list-end"
        >只显示最近 {{ d.deals.length }} 次，共 {{ d.count }} 次</view
      >
    </block>
  </BottomSheet>
</template>

<script setup>
/* 常买货品下钻。p: { key 货品, name, by: spec 看它下面的规格 / deal 看成交明细 }；时间范围和维度跟着企业价值页签当前的选择 */
import { computed } from 'vue'
import BottomSheet from '../BottomSheet.vue'
import LoadState from '../LoadState.vue'
import AppIcon from '../AppIcon.vue'
import DealList from '../DealList.vue'
import { getDrill } from '@/api/customer'
import { useLoad } from '@/composables/useLoad'
import { useSheets } from '@/composables/useSheets'
import { store, rangeQuery } from '@/store/detail'
import { fmt } from '@/utils/format'

const props = defineProps({ open: Boolean, p: { type: Object, required: true } })
const sheets = useSheets()
const { data: d, error, load } = useLoad(() => getDrill(store.id, rangeQuery(), store.dim, props.p.key, props.p.by))
const sub = computed(() =>
  d.value
    ? `${d.value.rangeName}共 ${d.value.count} ${props.p.by === 'spec' ? '个规格' : '次'} · ${fmt.tons(d.value.tons)} 吨`
    : '',
)
</script>
