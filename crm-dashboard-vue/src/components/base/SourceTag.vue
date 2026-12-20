<script setup>
/* 来源标签。source：SELF 销售自开发 / MKT 线上营销 / CS 客服转介绍 */
import { computed } from 'vue'
import { useMetaStore } from '@/stores/meta'

const props = defineProps({ source: { type: String, required: true } })
const meta = useMetaStore()
const name = computed(() => (meta.source(props.source) || {}).name || props.source)
const TONE = { SELF: 'pri', MKT: 'teal', CS: 'acc' }
</script>

<template>
  <span class="tag" :class="TONE[source]">{{ name }}</span>
</template>
