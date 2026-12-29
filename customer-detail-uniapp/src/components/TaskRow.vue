<template>
  <view class="task" :class="{ sep: !first, flush, last }">
    <view class="task-h">
      <text class="tag">{{ task.type }}</text>
      <text class="tag" :class="task.state.tone">{{ task.state.text }}</text>
      <view class="sp" />
      <text class="m">{{ task.src }}</text>
    </view>
    <view class="task-t">{{ task.text }}</view>
    <view class="task-f">
      <text class="m">派发 {{ fmt.md(task.from) }} · 截止 {{ fmt.md(task.due) }}</text>
      <view class="btn sm pri" hover-class="hv-dim" @tap="openFollow({ task: task.id })">记录跟进</view>
    </view>
  </view>
</template>

<script setup>
/* 跟进任务行。「记录跟进」会带着这个任务进表单，保存时顺手关闭它 */
import { fmt } from '@/utils/format'
import { openFollow } from '@/utils/nav'

defineOptions({ options: { virtualHost: true } })
defineProps({ task: { type: Object, required: true }, first: Boolean, flush: Boolean, last: Boolean })
</script>

<style>
.task {
  padding: 14px 0;
}
.task.sep {
  border-top: 1px solid var(--line);
}
.task.flush {
  padding-top: 0;
}
.task.last {
  padding-bottom: 0;
}
.task-h {
  display: flex;
  align-items: center;
  gap: 6px;
}
.task-t {
  font-size: 14px;
  margin: 8px 0 10px;
  line-height: 1.6;
}
.task-f {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
