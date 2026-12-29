<template>
  <view class="ord" :class="{ sep: !first, flush, last }" hover-class="hv-dim" @tap="$emit('open', order.id)">
    <view class="ord-c">
      <view class="ord-h">
        <text class="ord-id num">{{ order.id }}</text>
        <text class="tag" :class="ORDER_TONE[order.status]">{{ order.status }}</text>
      </view>
      <view class="ord-m m ell">
        <text class="num">{{ compact ? fmt.md(order.date) : order.date.slice(2) }}</text>
        {{ ' ' + fmt.week(order.date) }} · {{ order.type.replace('订单', '') }} · {{ order.settle }} ·
        {{ order.audit }} ·
        {{ order.stock }}
      </view>
      <view v-if="order.lateDays || order.overdue || order.partPaid" class="ord-fl">
        <text v-if="order.lateDays" class="tag bad">超预交期 {{ order.lateDays }} 天</text>
        <text v-if="order.overdue" class="tag bad">欠款逾期 {{ order.overdue }} 天</text>
        <text v-if="order.partPaid" class="tag warn">部分结算</text>
      </view>
    </view>
    <view class="ord-v">
      <text class="ord-amt num">{{ fmt.wan(order.amount) }}</text>
      <text class="ord-tons num">{{ fmt.tons(order.tons) }} 吨</text>
    </view>
    <view class="ord-go"><AppIcon name="right" :size="13" color="tx4" /></view>
  </view>
</template>

<script setup>
/* 订单行：两行一单，左边单号、状态和单据属性，右边金额和吨数；整件、数量进订单详情看。
 * first = 这一组的第一行（不画上边线） */
import AppIcon from './AppIcon.vue'
import { fmt, ORDER_TONE } from '@/utils/format'

defineOptions({ options: { virtualHost: true } })
defineProps({
  order: { type: Object, required: true },
  // 日期只显示月-日
  compact: Boolean,
  first: Boolean,
  // 紧跟在卡片标题后面：去掉上内边距
  flush: Boolean,
  // 卡片里的最后一行：去掉下内边距
  last: Boolean,
})
defineEmits(['open'])
</script>

<style>
.ord {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
}
.ord.sep {
  border-top: 1px solid var(--line);
}
.ord.flush {
  padding-top: 0;
}
.ord.last {
  padding-bottom: 0;
}
.ord-c {
  flex: 1;
  min-width: 0;
}
.ord-h {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ord-id {
  font-size: 15px;
  font-weight: 500;
}
.ord-m {
  margin-top: 3px;
}
.ord-fl {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 6px;
}
.ord-v {
  text-align: right;
  flex: none;
}
.ord-amt {
  display: block;
  font-size: 15px;
  font-weight: 600;
}
.ord-tons {
  font-size: 12px;
  color: var(--tx3);
}
.ord-go {
  flex: none;
  margin: 0 -4px;
}
</style>
