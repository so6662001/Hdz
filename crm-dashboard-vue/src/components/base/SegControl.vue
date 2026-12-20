<script setup>
/* 分段开关。options：[[值, 文字], …]；small：紧凑样式 */
defineProps({
  modelValue: { type: [String, Number], default: '' },
  options: { type: Array, required: true },
  small: { type: Boolean, default: false },
})
defineEmits(['update:modelValue'])
</script>

<template>
  <span class="seg" :class="{ sm: small }">
    <button
      v-for="o in options"
      :key="o[0]"
      type="button"
      :class="{ on: String(o[0]) === String(modelValue) }"
      @click="$emit('update:modelValue', o[0])"
    >
      {{ o[1] }}
    </button>
  </span>
</template>
