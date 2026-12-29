<template>
  <text :class="cls"
    ><text v-for="(p, i) in parts" :key="i" :class="p.b ? 'mk-b ' + strong : ''">{{ p.t }}</text></text
  >
</template>

<script setup>
/* 接口返回的文案里用 **文字** 表示强调，这里拆成几段文本渲染，不用 v-html */
import { computed } from 'vue'

defineOptions({ options: { virtualHost: true } })
const props = defineProps({
  text: { type: String, default: '' },
  cls: { type: String, default: '' },
  // 强调部分额外加的 class，例如 num
  strong: { type: String, default: '' },
})
const parts = computed(() =>
  props.text
    .split('**')
    .map((t, i) => ({ t, b: i % 2 === 1 }))
    .filter((p) => p.t),
)
</script>

<style>
.mk-b {
  font-weight: 600;
  color: var(--tx);
}
</style>
