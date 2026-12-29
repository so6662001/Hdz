<template>
  <view class="seg" :class="{ line }">
    <view v-for="x in items" :key="x.id" class="seg-i" :class="{ on: x.id === value }" @tap="$emit('change', x.id)">
      <text>{{ x.name }}</text>
      <text v-if="x.n != null" class="seg-n">{{ x.n }}</text>
    </view>
  </view>
</template>

<script setup>
/* 分段选择。line = 下划线样式（卡片内的二级页签） */
defineOptions({ options: { virtualHost: true } })
defineProps({ items: { type: Array, default: () => [] }, value: { type: String, default: '' }, line: Boolean })
defineEmits(['change'])
</script>

<style>
.seg {
  display: flex;
  background: var(--fill2);
  border-radius: 9px;
  padding: 2px;
}
.seg-i {
  flex: 1;
  height: 30px;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: var(--tx2);
  white-space: nowrap;
  position: relative;
}
.seg-i.on {
  background: #fff;
  color: var(--tx);
  font-weight: 600;
  box-shadow:
    0 1px 2px rgba(20, 28, 50, 0.1),
    0 0 0 0.5px rgba(20, 28, 50, 0.04);
}
.seg-n {
  font-family: var(--num);
  font-weight: 500;
  font-size: 11px;
  margin-left: 3px;
  color: var(--tx3);
}
.seg.line {
  background: none;
  padding: 0;
  border-radius: 0;
  box-shadow: inset 0 -1px 0 var(--line);
  margin: -6px 0 0;
}
.seg.line .seg-i {
  height: 40px;
  border-radius: 0;
  font-size: 14px;
}
.seg.line .seg-i.on {
  box-shadow: none;
  background: none;
}
.seg.line .seg-i.on::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 20px;
  height: 2px;
  margin-left: -10px;
  border-radius: 2px 2px 0 0;
  background: var(--tx);
}
</style>
