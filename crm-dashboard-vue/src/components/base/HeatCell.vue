<script setup>
/* 带底色的数值单元格：value / max 越大底色越深。inv：红色（越高越差）；acc：橙色 */
import { computed } from 'vue'

const props = defineProps({
  value: { type: Number, default: null },
  max: { type: Number, default: 1 },
  text: { type: [String, Number], default: '' },
  inv: { type: Boolean, default: false },
  acc: { type: Boolean, default: false },
})
const empty = computed(() => props.value == null || isNaN(props.value))
const style = computed(() => {
  if (empty.value) return { color: '#8a94a2' }
  const a = Math.max(0, Math.min(1, props.value / (props.max || 1)))
  const rgb = props.inv ? '201,42,42' : props.acc ? '232,89,12' : '27,79,138'
  return { background: `rgba(${rgb},${(0.06 + a * 0.5).toFixed(2)})`, color: a > 0.7 ? '#fff' : '#1c2430' }
})
</script>

<template>
  <span class="heat" :style="style">{{ empty ? '—' : text }}</span>
</template>
