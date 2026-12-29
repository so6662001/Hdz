<template>
  <BottomSheet :open="open" :title="p.title" :sub="'可选范围：' + p.min + ' ~ ' + p.max" has-foot>
    <view class="fld first">
      <text class="fld-k">开始日期</text>
      <picker mode="date" :value="from" :start="p.min" :end="p.max" @change="(e) => (from = e.detail.value)">
        <view class="inp rg-inp"
          ><text class="num">{{ from }}</text
          ><AppIcon name="cal" :size="15" color="tx3"
        /></view>
      </picker>
    </view>
    <view class="fld">
      <text class="fld-k">结束日期</text>
      <picker mode="date" :value="to" :start="p.min" :end="p.max" @change="(e) => (to = e.detail.value)">
        <view class="inp rg-inp"
          ><text class="num">{{ to }}</text
          ><AppIcon name="cal" :size="15" color="tx3"
        /></view>
      </picker>
    </view>
    <view class="quick">
      <view v-for="q in quick" :key="q.name" class="quick-i" hover-class="hv-dim" @tap="pick(q)">{{ q.name }}</view>
    </view>
    <template #foot>
      <view class="btn lg" hover-class="hv-dim" @tap="sheets.close()">取消</view>
      <view class="btn lg pri" hover-class="hv-dim" @tap="ok">确定</view>
    </template>
  </BottomSheet>
</template>

<script setup>
/* 自定义日期范围（企业价值、销售订单共用）。
 * p: { title, from, to 当前范围, min, max 可选的最早最晚日期, done({ from, to }) 确定后的回调 } */
import { computed, ref } from 'vue'
import BottomSheet from '../BottomSheet.vue'
import AppIcon from '../AppIcon.vue'
import { useSheets } from '@/composables/useSheets'

const props = defineProps({ open: Boolean, p: { type: Object, required: true } })
const sheets = useSheets()
const from = ref(props.p.from)
const to = ref(props.p.to)

const pad = (n) => String(n).padStart(2, '0')
const ymd = (y, m, d) => y + '-' + pad(m) + '-' + pad(d)
// 某年某月（m 可以小于 1，自动往前借年）的第一天和最后一天
function month(y, m) {
  const a = new Date(Date.UTC(y, m - 1, 1))
  const b = new Date(Date.UTC(y, m, 0))
  return [ymd(a.getUTCFullYear(), a.getUTCMonth() + 1, 1), ymd(b.getUTCFullYear(), b.getUTCMonth() + 1, b.getUTCDate())]
}
// 快捷选项都相对「最晚可选日期」（也就是今天）来算：上月、上上月、上季度、上一个半年
const quick = computed(() => {
  const [y, m] = props.p.max.split('-').map(Number)
  const m1 = month(y, m - 1)
  const m2 = month(y, m - 2)
  const q = Math.floor((m - 1) / 3) // 当前是第几季度（0 起）
  const qa = month(y, q * 3 - 2)
  const qb = month(y, q * 3)
  const h2 = m > 6
  const ha = month(h2 ? y : y - 1, h2 ? 1 : 7)
  const hb = month(h2 ? y : y - 1, h2 ? 6 : 12)
  return [
    { name: '上月', from: m1[0], to: m1[1] },
    { name: Number(m2[0].slice(5, 7)) + ' 月', from: m2[0], to: m2[1] },
    { name: ['四', '一', '二', '三'][q] + '季度', from: qa[0], to: qb[1] },
    { name: h2 ? '上半年' : '去年下半年', from: ha[0], to: hb[1] },
  ]
})
const clamp = (s) => (s < props.p.min ? props.p.min : s > props.p.max ? props.p.max : s)
function pick(q) {
  from.value = clamp(q.from)
  to.value = clamp(q.to)
}
function ok() {
  const a = clamp(from.value)
  const b = clamp(to.value)
  sheets.close()
  props.p.done({ from: a < b ? a : b, to: a < b ? b : a })
}
</script>

<style>
.rg-inp {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
</style>
