<script setup>
/* 商机状态标签。status：OPEN 在手（显示阶段名）/ WON 已赢单 / LOST 已输单 */
defineProps({
  status: { type: String, default: 'OPEN' },
  stageName: { type: String, default: '' },
})
</script>

<template>
  <span v-if="status === 'WON'" class="tag ok">已赢单</span>
  <span v-else-if="status === 'LOST'" class="tag">已输单</span>
  <span v-else class="tag pri">{{ stageName }}</span>
</template>
