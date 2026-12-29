<template>
  <BottomSheet :open="open" :title="h ? h.name : p.name || '规格'" :sub="sub" tall has-foot>
    <LoadState v-if="!h" :error="error" @retry="load" />
    <block v-else>
      <view class="od-sum four">
        <view>
          <text class="lv-k">买过</text>
          <text class="od-sum-v num">{{ h.buys }}<text class="unit">回</text></text>
        </view>
        <view>
          <text class="lv-k">采购周期</text>
          <text class="od-sum-v num"
            >{{ h.cycle == null ? '—' : h.cycle }}<text v-if="h.cycle != null" class="unit">天</text></text
          >
        </view>
        <view>
          <text class="lv-k">累计</text>
          <text class="od-sum-v num">{{ fmt.tons(h.tons, 1) }}<text class="unit">吨</text></text>
        </view>
        <view>
          <text class="lv-k">单吨净利</text>
          <text class="od-sum-v num" :class="{ 'c-bad': h.ppt < 0 }">{{ fmt.ppt(h.ppt) }}</text>
        </view>
      </view>
      <view class="spec-next">
        <text
          >上次采购 <text class="spec-next-b num">{{ h.last }}</text></text
        >
        <text
          >下次预计 <text class="spec-next-b num">{{ h.next || '—' }}</text></text
        >
        <text v-if="h.over == null" class="m">—</text>
        <text v-else-if="h.over > 0" class="tag bad">已超期 {{ h.over }} 天</text>
        <text v-else class="tag ok">约 {{ -h.over }} 天后</text>
      </view>
      <NoteBox v-if="h.silentNote" tone="info">{{ h.silentNote }}</NoteBox>
      <view class="sub-h"
        >成交单据<text class="sub-n">{{ h.deals.length }}</text></view
      >
      <DealList :deals="h.deals" @open="(id) => sheets.open('order', { id })" />
    </block>
    <template #foot>
      <view class="btn lg pri" :class="{ off: !h }" hover-class="hv-dim" @tap="follow">
        <AppIcon name="plus" :size="15" color="white" /><text>带这个货去谈，记一笔跟进</text>
      </view>
    </template>
  </BottomSheet>
</template>

<script setup>
/* 规格下钻：这个规格买过几回、周期多长、下次预计什么时候，以及构成它的成交单据。p: { key, name } */
import { computed } from 'vue'
import BottomSheet from '../BottomSheet.vue'
import LoadState from '../LoadState.vue'
import AppIcon from '../AppIcon.vue'
import NoteBox from '../NoteBox.vue'
import DealList from '../DealList.vue'
import { getSpecDetail } from '@/api/customer'
import { useLoad } from '@/composables/useLoad'
import { useSheets } from '@/composables/useSheets'
import { store } from '@/store/detail'
import { fmt } from '@/utils/format'
import { openFollow } from '@/utils/nav'

const props = defineProps({ open: Boolean, p: { type: Object, required: true } })
const sheets = useSheets()
const { data: h, error, load } = useLoad(() => getSpecDetail(store.id, props.p.key))
const sub = computed(() => (h.value ? h.value.sub + ' · ' : '') + '构成它的成交单据')
function follow() {
  if (!h.value) return
  sheets.closeAll()
  openFollow({ cat: h.value.cat })
}
</script>

<style>
.spec-next {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: var(--tx3);
  padding: 8px 2px 10px;
}
.spec-next-b {
  color: var(--tx);
  font-size: 13.5px;
  font-weight: 600;
}
</style>
