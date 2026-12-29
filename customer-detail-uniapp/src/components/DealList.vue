<template>
  <view>
    <view class="deal head">
      <text>日期 / 单号</text>
      <text class="deal-r">销量 / 单价</text>
      <text class="deal-r">金额 / 单吨净利</text>
    </view>
    <view v-for="(l, i) in deals" :key="i" class="deal" hover-class="hv-dim" @tap="$emit('open', l.orderId)">
      <view>
        <text class="deal-b num">{{ l.day }}</text>
        <text class="deal-m ell" :class="{ num: l.label === l.orderId }">{{ l.label }}</text>
      </view>
      <view class="deal-r">
        <text class="deal-b num">{{ fmt.tons(l.tons) }} 吨</text>
        <text class="deal-m">{{ fmt.num(l.price, 0) }} 元/吨</text>
      </view>
      <view class="deal-r">
        <text class="deal-b num">{{ fmt.wan(l.amount) }}</text>
        <text class="deal-m" :class="{ 'c-bad': l.ppt < 0 }">净利 {{ fmt.ppt(l.ppt) }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
/* 成交明细表：日期 / 单号、销量 / 单价、金额 / 单吨净利。点一行看订单详情 */
import { fmt } from '@/utils/format'

defineOptions({ options: { virtualHost: true } })
defineProps({ deals: { type: Array, default: () => [] } })
defineEmits(['open'])
</script>

<style>
.deal {
  display: grid;
  grid-template-columns: 1.25fr 1fr 1fr;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
  gap: 8px;
}
.deal-r {
  text-align: right;
}
.deal-b {
  display: block;
  font-size: 14px;
  font-weight: 600;
}
.deal-m {
  display: block;
  font-size: 11.5px;
  color: var(--tx3);
}
.deal.head {
  font-size: 11.5px;
  color: var(--tx3);
  padding: 6px 0;
}
</style>
