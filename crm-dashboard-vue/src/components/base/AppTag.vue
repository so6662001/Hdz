<script setup>
/* 标签。tone：pri / acc / teal / ok / warn / bad / line */
defineProps({ tone: { type: String, default: '' } })
</script>

<template>
  <span class="tag" :class="tone"><slot /></span>
</template>
