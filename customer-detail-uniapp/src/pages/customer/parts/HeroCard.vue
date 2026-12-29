<template>
  <view class="hero">
    <view class="hero-id">
      <view class="ava">{{ h.avatar }}</view>
      <view class="hero-name">
        <text class="hero-t">{{ h.name }}</text>
        <text class="hero-s">{{ h.type }} · {{ h.district }} · 归属 {{ h.owner }}</text>
      </view>
    </view>

    <view class="hero-tags">
      <block v-for="t in h.tags" :key="t.dim">
        <!-- 正在申请复核的那个标签，直接在标签上标出来 -->
        <view v-if="t.reviewing" class="tag hero-tag" :class="t.tone" @tap="sheets.open('review')">
          <text>{{ t.text }}</text>
          <text class="rv-on">复核中</text>
        </view>
        <text v-else class="tag hero-tag" :class="t.tone">{{ t.text }}</text>
      </block>
    </view>

    <view class="state" :class="{ risk: h.state.risk }">
      <view class="state-h">
        <view class="dot" />
        <text class="state-name">{{ h.state.name }}</text>
        <text class="state-k">AI 经营状态</text>
        <text class="state-last"
          >最后交易 <text class="state-last-d num">{{ fmt.md(h.state.lastTradeDay) }}</text></text
        >
      </view>
      <view class="state-t">
        已 <text class="state-b num">{{ h.state.gapDays }}</text> 天没下单，平时约
        <text class="state-b num">{{ h.state.cycleDays }}</text> 天一单<text v-if="h.state.overdueDays"
          >；欠款逾期 <text class="state-b num">{{ h.state.overdueDays }}</text> 天</text
        >
      </view>
      <view class="state-n" hover-class="state-n-hv" @tap="goNext">
        <text class="state-n-k">下一步</text>
        <view v-if="h.next" class="state-n-t ell">
          <text class="state-n-w" :class="{ 'c-bad': h.next.late }">{{ h.next.when }}</text>
          <text>{{ h.next.text }}</text>
        </view>
        <view v-else class="state-n-t ell">还没有约定下一步</view>
        <view class="state-n-go"
          ><text>{{ h.next ? '去跟进' : '记跟进' }}</text
          ><AppIcon name="right" :size="12" color="brand"
        /></view>
      </view>
    </view>

    <view class="hero-ct" hover-class="hv-dim" @tap="sheets.open('contacts', { mode: 'all' })">
      <view class="ct-ava sm">{{ h.mainContact.name.slice(0, 1) }}</view>
      <view class="hero-ct-c">
        <text class="hero-ct-n">{{ h.mainContact.name }}</text>
        <text class="hero-ct-r">{{ h.mainContact.role }}</text>
        <text class="hero-ct-p num">{{ h.mainContact.phone }}</text>
      </view>
      <view class="lnk hero-ct-all"
        ><text>共 {{ h.contactCount }} 位</text><AppIcon name="right" :size="14" color="tx3"
      /></view>
    </view>

    <view class="hero-bind">
      <text>已绑定</text>
      <view v-for="x in bound" :key="x.name" class="bind-i">
        <AppIcon name="check" :size="11" color="ok" /><text>{{ x.name }}</text>
      </view>
      <block v-if="unbound.length">
        <text class="bind-off">未绑定</text>
        <text v-for="x in unbound" :key="x.name" class="bind-off">{{ x.name }}</text>
      </block>
    </view>
  </view>
</template>

<script setup>
/* 头部：身份 → 标签 → 经营状态与下一步 → 联系人 */
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { fmt } from '@/utils/format'
import { openFollow } from '@/utils/nav'
import { useSheets } from '@/composables/useSheets'

defineOptions({ options: { virtualHost: true } })
const props = defineProps({ h: { type: Object, required: true } })
const sheets = useSheets()
const bound = computed(() => props.h.bind.filter((x) => x.on))
const unbound = computed(() => props.h.bind.filter((x) => !x.on))

function goNext() {
  const n = props.h.next
  openFollow(n ? { [n.kind]: n.id } : {})
}
</script>

<style>
.hero {
  background: #fff;
  padding: 4px 16px 0;
}
.hero-id {
  display: flex;
  gap: 12px;
  align-items: center;
}
.ava {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--tx);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 19px;
  font-weight: 600;
  flex: none;
}
.hero-name {
  min-width: 0;
}
.hero-t {
  display: block;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.01em;
}
.hero-s {
  display: block;
  font-size: 12.5px;
  color: var(--tx3);
  margin-top: 1px;
}
.hero-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
}
.hero-tag {
  height: 22px;
  padding: 0 8px;
  font-size: 12px;
}
.rv-on {
  margin-left: 6px;
  padding-left: 6px;
  border-left: 1px solid currentColor;
  font-weight: 400;
  opacity: 0.85;
}
.state {
  margin-top: 14px;
  border-radius: 12px;
  background: var(--fill);
  overflow: hidden;
}
.state.risk {
  background: var(--bad-l);
}
.state-h {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 12px 0;
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ok);
  box-shadow: 0 0 0 3px rgba(18, 132, 74, 0.14);
  flex: none;
}
.state.risk .dot {
  background: var(--bad);
  box-shadow: 0 0 0 3px rgba(214, 58, 47, 0.16);
}
.state-name {
  font-size: 15px;
  font-weight: 600;
}
.state.risk .state-name {
  color: var(--bad);
}
.state-k,
.state-last {
  font-size: 11.5px;
  color: var(--tx3);
}
.state-last {
  margin-left: auto;
}
.state-last-d {
  font-size: 12.5px;
  color: var(--tx2);
  font-weight: 500;
}
.state-t {
  padding: 4px 12px 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--tx2);
}
.state-b {
  color: var(--tx);
  font-size: 14px;
  font-weight: 600;
}
.state-n {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 11px;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.66);
  box-shadow: inset 0 1px 0 rgba(214, 58, 47, 0.1);
}
.state-n-hv {
  background: rgba(255, 255, 255, 0.9);
}
.state-n-k {
  flex: none;
  font-size: 11.5px;
  color: var(--tx3);
}
.state-n-t {
  flex: 1;
  min-width: 0;
  font-size: 13.5px;
  font-weight: 500;
}
.state-n-w {
  margin-right: 6px;
  color: var(--tx2);
  font-weight: 400;
}
.state-n-go {
  flex: none;
  display: inline-flex;
  align-items: center;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--brand);
}
.hero-ct {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0 6px;
}
.hero-ct-c {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 6px;
  white-space: nowrap;
}
.hero-ct-n {
  font-size: 14.5px;
  font-weight: 600;
}
.hero-ct-r {
  font-size: 12px;
  color: var(--tx3);
}
.hero-ct-p {
  font-size: 13px;
  color: var(--tx2);
  margin-left: 2px;
}
.hero-ct-all {
  color: var(--tx3);
}
.hero-bind {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 0 12px 40px;
  font-size: 12px;
  color: var(--tx3);
}
.bind-i {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--tx2);
}
.bind-off {
  color: var(--warn);
}
@media (max-width: 374px) {
  .hero-ct-p {
    font-size: 12.5px;
  }
}
</style>
