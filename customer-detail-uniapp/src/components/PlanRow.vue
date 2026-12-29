<template>
  <view class="plan" :class="{ sep: !first, flush, last }">
    <view class="plan-d" :class="{ now: plan.ago >= 0 }">
      <text class="plan-dd">{{ fmt.dd(plan.day) }}</text>
      <text class="plan-mm">{{ fmt.mm(plan.day) }} 月</text>
    </view>
    <view class="plan-c">
      <view class="plan-t">{{ plan.text }}</view>
      <text class="m"
        >{{ fmt.rel(plan.ago) }} · {{ fmt.week(plan.day) }} · 来自 {{ fmt.md(plan.fromDay) }}
        {{ plan.fromWay }}记录</text
      >
    </view>
    <view class="btn sm" hover-class="hv-dim" @tap="openFollow({ plan: plan.fromId })">去跟进</view>
  </view>
</template>

<script setup>
/* 约定的下一步：来自某条跟进记录里写的下次动作 */
import { fmt } from '@/utils/format'
import { openFollow } from '@/utils/nav'

defineOptions({ options: { virtualHost: true } })
defineProps({ plan: { type: Object, required: true }, first: Boolean, flush: Boolean, last: Boolean })
</script>

<style>
.plan {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px 0;
}
.plan.sep {
  border-top: 1px solid var(--line);
}
.plan.flush {
  padding-top: 0;
}
.plan.last {
  padding-bottom: 0;
}
.plan-d {
  width: 40px;
  height: 44px;
  border-radius: 10px;
  background: var(--fill);
  text-align: center;
  flex: none;
  display: flex;
  flex-direction: column;
  justify-content: center;
  line-height: 1.15;
}
.plan-dd {
  font-family: var(--num);
  font-weight: 600;
  font-size: 17px;
}
.plan-mm {
  font-size: 10px;
  color: var(--tx3);
}
.plan-d.now {
  background: var(--brand-l);
  color: var(--brand);
}
.plan-d.now .plan-mm {
  color: var(--brand);
  opacity: 0.75;
}
.plan-c {
  flex: 1;
  min-width: 0;
}
.plan-t {
  font-size: 14px;
  line-height: 1.5;
}
</style>
