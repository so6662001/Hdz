<script setup>
/* ECharts 容器：传入 option 即渲染，option 变化时整体更新，容器尺寸变化时自适应。
 * option 建议用 src/charts/options.js 里的 barOption / pieOption 等生成。
 * @chart-click：点击图形元素，参数为 ECharts 的事件对象 */
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { echarts, BASE_OPTION } from '@/charts/echarts'

const props = defineProps({
  option: { type: Object, default: null },
  height: { type: Number, default: 280 },
})
const emit = defineEmits(['chart-click'])

const el = ref(null)
const chart = shallowRef(null)
let ro = null

function render() {
  if (!chart.value || !props.option) return
  // 先清空再画：原地更新会保留旧图形的绘制顺序，重叠的图形（如雷达图的多个面）谁压着谁会和首次渲染不一样
  chart.value.clear()
  chart.value.setOption({ ...BASE_OPTION, ...props.option }, true)
}

onMounted(() => {
  chart.value = echarts.init(el.value, null, { renderer: 'svg' })
  chart.value.on('click', (e) => emit('chart-click', e))
  render()
  ro = new ResizeObserver(() => chart.value && chart.value.resize())
  ro.observe(el.value)
})

watch(() => props.option, render)

onBeforeUnmount(() => {
  if (ro) ro.disconnect()
  if (chart.value) chart.value.dispose()
})
</script>

<template>
  <div ref="el" class="chart" :style="{ height: height + 'px' }" />
</template>
