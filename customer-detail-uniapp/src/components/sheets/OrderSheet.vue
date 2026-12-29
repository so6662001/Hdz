<template>
  <BottomSheet :open="open" title="订单详情" :sub="p.id" sub-num tall has-foot>
    <LoadState v-if="!o" :error="error" @retry="load" />
    <block v-else>
      <view class="od-top">
        <text class="tag lg" :class="ORDER_TONE[o.status]">{{ o.status }}</text>
        <text v-if="o.lateDays" class="tag lg bad">超预交期 {{ o.lateDays }} 天未完成</text>
        <text v-if="o.overdue" class="tag lg bad">欠款逾期 {{ o.overdue }} 天</text>
        <text v-if="o.partPaid" class="tag lg warn">部分结算</text>
      </view>
      <view class="od-sum">
        <view
          ><text class="lv-k">重量(吨)</text><text class="od-sum-v num">{{ fmt.tons(o.tons) }}</text></view
        >
        <view
          ><text class="lv-k">金额(元)</text><text class="od-sum-v num">{{ fmt.yuan(o.amount) }}</text></view
        >
        <view>
          <text class="lv-k">未收(元)</text>
          <text class="od-sum-v num" :class="{ 'c-bad': o.rest > 0 }">{{ fmt.yuan(o.rest) }}</text>
        </view>
      </view>
      <view class="kvs two">
        <view v-for="x in pairs" :key="x[0]" class="kv">
          <text class="kv-k">{{ x[0] }}</text><text class="kv-v">{{ x[1] }}</text>
        </view>
      </view>
      <view class="kv last"
        ><text class="kv-k">客户</text><text class="kv-v">{{ o.customer }}</text></view
      >
      <view class="sub-h"
        >货品明细<text class="sub-n">{{ o.lines.length }}</text></view
      >
      <view v-for="(l, i) in o.lines" :key="i" class="odl" :class="{ sep: i }">
        <view>
          <text class="odl-t">{{ l.cat }} {{ l.spec }}</text
          ><text class="sm-sub">{{ l.mat }} · {{ l.origin }}</text>
        </view>
        <view class="odl-p">
          <text class="odl-n num">{{ fmt.tons(l.tons) }}</text><text>吨 ×</text>
          <text class="odl-n num">{{ fmt.num(l.price, 0) }}</text><text>元/吨 =</text>
          <text class="odl-n num">{{ fmt.yuan(l.amount) }}</text>
          <text class="odl-ppt" :class="{ 'c-bad': l.ppt < 0 }">单吨净利 {{ fmt.ppt(l.ppt) }}</text>
        </view>
        <view class="odl-px">
          当日挂牌 <text class="odl-px-n num">{{ fmt.num(l.list, 0) }}</text> 元/吨 · 价差
          <text class="odl-px-n num" :class="'pd-' + diffTone(l.diff)">{{ diffNum(l.diff) }}</text>
        </view>
      </view>
    </block>
    <template #foot>
      <view class="btn lg" hover-class="hv-dim" @tap="copy(p.id, '单号')">
        <AppIcon name="copy" :size="15" color="tx" /><text>复制单号</text>
      </view>
      <view class="btn lg pri" hover-class="hv-dim" @tap="follow">
        <AppIcon name="plus" :size="15" color="white" /><text>就这张单记跟进</text>
      </view>
    </template>
  </BottomSheet>
</template>

<script setup>
/* 订单详情：PC 销售订单列表的全部字段 + 货品明细。p: { id 订单号 } */
import { computed } from 'vue'
import BottomSheet from '../BottomSheet.vue'
import LoadState from '../LoadState.vue'
import AppIcon from '../AppIcon.vue'
import { getOrder } from '@/api/customer'
import { useLoad } from '@/composables/useLoad'
import { useSheets } from '@/composables/useSheets'
import { fmt, ORDER_TONE, diffNum, diffTone } from '@/utils/format'
import { copy, openFollow } from '@/utils/nav'

const props = defineProps({ open: Boolean, p: { type: Object, required: true } })
const sheets = useSheets()
const { data: o, error, load } = useLoad(() => getOrder(props.p.id))
const dash = '—'
const pairs = computed(() => {
  const x = o.value
  return [
    ['开单日期', x.date],
    ['类型', x.type],
    ['意向单号', x.intent],
    ['审核', x.audit],
    ['直发/临调/入库状态', x.stock],
    ['打印次数', x.prints || dash],
    ['发票类型', x.invoice],
    ['结算方式', x.settle],
    ['预交日期', x.due],
    ['预收款日', x.payDue || dash],
    ['整件', x.pkgs],
    ['数量', x.qty],
    ['计价数量', fmt.tons(x.tons)],
    ['业务员', x.rep],
    ['车牌/船号', x.plate],
    ['已收金额', fmt.yuan(x.paid)],
  ]
})
function follow() {
  sheets.closeAll()
  openFollow({ order: props.p.id })
}
</script>

<style>
.odl {
  padding: 12px 0;
}
.odl.sep {
  border-top: 1px solid var(--line);
}
.odl-t {
  font-size: 14.5px;
  font-weight: 600;
}
.odl-p {
  font-size: 12.5px;
  color: var(--tx2);
  margin-top: 4px;
  display: flex;
  flex-wrap: wrap;
  gap: 0 4px;
  align-items: baseline;
}
.odl-n {
  color: var(--tx);
  font-weight: 600;
  font-size: 13.5px;
}
.odl-ppt {
  margin-left: auto;
  font-size: 12px;
  color: var(--tx3);
}
.odl-px {
  font-size: 12px;
  color: var(--tx3);
  margin-top: 4px;
}
.odl-px-n {
  font-size: 12.5px;
  font-weight: 500;
}
</style>
