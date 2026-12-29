<template>
  <view class="sheet-wrap" :class="{ on }" @touchmove.stop.prevent="noop">
    <view class="sheet-mask" @tap="sheets.close()" />
    <view class="sheet" :class="{ tall, foot: hasFoot }">
      <view class="sheet-grab" />
      <view class="sheet-head">
        <view class="sheet-hd">
          <text class="sheet-t">{{ title }}</text>
          <text v-if="sub" class="sheet-s" :class="{ num: subNum }">{{ sub }}</text>
        </view>
        <view class="sheet-x" hover-class="hv-dim" @tap="sheets.close()">
          <AppIcon name="close" :size="18" color="tx2" />
        </view>
      </view>
      <!-- 外层拦住了 touchmove（防止带动后面的页面）。H5 和 App 里内容区要自己截住事件才能滚动；
           小程序里 scroll-view 不受外层影响，内容上反而不能再拦，否则滚不动 -->
      <scroll-view class="sheet-body" scroll-y :show-scrollbar="false">
        <!-- #ifndef MP -->
        <view class="sheet-in" @touchmove.stop="noop"><slot /></view>
        <!-- #endif -->
        <!-- #ifdef MP -->
        <view class="sheet-in"><slot /></view>
        <!-- #endif -->
      </scroll-view>
      <view v-if="hasFoot" class="sheet-foot"><slot name="foot" /></view>
    </view>
  </view>
</template>

<script setup>
/* 底部弹层的外壳：标题、关闭、可滚动的内容区、可选的底部按钮。
 * 由 SheetHost 渲染，open 变成 false 时先播收起动画，再由弹层栈移除。 */
import { ref, watch, onMounted } from 'vue'
import AppIcon from './AppIcon.vue'
import { useSheets } from '@/composables/useSheets'

defineOptions({ options: { virtualHost: true } })
const props = defineProps({
  open: { type: Boolean, default: true },
  title: { type: String, default: '' },
  sub: { type: String, default: '' },
  // 副标题是单号这类内容时用数字字体
  subNum: Boolean,
  // 内容多的弹层（详情、列表）占到 88% 屏高，其余 78%
  tall: Boolean,
  hasFoot: Boolean,
})
const sheets = useSheets()
const on = ref(false)
const noop = () => {}
onMounted(() => setTimeout(() => (on.value = props.open), 30))
watch(
  () => props.open,
  (v) => (on.value = v),
)
</script>

<style>
.sheet-wrap {
  position: fixed;
  left: var(--window-left, 0px);
  right: var(--window-right, 0px);
  top: 0;
  bottom: 0;
  z-index: 40;
  display: flex;
  align-items: flex-end;
}
.sheet-mask {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(15, 18, 26, 0.48);
  opacity: 0;
  transition: opacity 0.24s;
}
.sheet {
  position: relative;
  width: 100%;
  background: #fff;
  border-radius: 18px 18px 0 0;
  transform: translateY(100%);
  transition: transform 0.26s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.sheet-wrap.on .sheet-mask {
  opacity: 1;
}
.sheet-wrap.on .sheet {
  transform: none;
}
.sheet-grab {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: var(--line2);
  margin: 0 auto;
  position: relative;
  top: 8px;
}
.sheet-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  padding: 16px 16px 12px;
}
.sheet-hd {
  min-width: 0;
}
.sheet-t {
  display: block;
  font-size: 17px;
  line-height: 1.4;
  font-weight: 600;
}
.sheet-s {
  display: block;
  font-size: 12px;
  color: var(--tx3);
  margin-top: 1px;
}
.sheet-x {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--fill2);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
/* 内容区最高 = 屏高的 78% / 88% 减去标题栏（约 70）和底部按钮（约 66） */
.sheet-body {
  max-height: calc(78vh - 70px);
}
.sheet.tall .sheet-body {
  max-height: calc(88vh - 70px);
}
.sheet.foot .sheet-body {
  max-height: calc(78vh - 136px - env(safe-area-inset-bottom));
}
.sheet.tall.foot .sheet-body {
  max-height: calc(88vh - 136px - env(safe-area-inset-bottom));
}
.sheet-in {
  padding: 2px 16px calc(16px + env(safe-area-inset-bottom));
}
.sheet.foot .sheet-in {
  padding-bottom: 16px;
}
.sheet-foot {
  display: flex;
  gap: 10px;
  padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -1px 0 var(--line);
}
</style>
