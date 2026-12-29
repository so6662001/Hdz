<template>
  <view v-if="fit" class="chips fit">
    <view v-for="x in items" :key="x.id" class="chip" :class="{ on: x.id === value }" @tap="$emit('change', x.id)">
      <text>{{ x.name }}</text>
      <text v-if="x.n != null" class="chip-n">{{ x.n }}</text>
    </view>
  </view>
  <scroll-view v-else class="chips-sv" scroll-x :show-scrollbar="false">
    <view class="chips">
      <view v-for="x in items" :key="x.id" class="chip" :class="{ on: x.id === value }" @tap="$emit('change', x.id)">
        <text>{{ x.name }}</text>
        <text v-if="x.n != null" class="chip-n">{{ x.n }}</text>
      </view>
      <view class="chips-end" />
    </view>
  </scroll-view>
</template>

<script setup>
/* 胶囊筛选。默认可以横向滑动；fit = 几个选项平分一行 */
defineOptions({ options: { virtualHost: true } })
defineProps({ items: { type: Array, default: () => [] }, value: { type: String, default: '' }, fit: Boolean })
defineEmits(['change'])
</script>

<style>
.chips-sv {
  width: 100%;
  white-space: nowrap;
}
.chips {
  display: flex;
  gap: 8px;
}
.chip {
  flex: none;
  height: 30px;
  padding: 0 12px;
  border-radius: 15px;
  background: #fff;
  font-size: 13px;
  color: var(--tx2);
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.chips.fit .chip {
  flex: 1;
  padding: 0 4px;
}
.chip.on {
  background: var(--tx);
  color: #fff;
  font-weight: 500;
}
.chip-n {
  font-family: var(--num);
  font-weight: 500;
  font-size: 11px;
  margin-left: 3px;
  color: var(--tx3);
}
.chip.on .chip-n {
  color: rgba(255, 255, 255, 0.7);
}
.chips-end {
  flex: none;
  width: 4px;
  height: 1px;
}
</style>
