<template>
  <view>
    <LoadState v-if="!d" :error="error" @retry="load" />
    <block v-else>
      <view class="stick"><ChipTabs :items="d.filters" :value="status" @change="setStatus" /></view>
      <view class="sumline">
        近 {{ d.days }} 天 {{ d.total }} 次询价，已有结果的 {{ d.closed }} 次里成交
        <text class="b c-tx">{{ d.done }}</text> 次（{{ Math.round(d.rate * 100) }}%）
      </view>
      <block v-if="d.list.length">
        <view
          v-for="q in d.list"
          :key="q.id"
          class="card qt"
          hover-class="hv-dim"
          @tap="sheets.open('quote', { id: q.id })"
        >
          <view class="qt-h">
            <text class="qt-id num">{{ q.id }}</text>
            <text class="tag" :class="QUOTE_TONE[q.status]">{{ q.status }}</text>
            <view class="sp" />
            <text class="m num">{{ fmt.md(q.day) }} {{ q.time }}</text>
          </view>
          <!-- 每个货品直接带价差：成交了看成交价，没成交看报价，还没报看客户期望价 -->
          <view class="qt-items">
            <view v-for="(i, n) in q.items" :key="n" class="qt-li">
              <view class="qt-c">
                <text class="qt-t">{{ i.name }}</text>
                <view class="m"
                  >{{ i.mat }} · <text class="num">{{ fmt.tonsAuto(i.tons) }}</text> 吨</view
                >
              </view>
              <view class="qt-p">
                <block v-if="i.show">
                  <view class="qt-v"
                    ><text class="qt-k">{{ i.show.label }}</text
                    ><text class="num">{{ fmt.num(i.show.price, 0) }}</text></view
                  >
                  <text class="qt-d" :class="'pd-' + diffTone(i.show.diff)">{{ diffText(i.show.diff) }}</text>
                </block>
                <text v-else class="qt-wait">待报价</text>
              </view>
            </view>
          </view>
          <view v-if="q.note" class="qt-n">{{ q.note }}</view>
          <view class="qt-f">
            <text class="m ell">{{ q.src }} · {{ q.who }} · 报价人 {{ q.by }}</text>
            <view class="sp" />
            <text v-if="q.amount" class="qt-amt num">{{ fmt.wan(q.amount) }}</text>
            <AppIcon name="right" :size="13" color="tx4" />
          </view>
        </view>
      </block>
      <view v-else class="card"><EmptyBlock text="这个状态下没有询价" icon="quote" /></view>
    </block>
    <view class="pg-end" />
    <SheetHost />
  </view>
</template>

<script setup>
/* 询报价记录：按状态筛选，点一条看每个货品的挂牌价、报价、成交价和下次报价参考 */
import { ref } from 'vue'
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import ChipTabs from '@/components/ChipTabs.vue'
import LoadState from '@/components/LoadState.vue'
import EmptyBlock from '@/components/EmptyBlock.vue'
import SheetHost from '@/components/SheetHost.vue'
import { getInquiries } from '@/api/customer'
import { store } from '@/store/detail'
import { useSheetHost } from '@/composables/useSheets'
import { useLoad } from '@/composables/useLoad'
import { fmt, QUOTE_TONE, diffTone, diffText } from '@/utils/format'
import { usePageCustomer } from '@/utils/nav'

const sheets = useSheetHost()
const status = ref('all')
const { data: d, error, load } = useLoad(() => getInquiries(store.id, status.value), { immediate: false })
function setStatus(id) {
  status.value = id
  load()
}

onLoad((query) => {
  usePageCustomer(query)
  load()
})
onPullDownRefresh(() => load().then(() => uni.stopPullDownRefresh()))
</script>

<style>
.qt {
  margin-top: 8px;
}
.qt-h {
  display: flex;
  align-items: center;
  gap: 8px;
}
.qt-id {
  font-size: 15px;
  font-weight: 500;
}
.qt-items {
  margin-top: 10px;
  border-top: 1px solid var(--line);
}
.qt-li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px solid var(--line);
}
.qt-c {
  flex: 1;
  min-width: 0;
}
.qt-t {
  display: block;
  font-size: 14px;
  font-weight: 500;
}
.qt-p {
  text-align: right;
  flex: none;
}
.qt-v {
  font-size: 15px;
  font-weight: 600;
}
.qt-k {
  font-size: 11px;
  font-weight: 400;
  color: var(--tx3);
  margin-right: 4px;
}
.qt-d {
  font-size: 11px;
  color: var(--tx3);
}
.qt-wait {
  font-size: 13px;
  color: var(--tx3);
}
.qt-n {
  font-size: 13px;
  color: var(--tx2);
  margin-top: 10px;
  line-height: 1.6;
}
.qt-f {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
}
.qt-amt {
  font-size: 14px;
  font-weight: 600;
}
</style>
