<template>
  <BottomSheet :open="open" title="询报价详情" :sub="p.id" sub-num tall has-foot>
    <LoadState v-if="!q" :error="error" @retry="load" />
    <block v-else>
      <view class="od-top"
        ><text class="tag lg" :class="QUOTE_TONE[q.status]">{{ q.status }}</text></view
      >
      <view class="kvs two">
        <view v-for="x in pairs" :key="x[0]" class="kv">
          <text class="kv-k">{{ x[0] }}</text><text class="kv-v">{{ x[1] }}</text>
        </view>
      </view>
      <view class="sub-h"
        >询价货品<text class="sub-n">{{ q.items.length }}</text></view
      >
      <view class="hint">价格单位 元/吨；价差 = 价格 − 挂牌价，负数表示低于挂牌</view>
      <view v-for="(i, n) in q.items" :key="n" class="qi">
        <view class="qi-h">
          <view>
            <text class="qi-t">{{ i.name }}</text><text class="sm-sub">{{ i.mat }}</text>
          </view>
          <text class="qi-tons num">{{ fmt.tonsAuto(i.tons) }} 吨</text>
        </view>
        <PriceStrip :cells="cells(i)" />
        <view v-if="i.deal && i.dealList !== i.list" class="qi-n">
          成交日 {{ fmt.md(i.dealDay) }} 挂牌价 {{ n0(i.dealList) }}，成交价差按成交日的挂牌价算
        </view>
        <view v-if="i.expect || i.rival" class="qi-f">
          <view v-if="i.expect" class="qi-li">
            <text class="qi-k">客户期望价</text><text class="qi-v num">{{ n0(i.expect) }}</text>
            <text class="qi-e" :class="'pd-' + diffTone(i.expectDiff)">{{ diffText(i.expectDiff) }}</text>
          </view>
          <view v-if="i.rival" class="qi-li">
            <text class="qi-k">友商报价</text><text class="qi-v num">{{ n0(i.rival) }}</text>
            <text class="qi-e" :class="'pd-' + diffTone(i.rivalDiff)">{{ diffText(i.rivalDiff) }}</text>
          </view>
        </view>
        <view class="qi-ref">
          <view class="qi-ref-h"><AppIcon name="tag" :size="12" color="brand" /><text>下次报价参考</text></view>
          <view class="qi-f ref">
            <view class="qi-li">
              <text class="qi-k">今日挂牌价</text><text class="qi-v num">{{ n0(i.ref.today) }}</text>
              <text class="qi-e">{{ i.ref.todayDelta ? '较询价日 ' + diffNum(i.ref.todayDelta) : '' }}</text>
            </view>
            <block v-if="i.ref.last">
              <view class="qi-li">
                <text class="qi-k">上次成交 {{ fmt.md(i.ref.last.day) }}</text
                ><text class="qi-v num">{{ n0(i.ref.last.price) }}</text>
                <text class="qi-e" :class="'pd-' + diffTone(i.ref.last.diff)"
                  >较当日挂牌 {{ diffNum(i.ref.last.diff) }}</text
                >
              </view>
              <view class="qi-li">
                <text class="qi-k">按上次价差折算</text><text class="qi-v num">{{ n0(i.ref.refPrice) }}</text>
                <text class="qi-e">今日挂牌 {{ diffNum(i.ref.last.diff) }}</text>
              </view>
            </block>
            <view v-else class="qi-li">
              <text class="qi-k">上次成交</text><text class="qi-v">没有成交过</text><text class="qi-e" />
            </view>
            <view v-if="i.ref.prev" class="qi-li">
              <text class="qi-k">上次报价 {{ fmt.md(i.ref.prev.day) }}</text
              ><text class="qi-v num">{{ n0(i.ref.prev.price) }}</text>
              <text class="qi-e" :class="'pd-' + diffTone(i.ref.prev.diff)"
                >{{ diffText(i.ref.prev.diff) }} · {{ i.ref.prev.status
                }}{{ i.ref.prev.rival ? '，友商 ' + n0(i.ref.prev.rival) : '' }}</text
              >
            </view>
          </view>
        </view>
      </view>
      <NoteBox v-if="q.note" :tone="q.status === '未成交' ? 'warn' : 'info'">
        {{ (q.status === '未成交' ? '未成交原因：' : '备注：') + q.note }}
      </NoteBox>
      <view
        v-if="q.orderId"
        class="btn block ghost"
        hover-class="hv-dim"
        @tap="sheets.open('order', { id: q.orderId })"
      >
        <AppIcon name="doc" :size="15" color="tx2" /><text>查看成交订单 {{ q.orderId }}</text>
      </view>
    </block>
    <template #foot>
      <block v-if="q && q.status === '待报价'">
        <view class="btn lg" hover-class="hv-dim" @tap="sheets.open('contacts', { mode: 'wecom' })">
          <AppIcon name="chat" :size="15" color="tx" /><text>企微回复</text>
        </view>
        <view class="btn lg pri" hover-class="hv-dim" @tap="toast('报价工作台不在本工程里，待接入')">去报价</view>
      </block>
      <view v-else class="btn lg pri" :class="{ off: !q }" hover-class="hv-dim" @tap="follow">
        <AppIcon name="plus" :size="15" color="white" /><text>就这次询价记跟进</text>
      </view>
    </template>
  </BottomSheet>
