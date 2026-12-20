<script setup>
import { toastState } from '@/composables/useToast'
</script>

<template>
  <Teleport to="body">
    <div class="toast" :class="{ on: toastState.on }">{{ toastState.text }}</div>
  </Teleport>
</template>
