<script setup>
/* 单个来源的线索漏斗。funnel 即接口返回的 sources[].funnel：
 * 每一步的数量和「相对上一步的转化率」都由后端给出，这里只负责画条形。
 * 没有直接用基础组件 FunnelBars：它在数量和条内补充文字之间多一个空格，和原型不一致。 */
import { computed } from 'vue'
import { fmt } from '@/utils/format'

const props = defineProps({
  funnel: { type: Object, required: true },
  color: { type: String, default: '#1b4f8a' },
})

const RATE_NAME = { contacted: '联系率', valid: '有效率', converted: '转商机', won: '赢单' }

const rows = computed(() => {
  const steps = props.funnel.steps
  const max = (steps[0] && steps[0].count) || 1
  return steps.map((s) => {
    const width = Math.max(0.5, (s.count / max) * 100)
    return {
      ...s,
      width,
      out: width < 14,
      ext: s.key === 'won' && s.count ? fmt.wan(props.funnel.wonAmount) + ' 万' : '',
    }
  })
})
</script>

<template>
  <div class="fn">
    <div v-for="(s, i) in rows" :key="s.key" class="row">
      <div class="nm">{{ s.name }}</div>
      <div class="barw">
        <i :style="{ width: s.width + '%', background: color, opacity: 1 - i * 0.12 }" />
        <b :class="{ out: s.out }" :style="s.out ? { left: `calc(${s.width}% + 8px)` } : null"
          >{{ fmt.n(s.count) }}<span v-if="s.ext" class="ext">{{ s.ext }}</span></b
        >
      </div>
      <div class="rt">
        <template v-if="i"
          >{{ RATE_NAME[s.key] }} <b>{{ fmt.pct(s.stepRate) }}</b></template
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
