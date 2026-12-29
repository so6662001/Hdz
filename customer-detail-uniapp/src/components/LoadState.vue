<template>
  <view v-if="error" class="ls">
    <AppIcon name="alert" :size="28" color="tx4" />
    <text class="ls-t">{{ error }}</text>
    <view class="btn sm" hover-class="hv-dim" @tap="$emit('retry')">重新加载</view>
  </view>
  <view v-else class="ls">
    <view class="spin gray" />
    <text class="ls-t">加载中…</text>
  </view>
</template>

<script setup>
/* 首次加载和加载失败时的占位。已有数据时页面直接显示旧数据，不出现这个占位 */
import AppIcon from './AppIcon.vue'

defineOptions({ options: { virtualHost: true } })
defineProps({ error: { type: String, default: '' } })
defineEmits(['retry'])
</script>

<style>
.ls {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 56px 24px;
  color: var(--tx3);
}
.ls-t {
  font-size: 13px;
  text-align: center;
}
</style>