</template>

<script setup>
/* 询报价详情：每个货品的挂牌价 / 报价 / 成交价和价差，下面是下次报价要看的几个数。p: { id 询价单号 } */
import { computed } from 'vue'
import BottomSheet from '../BottomSheet.vue'
import LoadState from '../LoadState.vue'
import AppIcon from '../AppIcon.vue'
import NoteBox from '../NoteBox.vue'
import PriceStrip from '../PriceStrip.vue'
import { getInquiry } from '@/api/customer'
import { useLoad } from '@/composables/useLoad'
import { useSheets } from '@/composables/useSheets'
import { fmt, QUOTE_TONE, diffNum, diffTone, diffText } from '@/utils/format'
import { openFollow, toast } from '@/utils/nav'

const props = defineProps({ open: Boolean, p: { type: Object, required: true } })
const sheets = useSheets()
const { data: q, error, load } = useLoad(() => getInquiry(props.p.id))
const n0 = (v) => fmt.num(v, 0)
const pairs = computed(() => {
  const x = q.value
  return [
    ['询价时间', x.day + ' ' + x.time],
    ['来源', x.src],
    ['询价人', x.who],
    ['报价人', x.by],
    ['合计吨数', fmt.tons(x.tons) + ' 吨'],
    ['报价金额', x.amount ? fmt.yuan(x.amount) : '—'],
  ]
})
const cells = (i) => [
  { k: '询价日挂牌价', v: n0(i.list) },
  i.price
    ? { k: '报价', v: n0(i.price), sub: diffText(i.diff), tone: diffTone(i.diff) }
    : { k: '报价', v: '待报', tone: 'mute' },
  i.deal
    ? { k: '实际成交价', v: n0(i.deal), sub: diffText(i.dealDiff), tone: diffTone(i.dealDiff) }
    : { k: '实际成交价', v: q.value.status === '未成交' ? '未成交' : '—', tone: 'mute' },
]
function follow() {
  if (!q.value) return
  sheets.closeAll()
  openFollow({ cat: q.value.cat })
}
</script>

<style>
.qi {
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 10px;
  box-shadow: inset 0 0 0 1px var(--line2);
}
.qi-h {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}
.qi-t {
  font-size: 15px;
  font-weight: 600;
}
.qi-tons {
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  color: var(--tx2);
}
.qi-n {
  font-size: 11.5px;
  color: var(--tx3);
  margin-top: 8px;
  line-height: 1.5;
}
.qi-f {
  margin-top: 10px;
}
.qi-f.ref {
  margin-top: 4px;
}
.qi-li {
  display: grid;
  grid-template-columns: 100px auto 1fr;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
  padding: 4px 0;
}
.qi-k {
  color: var(--tx2);
  white-space: nowrap;
}
.qi-v {
  font-size: 14.5px;
  font-weight: 600;
}
.qi-e {
  font-size: 11.5px;
  color: var(--tx3);
  text-align: right;
}
.qi-e.pd-low {
  color: var(--warn);
}
.qi-e.pd-high {
  color: var(--ok);
}
.qi-ref {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.qi-ref-h {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  font-weight: 600;
}
@media (max-width: 374px) {
  .qi-li {
    grid-template-columns: 92px auto 1fr;
  }
}
</style>
