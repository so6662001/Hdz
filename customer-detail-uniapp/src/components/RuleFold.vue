<template>
  <view class="rule">
    <view class="rule-h" @tap="open = !open">
      <AppIcon name="info" :size="13" color="tx3" />
      <text>{{ title }}</text>
    </view>
    <view v-if="open" class="rule-p"><slot /></view>
  </view>
</template>

<script setup>
/* 「这是怎么算的」：点一下展开口径说明 */
import { ref } from 'vue'
import AppIcon from './AppIcon.vue'

defineOptions({ options: { virtualHost: true } })
defineProps({ title: { type: String, default: '' } })
const open = ref(false)
</script>

<style>
.rule {
  margin-top: 14px;
  font-size: 12px;
  color: var(--tx3);
}
.rule-h {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.rule-p {
  margin-top: 8px;
  line-height: 1.75;
  background: var(--fill);
  border-radius: var(--r2);
  padding: 10px 12px;
  color: var(--tx2);
}
</style>
