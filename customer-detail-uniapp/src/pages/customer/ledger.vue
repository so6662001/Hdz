<template>
  <view>
    <view class="stick"><ChipTabs :items="RANGES" :value="range" fit @change="setRange" /></view>

    <LoadState v-if="!d" :error="error" @retry="load" />
    <block v-else>
      <view class="card">
        <view class="led-eq">
          <view class="led-eq-c">
            <text class="lv-k">期初余额</text><text class="led-eq-v num">{{ fmt.yuan(d.open) }}</text>
          </view>
          <text class="led-op">+</text>
          <view class="led-eq-c">
            <text class="lv-k">本期应收</text><text class="led-eq-v num">{{ fmt.yuan(d.debit) }}</text>
          </view>
          <text class="led-op">−</text>
          <view class="led-eq-c">
            <text class="lv-k">本期收款</text><text class="led-eq-v num c-ok">{{ fmt.yuan(d.credit) }}</text>
          </view>
        </view>
        <view class="led-end">
          <text class="lv-k">期末余额（应收总额）</text><text class="led-end-v num">{{ fmt.yuan(d.close) }}</text>
        </view>
        <view class="m">{{ d.from }} ~ {{ d.to }} · 共 {{ d.total }} 笔。余额为正表示客户欠我方，为负表示有预收。</view>
      </view>

      <block v-if="d.total">
        <view v-for="g in d.groups" :key="g.key">
          <view class="grp-h">
            <text class="grp-t">{{ fmt.month(g.key) }}</text>
            <text class="grp-s num">{{ groupSum(g) }}</text>
          </view>
          <view class="card rows">
            <view v-for="(e, i) in g.rows" :key="e.no + i" class="led-i" :class="{ sep: i }">
              <view class="led-c">
                <view class="led-t"
                  ><text>{{ e.kind }}</text
                  ><text class="m num">{{ e.no }}</text></view
                >
                <view class="m ell"
                  ><text class="num">{{ fmt.md(e.day) }}</text> · {{ e.memo }}</view
                >
              </view>
              <view class="led-v">
                <text class="led-amt num" :class="{ 'c-ok': !e.debit }">
                  {{ e.debit ? '+' + fmt.yuan(e.debit) : '−' + fmt.yuan(e.credit) }}
                </text>
                <text class="led-bal num">余额 {{ fmt.yuan(e.balance) }}</text>
              </view>
            </view>
          </view>
        </view>
      </block>
      <view v-else class="card"><EmptyBlock text="这段时间没有往来记录" icon="book" /></view>

      <view v-if="d.rest > 0" class="btn block ghost out" hover-class="hv-dim" @tap="more">
        再显示 {{ STEP }} 笔（还有 {{ d.rest }} 笔）
      </view>
      <view class="btn block ghost out" hover-class="hv-dim" @tap="statement">
        <AppIcon name="share" :size="15" color="tx2" /><text>生成对账单发给客户财务</text>
      </view>
    </block>
    <view class="pg-end" />
  </view>
</template>

<script setup>
/* 客户往来账：期初 + 本期应收 − 本期收款 = 期末，下面按月列出每一笔 */
import { ref } from 'vue'
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import AppIcon from '@/components/AppIcon.vue'
import ChipTabs from '@/components/ChipTabs.vue'
import LoadState from '@/components/LoadState.vue'
import EmptyBlock from '@/components/EmptyBlock.vue'
import { getLedger } from '@/api/customer'
import { store } from '@/store/detail'
import { useLoad } from '@/composables/useLoad'
import { fmt } from '@/utils/format'
import { toast, usePageCustomer } from '@/utils/nav'

const STEP = 30
const RANGES = [
  { id: 'd30', name: '近30天' },
  { id: 'd90', name: '近3月' },
  { id: 'd180', name: '近半年' },
  { id: 'd365', name: '近1年' },
]
const range = ref('d30')
const limit = ref(STEP)
const { data: d, error, load } = useLoad(() => getLedger(store.id, range.value, limit.value), { immediate: false })

const groupSum = (g) =>
  [g.debit ? '应收 ' + fmt.wan(g.debit) : '', g.credit ? '收款 ' + fmt.wan(g.credit) : ''].filter(Boolean).join(' · ')

function setRange(id) {
  range.value = id
  limit.value = STEP
  load()
}
function more() {
  limit.value += STEP
  load()
}
// 生成对账单要后端出文件、再走企微发送，这两步都还没有接口
const statement = () => toast('生成对账单还没有接入（对方财务：' + d.value.finance + '）')

onLoad((query) => {
  usePageCustomer(query)
  load()
})
onPullDownRefresh(() => load().then(() => uni.stopPullDownRefresh()))
</script>

<style>
.led-eq {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}
.led-eq-c {
  flex: 1;
  min-width: 0;
}
.led-eq-v {
  display: block;
  font-size: 15px;
  font-weight: 600;
}
.led-op {
  color: var(--tx4);
  font-size: 16px;
  padding-bottom: 1px;
}
.led-end {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin: 14px 0 8px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.led-end-v {
  font-size: 24px;
  font-weight: 600;
}
.led-i {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 11px 0;
}
.led-i.sep {
  border-top: 1px solid var(--line);
}
.led-c {
  flex: 1;
  min-width: 0;
}
.led-t {
  font-size: 14px;
  font-weight: 500;
  display: flex;
  gap: 6px;
  align-items: baseline;
}
.led-v {
  text-align: right;
  flex: none;
}
.led-amt {
  display: block;
  font-size: 15px;
  font-weight: 500;
}
.led-bal {
  font-size: 11px;
  color: var(--tx3);
}
</style>
