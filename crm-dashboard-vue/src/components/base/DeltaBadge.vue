<script setup>
/* 环比标记。value 由 utils/format.js 的 delta() 生成：{ text, tone } */
defineProps({ value: { type: Object, default: null } })
</script>

<template>
  <span v-if="value" class="dl" :class="value.tone">{{ value.text }}</span>
</template>
