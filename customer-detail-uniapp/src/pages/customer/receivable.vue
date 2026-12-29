<template>
  <view>
    <LoadState v-if="!d" :error="error" @retry="load" />
    <block v-else>
      <view class="card">
        <text class="lv-k">应收账款余额（元） · 截至 {{ d.asOf }}</text>
        <text class="ar-big num">{{ fmt.yuan(d.ar) }}</text>
        <view class="ar-g">
          <view>
            <text class="lv-k">其中逾期</text><text class="ar-g-v num c-bad">{{ fmt.yuan(d.overdueAmt) }}</text>
          </view>
          <view class="ar-g-c">
            <text class="lv-k">预收账款</text><text class="ar-g-v num">{{ fmt.yuan(d.pre) }}</text>
          </view>
          <view class="ar-g-c">
            <text class="lv-k">应收总额</text><text class="ar-g-v num">{{ fmt.yuan(d.total) }}</text>
          </view>
        </view>
      </view>

      <view class="card">
        <view class="ch">
          <view class="ch-main">
            <text class="ch-t">账龄分布</text>
            <view class="ch-s">按每张欠款单的到期日算</view>
          </view>
        </view>
        <view class="age-bar">
          <view v-for="k in agingShown" :key="k.name" class="age-i" :class="k.tone" :style="{ flex: k.amount }" />
          <view v-if="!agingShown.length" class="age-i none" />
        </view>
        <view class="age-l">
          <view v-for="k in d.aging" :key="k.name" class="age-r">
            <view class="age-dot" :class="k.tone" />
            <text class="age-n">{{ k.name }}</text>
            <text class="num b5">{{ fmt.yuan(k.amount) }}</text>
            <text class="age-p num">{{ fmt.pct(k.share, 0) }}</text>
          </view>
        </view>
      </view>

      <view class="card">
        <view class="ch">
          <view class="ch-main">
            <text class="ch-t">未结清单据</text><text class="cnt">{{ d.open.length }}</text>
            <view class="ch-s">账期 {{ d.term }} 天</view>
          </view>
        </view>
        <block v-if="d.open.length">
          <view
            v-for="(o, i) in d.open"
            :key="o.id"
            class="ar-i"
            :class="{ sep: i, first: !i, last: i === d.open.length - 1 }"
            hover-class="hv-dim"
            @tap="sheets.open('order', { id: o.id })"
          >
            <view class="ar-h">
              <text class="ar-id num">{{ o.id }}</text>
              <text v-if="o.overdue" class="tag bad">逾期 {{ o.overdue }} 天</text>
              <text v-else class="tag ok">未到期</text>
              <text v-if="o.partPaid" class="tag warn">部分结算</text>
              <view class="sp" />
              <AppIcon name="right" :size="14" color="tx4" />
            </view>
            <view class="ar-b">
              <view>
                <text class="lv-k">开单 / 到期</text
                ><text class="ar-b-v num">{{ fmt.md(o.date) }} / {{ fmt.md(o.payDue) }}</text>
              </view>
              <view
                ><text class="lv-k">单据金额</text><text class="ar-b-v num">{{ fmt.yuan(o.amount) }}</text></view
              >
              <view
                ><text class="lv-k">已收</text><text class="ar-b-v num">{{ fmt.yuan(o.paid) }}</text></view
              >
              <view
                ><text class="lv-k">未收</text><text class="ar-b-v num c-bad">{{ fmt.yuan(o.rest) }}</text></view
              >
            </view>
          </view>
        </block>
        <EmptyBlock v-else text="没有未结清的欠款单" icon="yen" />
      </view>

      <view class="card">
        <view class="ch">
          <view class="ch-main">
            <text class="ch-t">预收款项</text><text class="cnt">{{ d.prepaid.length }}</text>
            <view class="ch-s">已收款、货还没发完的订单</view>
          </view>
        </view>
        <block v-if="d.prepaid.length">
          <view
            v-for="(o, i) in d.prepaid"
            :key="o.id"
            class="ar-i"
            :class="{ sep: i, first: !i, last: i === d.prepaid.length - 1 }"
            hover-class="hv-dim"
            @tap="sheets.open('order', { id: o.id })"
          >
            <view class="ar-h">
              <text class="ar-id num">{{ o.id }}</text>
              <text class="tag brand">{{ o.status }}</text>
              <view class="sp" />
              <text class="ar-id num">{{ fmt.yuan(o.paid) }}</text>
              <AppIcon name="right" :size="14" color="tx4" />
            </view>
            <view class="m ar-m">
              {{ o.settle }} · {{ o.date }} 收款 · 预交 {{ fmt.md(o.due)
              }}{{ o.lateDays ? ' · 已超期 ' + o.lateDays + ' 天' : '' }}
            </view>
          </view>
        </block>
        <EmptyBlock v-else text="没有预收款" icon="yen" />
      </view>

      <view class="card">
        <view class="ch"
          ><view class="ch-main"><text class="ch-t">信用</text></view></view
        >
        <view class="kvs two">
          <view class="kv"
            ><text class="kv-k">信用额度</text><text class="kv-v num">{{ fmt.yuan(d.credit.limit) }}</text></view
          >
          <view class="kv">
            <text class="kv-k">剩余信用额度</text>
            <text class="kv-v num" :class="{ 'c-bad': d.credit.left < 0 }">{{ fmt.yuan(d.credit.left) }}</text>
          </view>
          <view class="kv"
            ><text class="kv-k">账期</text><text class="kv-v">{{ d.credit.term }} 天</text></view
          >
          <view class="kv">
            <text class="kv-k">近 12 月赊账比</text><text class="kv-v num">{{ fmt.pct(d.credit.creditShare, 0) }}</text>
          </view>
        </view>
      </view>

      <view class="two-btn">
        <view class="btn lg" hover-class="hv-dim" @tap="open('ledger')">
          <AppIcon name="book" :size="15" color="tx" /><text>看往来账</text>
        </view>
        <view class="btn lg pri" hover-class="hv-dim" @tap="openFollow({ task: d.collectTaskId })">
          <AppIcon name="plus" :size="15" color="white" /><text>记一笔催收跟进</text>
        </view>
      </view>
    </block>
    <view class="pg-end" />
    <SheetHost />
  </view>
