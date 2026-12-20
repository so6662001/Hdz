<script setup>
defineProps({ text: { type: String, default: '' } })
</script>

<template>
  <i v-if="text" class="tip" :data-tip="text">?</i>
</template>
