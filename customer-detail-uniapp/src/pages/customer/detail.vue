<template>
  <view :style="vars">
    <!-- 自定义导航栏：往下滚以后标题换成客户简称 -->
    <view class="nav" :class="{ scrolled: store.scrollTop > 4 }">
      <view class="nb" hover-class="nb-hv" @tap="back"><AppIcon name="back" :size="22" color="tx" /></view>
      <view class="nt"
        ><text class="nt-t">{{ title }}</text></view
      >
      <view class="nb" hover-class="nb-hv" @tap="more"><AppIcon name="more" :size="22" color="tx" /></view>
    </view>
    <view class="nav-ph" />

    <LoadState v-if="!header" :error="store.header.error" @retry="refresh" />
    <block v-else>
      <HeroCard :h="header" />

      <view id="tabs-top" />
      <view class="tabs">
        <view v-for="t in TABS" :key="t.id" class="tab" :class="{ on: t.id === store.tab }" @tap="switchTab(t.id)">
          <text>{{ t.name }}</text>
          <text v-if="t.id === 'timeline'" class="tab-n">{{ header.followCount }}</text>
        </view>
      </view>

      <view class="tabc">
        <BaseTab v-if="store.tab === 'base'" />
        <ValueTab v-else-if="store.tab === 'value'" />
        <TimelineTab v-else />
      </view>

      <view class="abar-ph" />
      <view class="abar">
        <view class="ab" hover-class="hv" @tap="sheets.open('contacts', { mode: 'call' })">
          <AppIcon name="phone" :size="20" color="tx" /><text>电话</text>
        </view>
        <view class="ab" hover-class="hv" @tap="sheets.open('contacts', { mode: 'wecom' })">
          <AppIcon name="chat" :size="20" color="tx" /><text>企微</text>
        </view>
        <view class="ab" hover-class="hv" @tap="sheets.open('review')">
          <AppIcon name="shield" :size="20" color="tx" /><text>标签复核</text>
        </view>
        <view class="ab-main" hover-class="ab-main-hv" @tap="openFollow()">
          <AppIcon name="plus" :size="18" color="white" /><text>添加跟进 / 拜访记录</text>
        </view>
      </view>
    </block>

    <SheetHost />
  </view>
</template>

<script setup>
/* 客户详情：头部 + 三个页签（基本信息 / 企业价值 / 跟进时间轴）+ 底部操作栏。
 * 整页用页面自己的滚动；导航栏和底部栏固定，页签吸顶。入参 ?id=客户编号。 */
import { computed, getCurrentInstance, nextTick } from 'vue'
import { onLoad, onShow, onPageScroll, onPullDownRefresh } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import LoadState from '@/components/LoadState.vue'
import SheetHost from '@/components/SheetHost.vue'
import HeroCard from './parts/HeroCard.vue'
import BaseTab from './tabs/BaseTab.vue'
import ValueTab from './tabs/ValueTab.vue'
import TimelineTab from './tabs/TimelineTab.vue'
import { store, init, refresh, setTab } from '@/store/detail'
import { DEMO_ID, toast, openFollow } from '@/utils/nav'
import { useSheetHost } from '@/composables/useSheets'
import { measure } from '@/composables/usePageScroll'

const TABS = [
  { id: 'base', name: '基本信息' },
  { id: 'value', name: '企业价值' },
  { id: 'timeline', name: '跟进时间轴' },
]
const TABS_H = 44

const { proxy } = getCurrentInstance()
const sheets = useSheetHost()
const header = computed(() => store.header.data)
const title = computed(() => (store.scrollTop > 56 && header.value ? header.value.short : '客户详情'))

/* 导航栏尺寸：状态栏高度 + 标题栏高度。小程序里标题栏要和右上角的胶囊对齐，并给胶囊让出位置 */
const sys = uni.getSystemInfoSync()
const sb = sys.statusBarHeight || 0
let navH = 44
let capW = 0
// #ifdef MP
const mb = uni.getMenuButtonBoundingClientRect()
if (mb && mb.height) {
  navH = (mb.top - sb) * 2 + mb.height
  capW = sys.windowWidth - mb.left + 4
}
// #endif
const navTop = sb + navH
store.stickTop = navTop + TABS_H
const vars = {
  '--sb-h': sb + 'px',
  '--nav-h': navH + 'px',
  '--cap-w': capW + 'px',
  '--nav-top': navTop + 'px',
  '--stick-top': navTop + TABS_H + 'px',
}

