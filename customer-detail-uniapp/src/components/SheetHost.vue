<template>
  <view>
    <block v-for="s in sheets.stack" :key="s.key">
      <OrderSheet v-if="s.type === 'order'" :open="s.open" :p="s.props" />
      <OrderListSheet v-else-if="s.type === 'orderList'" :open="s.open" :p="s.props" />
      <SpecSheet v-else-if="s.type === 'spec'" :open="s.open" :p="s.props" />
      <DrillSheet v-else-if="s.type === 'drill'" :open="s.open" :p="s.props" />
      <QuoteSheet v-else-if="s.type === 'quote'" :open="s.open" :p="s.props" />
      <ContactsSheet v-else-if="s.type === 'contacts'" :open="s.open" :p="s.props" />
      <CallNoteSheet v-else-if="s.type === 'callNote'" :open="s.open" :p="s.props" />
      <MoreSheet v-else-if="s.type === 'more'" :open="s.open" :p="s.props" />
      <TagReviewSheet v-else-if="s.type === 'review'" :open="s.open" :p="s.props" />
      <RangeSheet v-else-if="s.type === 'range'" :open="s.open" :p="s.props" />
      <OrderFilterSheet v-else-if="s.type === 'orderFilter'" :open="s.open" :p="s.props" />
    </block>
  </view>
</template>

<script setup>
/* 渲染当前页面的弹层栈。每个页面放一个，配合 useSheetHost() 使用。
 * 新增一种弹层：在 sheets/ 下写组件（接收 open 和 p 两个属性），在这里加一行。
 * 这里用 v-if 逐个列出而不用动态组件，是因为小程序不支持 <component :is>。 */
import OrderSheet from './sheets/OrderSheet.vue'
import OrderListSheet from './sheets/OrderListSheet.vue'
import SpecSheet from './sheets/SpecSheet.vue'
import DrillSheet from './sheets/DrillSheet.vue'
import QuoteSheet from './sheets/QuoteSheet.vue'
import ContactsSheet from './sheets/ContactsSheet.vue'
import CallNoteSheet from './sheets/CallNoteSheet.vue'
import MoreSheet from './sheets/MoreSheet.vue'
import TagReviewSheet from './sheets/TagReviewSheet.vue'
import RangeSheet from './sheets/RangeSheet.vue'
import OrderFilterSheet from './sheets/OrderFilterSheet.vue'
import { useSheets } from '@/composables/useSheets'

defineOptions({ options: { virtualHost: true } })
const sheets = useSheets()
</script>