</template>

<script setup>
/* 应收款余额表：余额、账龄、未结清单据、预收、信用 */
import { computed } from 'vue'
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import LoadState from '@/components/LoadState.vue'
import EmptyBlock from '@/components/EmptyBlock.vue'
import SheetHost from '@/components/SheetHost.vue'
import { getReceivable } from '@/api/customer'
import { store } from '@/store/detail'
import { useSheetHost } from '@/composables/useSheets'
import { useLoad } from '@/composables/useLoad'
import { fmt } from '@/utils/format'
import { open, openFollow, usePageCustomer } from '@/utils/nav'

const sheets = useSheetHost()
const { data: d, error, load } = useLoad(() => getReceivable(store.id), { immediate: false })
const agingShown = computed(() => d.value.aging.filter((k) => k.amount > 0))

onLoad((query) => {
  usePageCustomer(query)
  load()
})
onPullDownRefresh(() => load().then(() => uni.stopPullDownRefresh()))
</script>

<style>
.ar-big {
  display: block;
  font-size: 30px;
  font-weight: 600;
  line-height: 1.25;
}
.ar-g {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.ar-g-c {
  border-left: 1px solid var(--line);
  padding-left: 14px;
}
.ar-g-v {
  display: block;
  font-size: 15px;
  font-weight: 600;
}
.age-bar {
  display: flex;
  height: 8px;
  border-radius: 4px;
  overflow: hidden;
  gap: 2px;
}
.age-i,
.age-dot {
  background: var(--fill2);
}
.age-i.none {
  flex: 1;
}
.age-i.ok,
.age-dot.ok {
  background: #5fbf8b;
}
.age-i.warn,
.age-dot.warn {
  background: #f0a73a;
}
.age-i.bad,
.age-dot.bad {
  background: #e8695f;
}
.age-i.bad2,
.age-dot.bad2 {
  background: #a82a22;
}
.age-l {
  margin-top: 12px;
}
.age-r {
  display: grid;
  grid-template-columns: 16px 1fr auto 44px;
  align-items: center;
  font-size: 13px;
  padding: 5px 0;
}
.age-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
}
.age-n {
  color: var(--tx2);
}
.age-p {
  text-align: right;
  font-weight: 500;
  font-size: 12px;
  color: var(--tx3);
}
.ar-i {
  padding: 14px 0;
}
.ar-i.sep {
  border-top: 1px solid var(--line);
}
.ar-i.first {
  padding-top: 0;
}
.ar-i.last {
  padding-bottom: 0;
}
.ar-m {
  margin-top: 4px;
}
.ar-h {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ar-id {
  font-size: 15px;
  font-weight: 600;
}
.ar-b {
  display: grid;
  grid-template-columns: 1.1fr 1fr 1fr 1fr;
  gap: 4px;
  margin-top: 10px;
}
.ar-b-v {
  display: block;
  font-size: 13px;
  font-weight: 500;
}
@media (max-width: 374px) {
  .ar-b {
    grid-template-columns: 1.35fr 1fr 0.9fr 1fr;
  }
  .ar-b-v {
    font-size: 12px;
    white-space: nowrap;
  }
}
</style>
