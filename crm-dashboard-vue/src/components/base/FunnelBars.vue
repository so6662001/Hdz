<script setup>
/* 横向漏斗。steps：[{ name, value, color, ext: 条内补充文字, rateName: 转化率名称, delta: 环比 }]
 * 右侧默认显示相对上一步的转化率；可用 #right="{ step, index, rate }" 插槽自定义 */
import { computed } from 'vue'
import { fmt } from '@/utils/format'

const props = defineProps({
  steps: { type: Array, required: true },
  color: { type: String, default: '#1b4f8a' },
})
const rows = computed(() => {
  const max = (props.steps[0] && props.steps[0].value) || 1
  return props.steps.map((s, i) => {
    const width = Math.max(0.5, (s.value / max) * 100)
    const prev = i ? props.steps[i - 1].value : null
    return { ...s, width, out: width < 14, rate: i && prev ? s.value / prev : null }
  })
})
</script>

<template>
  <div class="fn">
    <div v-for="(s, i) in rows" :key="i" class="row">
      <div class="nm">{{ s.name }}</div>
      <div class="barw">
        <i :style="{ width: s.width + '%', background: s.color || color, opacity: 1 - i * 0.12 }" />
        <b :class="{ out: s.out }" :style="s.out ? { left: `calc(${s.width}% + 8px)` } : null">
          {{ fmt.n(s.value) }}
          <span v-if="s.ext" style="font: 400 12px sans-serif; margin-left: 6px; opacity: 0.85">{{ s.ext }}</span>
        </b>
      </div>
      <div class="rt">
        <slot name="right" :step="s" :index="i" :rate="s.rate">
          <template v-if="i"
            >{{ s.rateName || '转化' }} <b>{{ fmt.pct(s.rate) }}</b></template
          >
          <DeltaBadge v-if="s.delta" :value="s.delta" style="margin-left: 4px" />
        </slot>
      </div>
    </div>
  </div>
</template>
