<template>
  <view class="px">
    <view v-for="(c, i) in cells" :key="i" class="px-c" :class="[c.tone || '', i ? 'sep' : '']">
      <text class="lv-k">{{ c.k }}</text>
      <text class="px-v" :class="c.tone === 'mute' ? '' : 'num'">{{ c.v }}</text>
      <text v-if="c.sub" class="px-s">{{ c.sub }}</text>
    </view>
  </view>
</template>

<script setup>
/* 价格条：成交价 / 挂牌价 / 价差，三格一行。
 * cells: [{ k 标签, v 数值, sub 说明, tone: low 低于挂牌 / high 高于挂牌 / flat 持平 / mute 没有数 }] */
defineOptions({ options: { virtualHost: true } })
defineProps({ cells: { type: Array, default: () => [] } })
</script>

<style>
.px {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  margin-top: 10px;
  background: var(--fill);
  border-radius: var(--r2);
  overflow: hidden;
}
.px-c {
  padding: 9px 12px 8px;
  min-width: 0;
}
.px-c.sep {
  box-shadow: inset 1px 0 0 var(--line);
}
.px-v {
  display: block;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
}
.px-s {
  display: block;
  font-size: 11.5px;
  color: var(--tx3);
  white-space: nowrap;
}
.px-c.low {
  background: var(--warn-l);
}
.px-c.low .px-v,
.px-c.low .px-s {
  color: var(--warn);
}
.px-c.high {
  background: var(--ok-l);
}
.px-c.high .px-v,
.px-c.high .px-s {
  color: var(--ok);
}
.px-c.mute .px-v {
  font-size: 14px;
  font-weight: 400;
  line-height: 23px;
  color: var(--tx3);
}
@media (max-width: 374px) {
  .px-c {
    padding-left: 10px;
    padding-right: 8px;
  }
}
</style>
