<script setup>
/* 风险等级：3 高风险 / 2 需关注 / 1 正常 */
defineProps({ level: { type: Number, default: 1 } })
</script>

<template>
  <span v-if="level >= 3" class="tag bad">高风险</span>
  <span v-else-if="level === 2" class="tag warn">需关注</span>
  <span v-else class="tag ok">正常</span>
</template>
