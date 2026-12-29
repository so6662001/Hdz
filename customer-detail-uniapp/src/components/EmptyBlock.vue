<template>
  <view class="empty">
    <AppIcon :name="icon" :size="30" color="tx4" />
    <text class="empty-t">{{ text }}</text>
  </view>
</template>

<script setup>
import AppIcon from './AppIcon.vue'

defineOptions({ options: { virtualHost: true } })
defineProps({ text: { type: String, default: '' }, icon: { type: String, default: 'doc' } })
</script>

<style>
.empty {
  padding: 28px 0 22px;
  display: flex;
  flex-direction: column;
  align-items: center;
  color: var(--tx3);
}
.empty-t {
  font-size: 13px;
  margin-top: 8px;
  text-align: center;
}
</style>
