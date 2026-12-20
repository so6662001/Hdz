<script setup>
/* 报表单元格：按列定义的 type / digits 把接口取值格式化成文字。
 * 取值为 null 显示「—」；非文字列里的字符串是后端给出的状态文字（如「未联系」），原样显示。 */
import { computed } from 'vue'
import { fmt } from '@/utils/format'

const props = defineProps({
  column: { type: Object, required: true },
  value: { type: [String, Number, Boolean], default: null },
})

const TIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/
const fixed = (v, d) => String(Math.round(v * 10 ** d) / 10 ** d)

const FORMAT = {
  int: (v) => String(v),
  amount: (v, d) => fixed(v, d == null ? 1 : d),
  rate: (v, d) => fmt.pct(v, d || 0),
  duration: (v) => fmt.dur(v),
  ratio: (v, d) => '1 : ' + v.toFixed(d == null ? 1 : d),
}

const text = computed(() => {
  const { type, digits } = props.column
  const v = props.value
  // 比率、时长算不出来（分母为 0、没有样本）时沿用全站的「—」
  if (v == null) return type === 'rate' || type === 'duration' ? '—' : null
  if (type === 'bool') return v ? '是' : '否'
  if (typeof v === 'string') {
    if (type === 'date' && TIME.test(v)) return fmt.ymd(v)
    if (type === 'datetime' && TIME.test(v)) return fmt.ymd(v) + ' ' + fmt.dt(v).slice(6)
    return v
  }
  return FORMAT[type] ? FORMAT[type](v, digits) : String(v)
})
</script>

<template>
  <span v-if="text == null" class="m">—</span>
  <template v-else>{{ text }}</template>
</template>
