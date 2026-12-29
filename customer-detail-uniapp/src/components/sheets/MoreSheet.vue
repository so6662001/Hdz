<template>
  <BottomSheet :open="open" title="更多操作">
    <view
      v-for="(m, i) in MENU"
      :key="m.id"
      class="menu-i"
      :class="{ last: i === MENU.length - 1 }"
      hover-class="hv-dim"
      @tap="run(m.id)"
    >
      <AppIcon :name="m.icon" :size="18" color="tx2" />
      <text class="menu-t">{{ m.name }}</text>
      <AppIcon v-if="m.go" name="right" :size="14" color="tx4" />
    </view>
  </BottomSheet>
</template>

<script setup>
/* 导航栏右上角的「更多」。p: { name 客户名称，用来复制 } */
import BottomSheet from '../BottomSheet.vue'
import AppIcon from '../AppIcon.vue'
import { useSheets } from '@/composables/useSheets'
import { copy, open as openPage, openFollow } from '@/utils/nav'

const MENU = [
  { id: 'wecom', icon: 'chat', name: '打开企微', go: true },
  { id: 'review', icon: 'shield', name: '申请标签复核', go: true },
  { id: 'follow', icon: 'edit', name: '添加跟进 / 拜访记录', go: true },
  { id: 'license', icon: 'idcard', name: '关联与营业执照', go: true },
  { id: 'copy', icon: 'copy', name: '复制客户名称' },
]
const props = defineProps({ open: Boolean, p: { type: Object, required: true } })
const sheets = useSheets()
function run(id) {
  sheets.closeAll()
  if (id === 'wecom') sheets.open('contacts', { mode: 'wecom' })
  else if (id === 'review') sheets.open('review')
  else if (id === 'follow') openFollow()
  else if (id === 'license') openPage('license')
  else copy(props.p.name, '客户名称')
}
</script>

<style>
.menu-i {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 52px;
  border-bottom: 1px solid var(--line);
  font-size: 15px;
  color: var(--tx);
}
.menu-i.last {
  border-bottom: 0;
}
.menu-t {
  flex: 1;
}
</style>