let shown = false
onLoad((q) => {
  init(q.id || DEMO_ID)
  refresh()
})
onShow(() => {
  // 从子页面回来：要切页签的先切，数据被改过就重新拉；带回来的提示在这里弹
  if (store.back) {
    store.tab = store.back.tab
    store.goto = store.back.goto || ''
    store.back = null
  }
  if (shown && store.dirty) refresh()
  shown = true
  store.dirty = false
  if (store.flash) {
    const msg = store.flash
    store.flash = ''
    setTimeout(() => toast(msg), 300)
  }
})
onPullDownRefresh(() => refresh().then(() => uni.stopPullDownRefresh()))

// 滚动位置写进 store，页签里的分区导航靠它更新；80ms 更新一次，停下来以后再补一次
let timer = null
let last = 0
onPageScroll((e) => {
  last = e.scrollTop
  if (timer) return
  store.scrollTop = last
  timer = setTimeout(() => {
    timer = null
    store.scrollTop = last
  }, 80)
})

async function switchTab(id) {
  if (id === store.tab) return
  // 头部已经滚出屏幕时，新页签的内容从页签下方开始显示。
  // 先量位置再切换：切换以后内容在加载，页面高度会变
  const { rects, scrollTop } = await measure(proxy, ['#tabs-top'])
  setTab(id)
  if (!rects[0]) return
  const top = Math.round(rects[0].top + scrollTop - navTop)
  if (scrollTop > top) nextTick(() => uni.pageScrollTo({ scrollTop: top, duration: 0 }))
}

function back() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else toast('客户列表由宿主应用提供，这里是第一页')
}
const more = () => header.value && sheets.open('more', { name: header.value.name })
</script>

<style>
.nav {
  position: fixed;
  left: var(--window-left, 0px);
  right: var(--window-right, 0px);
  top: 0;
  z-index: 6;
  display: flex;
  align-items: center;
  height: var(--nav-top);
  padding: var(--sb-h) calc(4px + var(--cap-w)) 0 4px;
  background: #fff;
  transition: box-shadow 0.2s;
}
.nav.scrolled {
  box-shadow: 0 1px 0 var(--line);
}
.nav-ph {
  height: var(--nav-top);
  background: #fff;
}
.nb {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
}
.nb-hv {
  background: var(--fill2);
}
.nt {
  flex: 1;
  text-align: center;
}
.nt-t {
  font-size: 16.5px;
  font-weight: 600;
}
.tabs {
  position: sticky;
  top: var(--nav-top);
  z-index: 5;
  display: flex;
  padding: 0 8px;
  background: #fff;
  box-shadow:
    inset 0 1px 0 var(--line),
    0 1px 0 var(--line);
}
.tab {
  flex: 1;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  color: var(--tx2);
  position: relative;
  white-space: nowrap;
}
.tab.on {
  color: var(--tx);
  font-weight: 600;
}
.tab.on::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 24px;
  height: 3px;
  margin-left: -12px;
  border-radius: 3px 3px 0 0;
  background: var(--brand);
}
.tab-n {
  font-family: var(--num);
  font-weight: 500;
  font-size: 11px;
  color: var(--tx3);
  margin-left: 3px;
}
/* 最小高度 = 一屏减去导航栏、页签和底部栏：内容还在加载时页面也够长，切换页签后能停在页签吸顶的位置 */
.tabc {
  padding-bottom: 16px;
  box-sizing: border-box;
  min-height: calc(100vh - var(--stick-top) - 60px - env(safe-area-inset-bottom));
}
.abar {
  position: fixed;
  left: var(--window-left, 0px);
  right: var(--window-right, 0px);
  bottom: 0;
  z-index: 6;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -1px 0 var(--line);
}
.abar-ph {
  height: calc(60px + env(safe-area-inset-bottom));
}
.ab {
  width: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 10.5px;
  color: var(--tx2);
  padding: 3px 0;
  border-radius: 10px;
  white-space: nowrap;
}
.ab-main {
  flex: 1;
  height: 44px;
  margin-left: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
  color: #fff;
  background: var(--brand);
}
.ab-main-hv {
  background: var(--brand-d);
}
@media (max-width: 374px) {
  .tab {
    font-size: 14px;
  }
  .abar {
    padding-left: 8px;
    padding-right: 8px;
  }
  .ab {
    width: 46px;
  }
  .ab-main {
    font-size: 14px;
    gap: 4px;
    margin-left: 4px;
  }
}
</style>
