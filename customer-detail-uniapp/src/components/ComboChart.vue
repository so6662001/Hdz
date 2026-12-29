<template>
  <view class="chart" :style="{ height: height + 'px' }" @touchstart="onTouch" @touchmove="onTouch" @tap="onTouch">
    <block v-if="c">
      <image class="chart-img" :src="c.src" :style="{ width: c.width + 'px', height: c.height + 'px' }" />
      <view v-if="cur >= 0" class="chart-hl" :style="hlStyle" />
      <text v-for="(t, i) in c.yTicks" :key="'l' + i" class="tk tk-l" :style="{ top: t.y - 7 + 'px' }">{{
        t.left
      }}</text>
      <text v-for="(t, i) in c.yTicks" :key="'r' + i" class="tk tk-r" :style="{ top: t.y - 7 + 'px' }">{{
        t.right
      }}</text>
      <text v-for="(t, i) in c.xTicks" :key="'x' + i" class="tk tk-x" :style="{ left: t.x - 30 + 'px' }">{{
        t.text
      }}</text>
      <view v-if="cur >= 0" class="ctip" :style="tipStyle">
        <text class="ctip-t">{{ tips[cur] || labels[cur] }}</text>
        <view v-for="(r, i) in rows(cur)" :key="i" class="ctip-r">
          <view class="ctip-sw" :class="r.sw" />
          <text>{{ r.name }}</text>
          <text class="ctip-v">{{ r.value }}</text>
        </view>
      </view>
    </block>
  </view>
</template>

<script setup>
/* 柱 + 线双轴组合图。图形是一张 SVG 图片，刻度文字、选中高亮和提示框是叠在上面的普通节点，
 * 这样小程序、App、H5 用同一套代码，不依赖 canvas 或第三方图表库。
 * 手指按住或滑动时显示那一根柱子的数值，抬手后提示留着。 */
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { comboChart } from '@/utils/chart'

defineOptions({ options: { virtualHost: true } })
const props = defineProps({
  labels: { type: Array, default: () => [] },
  // 提示框的标题，默认用 labels
  tips: { type: Array, default: () => [] },
  bar: { type: Array, default: () => [] },
  line: { type: Array, default: () => [] },
  height: { type: Number, default: 196 },
  // (i) => [{ name, value, sw: 'bar' | 'ln' | '' }]：提示框里的每一行
  rows: { type: Function, required: true },
})

const TIP_W = 150
const { proxy } = getCurrentInstance()
const width = ref(0)
const left = ref(0)
const cur = ref(-1)

const c = computed(() =>
  width.value && props.labels.length
    ? comboChart({ width: width.value, height: props.height, labels: props.labels, bar: props.bar, line: props.line })
    : null,
)
const hlStyle = computed(() => {
  const p = c.value.plot
  return { left: p.left + p.col * cur.value + 'px', top: p.top + 'px', width: p.col + 'px', height: p.height + 'px' }
})
const tipStyle = computed(() => ({
  width: TIP_W + 'px',
  left: Math.max(4, Math.min(width.value - TIP_W - 4, c.value.x(cur.value) - TIP_W / 2)) + 'px',
}))

function measure() {
  uni
    .createSelectorQuery()
    .in(proxy)
    .select('.chart')
    .boundingClientRect((r) => {
      if (!r || !r.width) return
      width.value = r.width
      left.value = r.left
    })
    .exec()
}
function onTouch(e) {
  if (!c.value) return
  const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e.detail || {}
  const x = t.clientX != null ? t.clientX : t.x
  if (x == null) return
  cur.value = c.value.indexAt(x - left.value)
}

watch(
  () => props.labels,
  () => (cur.value = -1),
)
const onResize = () => nextTick(measure)
onMounted(() => {
  nextTick(measure)
  uni.onWindowResize(onResize)
})
onBeforeUnmount(() => uni.offWindowResize(onResize))
</script>

<style>
.chart {
  position: relative;
  margin: 0 -6px;
}
.chart-img {
  display: block;
}
.chart-hl {
  position: absolute;
  border-radius: 6px;
  background: rgba(33, 88, 232, 0.06);
}
.tk {
  position: absolute;
  font-family: var(--num);
  font-weight: 500;
  font-size: 10.5px;
  line-height: 14px;
  color: var(--tx3);
  white-space: nowrap;
}
.tk-l {
  left: 0;
  width: 28px;
  text-align: right;
}
.tk-r {
  right: 0;
  width: 28px;
  text-align: left;
}
.tk-x {
  bottom: 1px;
  width: 60px;
  text-align: center;
}
.ctip {
  position: absolute;
  top: 4px;
  background: rgba(27, 30, 37, 0.94);
  color: #fff;
  border-radius: 10px;
  padding: 8px 10px;
  font-size: 11.5px;
  box-shadow: 0 6px 16px rgba(20, 28, 50, 0.18);
  z-index: 2;
}
.ctip-t {
  display: block;
  font-size: 12px;
  margin-bottom: 3px;
  font-weight: 500;
}
.ctip-r {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.72);
}
.ctip-v {
  margin-left: auto;
  padding-left: 12px;
  font-family: var(--num);
  font-weight: 500;
  font-size: 12px;
  color: #fff;
}
.ctip-sw {
  width: 7px;
  height: 7px;
  border-radius: 2px;
  background: #7f8aa0;
  flex: none;
}
.ctip-sw.bar {
  background: #9db8f5;
}
.ctip-sw.ln {
  background: #fff;
  height: 2px;
  width: 10px;
}
</style>
