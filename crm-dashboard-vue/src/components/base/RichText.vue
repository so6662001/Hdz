<script setup>
/* 接口返回的文案里用 **文字** 表示加粗，这里安全地渲染成 <b>，不使用 v-html */
import { computed } from 'vue'

const props = defineProps({ text: { type: String, default: '' } })
const parts = computed(() =>
  String(props.text || '')
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((s) => (s.startsWith('**') && s.endsWith('**') ? { b: true, t: s.slice(2, -2) } : { b: false, t: s })),
)
</script>

<template>
  <template v-for="(p, i) in parts" :key="i"
    ><b v-if="p.b">{{ p.t }}</b
    ><template v-else>{{ p.t }}</template></template
  >
</template>
