<script setup>
/* 线索转化漏斗。steps：[{ name, value, rate: 相对上一步的转化率, rateName, ext: 条内补充文字 }]
 * 与基础组件 FunnelBars 的区别：转化率取接口返回的值，不在前端计算；数值与补充文字之间不留空白（和原型一致） */
import { computed } from 'vue'
import { fmt } from '@/utils/format'

const props = defineProps({
  steps: { type: Array, required: true },
  color: { type: String, default: '#1b4f8a' },
})

/* 条宽按第一步的数量等比缩放；太窄时把数值放到条的右侧 */
const rows = computed(() => {
  const max = (props.steps[0] && props.steps[0].value) || 1
  return props.steps.map((s) => {
    const width = Math.max(0.5, (s.value / max) * 100)
    return { ...s, width, out: width < 14 }
  })
})
</script>

<template>
  <div class="fn">
    <div v-for="(s, i) in rows" :key="i" class="row">
      <div class="nm">{{ s.name }}</div>
      <div class="barw">
        <i :style="{ width: s.width + '%', background: color, opacity: 1 - i * 0.12 }" />
        <b :class="{ out: s.out }" :style="s.out ? { left: `calc(${s.width}% + 8px)` } : null"
          >{{ fmt.n(s.value) }}<span v-if="s.ext" class="ext">{{ s.ext }}</span></b
        >
      </div>
      <div class="rt">
        <template v-if="i"
          >{{ s.rateName }} <b>{{ fmt.pct(s.rate) }}</b></template
        >
      </div>
    </div>
  </div>
</template>

<style scoped>
.ext {
  font: 400 12px sans-serif;
  margin-left: 6px;
  opacity: 0.85;
}
</style>
