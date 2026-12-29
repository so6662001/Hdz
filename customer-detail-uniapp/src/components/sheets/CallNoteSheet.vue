<template>
  <BottomSheet :open="open" title="刚才的通话要记一笔吗" :sub="'与 ' + p.name + ' 的通话已结束'" has-foot>
    <view class="hint">客户来电、顺手打的电话也建议记下来，接手的同事才知道谈到哪了。</view>
    <template #foot>
      <view class="btn lg" hover-class="hv-dim" @tap="sheets.close()">先不记</view>
      <view class="btn lg pri" hover-class="hv-dim" @tap="follow">记录跟进</view>
    </template>
  </BottomSheet>
</template>

<script setup>
/* 打完电话后的提醒。p: { name 刚才联系的人 } */
import BottomSheet from '../BottomSheet.vue'
import { useSheets } from '@/composables/useSheets'
import { openFollow } from '@/utils/nav'

const props = defineProps({ open: Boolean, p: { type: Object, required: true } })
const sheets = useSheets()
function follow() {
  sheets.closeAll()
  openFollow({ way: '电话', who: props.p.name })
}
</script>
