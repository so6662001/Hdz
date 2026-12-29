<template>
  <LoadState v-if="!d" :error="store.basic.error" @retry="loadBasic" />
  <view v-else>
    <!-- 四个关键数：点进去看依据 -->
    <view class="card kpis">
      <view class="kpi bad r" hover-class="hv" @tap="setTab('value')">
        <view class="kl"><text>断单 / 周期</text><AppIcon name="right" :size="12" color="tx4" /></view>
        <view class="kn num">
          <text>{{ d.kpi.gapDays }}</text><text class="kn-sep">/</text><text>{{ d.kpi.cycleDays }}</text
          ><text class="kn-u">天</text>
        </view>
        <view class="kp">平时约 {{ d.kpi.cycleDays }} 天下一单</view>
      </view>
      <view class="kpi" hover-class="hv" @tap="setTab('value')">
        <view class="kl"><text>近12月量 / 毛利</text><AppIcon name="right" :size="12" color="tx4" /></view>
        <view class="kn num"
          ><text>{{ fmt.tons(d.kpi.tons12m, 1) }}</text
          ><text class="kn-u">吨</text></view
        >
        <view class="kp">
          毛利 <text class="kp-b num">{{ fmt.wan(d.kpi.profit12m) }}</text> · 单吨 {{ fmt.ppt(d.kpi.ppt12m) }} 元
        </view>
      </view>
      <view class="kpi r t" :class="d.kpi.overdueCnt ? 'bad' : ''" hover-class="hv" @tap="open('receivable')">
        <view class="kl"><text>逾期</text><AppIcon name="right" :size="12" color="tx4" /></view>
        <view v-if="d.kpi.overdueCnt" class="kn num"
          ><text>{{ d.kpi.overdueDays }}</text
          ><text class="kn-u">天</text></view
        >
        <view v-else class="kn">无</view>
        <view v-if="d.kpi.overdueCnt" class="kp">
          {{ d.kpi.overdueCnt }} 笔欠款 · <text class="kp-b num">{{ fmt.wan(d.kpi.overdueAmt) }}</text>
        </view>
        <view v-else class="kp">没有到期未回的款</view>
      </view>
      <view class="kpi t" hover-class="hv" @tap="open('receivable')">
        <view class="kl"><text>赊账比 / 账期</text><AppIcon name="right" :size="12" color="tx4" /></view>
        <view class="kn num">
          <text>{{ Math.round(d.kpi.creditShare * 100) }}</text><text class="kn-u">%</text><text class="kn-sep">/</text
          ><text>{{ d.kpi.term }}</text
          ><text class="kn-u">天</text>
        </view>
        <view class="kp">近 12 月赊账金额占比</view>
      </view>
    </view>

    <view class="card">
      <view class="ch">
        <text class="ch-t">资金与信用</text>
        <view class="lnk" @tap="open('receivable')"
          ><text>应收余额表</text><AppIcon name="right" :size="14" color="brand"
        /></view>
      </view>
      <view class="fin-top">
        <view>
          <text class="lv-k">应收总额（元）</text>
          <text class="fin-total num" :class="{ 'c-ok': d.finance.total <= 0 }">{{ fmt.yuan(d.finance.total) }}</text>
        </view>
        <text v-if="d.finance.overdueCnt" class="tag bad">逾期 {{ d.finance.overdueDays }} 天</text>
        <text v-else class="tag ok">无逾期</text>
      </view>
      <view class="fin-eq">
        <text
          >应收账款 <text class="fin-eq-b num">{{ fmt.yuan(d.finance.ar) }}</text></text
        >
        <text class="c-tx4">−</text>
        <text
          >预收账款 <text class="fin-eq-b num">{{ fmt.yuan(d.finance.pre) }}</text></text
        >
      </view>
      <view class="fin-grid">
        <view
          ><text class="lv-k">已订货金额</text><text class="fin-v num">{{ fmt.yuan(d.finance.ordered) }}</text></view
        >
        <view class="fin-c">
          <text class="lv-k">账期</text
          ><text class="fin-v num">{{ d.finance.term }}<text class="fin-u"> 天</text></text>
        </view>
        <view class="fin-c"
          ><text class="lv-k">信用额度</text><text class="fin-v num">{{ fmt.yuan(d.finance.limit) }}</text></view
        >
      </view>
      <view class="credit">
        <view class="credit-h">
          <text>剩余信用额度</text>
          <text class="credit-v num" :class="{ 'c-bad': d.finance.left < 0 }">{{ fmt.yuan(d.finance.left) }}</text>
        </view>
        <view class="bar">
          <view class="bar-i" :class="{ bad: d.finance.used > 0.8 }" :style="{ width: usedWidth }" />
        </view>
        <view class="credit-f">
          <text>已占用 {{ fmt.pct(d.finance.used) }}</text>
          <text>{{ d.finance.left < 0 ? '已超额，新单需要审批' : '额度内可直接开欠款单' }}</text>
        </view>
      </view>
    </view>

    <view class="card ent">
      <view v-for="e in entries" :key="e.id" class="ent-i" hover-class="hv" @tap="go(e.id)">
        <view class="ent-ic"><AppIcon :name="e.icon" :size="20" color="tx" /></view>
        <text class="ent-n">{{ e.name }}</text>
        <text class="ent-s" :class="{ 'c-bad': e.bad }">{{ e.sub }}</text>
      </view>
    </view>

    <view class="card">
      <view class="ch">
        <view class="ch-main">
          <text class="ch-t">近期交易</text>
          <view class="ch-s">近 30 天 {{ d.recentOrders.count }} 笔 · {{ fmt.tons(d.recentOrders.tons) }} 吨</view>
        </view>
        <view class="lnk" @tap="open('orders')"
          ><text>全部订单</text><AppIcon name="right" :size="14" color="brand"
        /></view>
      </view>
      <view v-if="d.recentOrders.list.length">
        <OrderRow
          v-for="(o, i) in d.recentOrders.list"
          :key="o.id"
          :order="o"
          :first="!i"
          :flush="!i"
          :last="i === d.recentOrders.list.length - 1"
          compact
          @open="(id) => sheets.open('order', { id })"
        />
      </view>
      <EmptyBlock v-else text="近 30 天没有订单" />
    </view>

    <view class="card">
      <SegTabs :items="subTabs" :value="store.baseTab" line @change="(v) => (store.baseTab = v)" />
      <view v-if="store.baseTab === 'todo'">
        <block v-if="d.todo.tasks.length">
          <view class="sub-h bt-first"
            >跟进任务<text class="sub-n">{{ d.todo.tasks.length }}</text></view
          >
          <TaskRow
            v-for="(t, i) in d.todo.tasks"
            :key="t.id"
            :task="t"
            :first="!i"
            :flush="!i"
            :last="!d.todo.plans.length && i === d.todo.tasks.length - 1"
          />
        </block>
        <block v-if="d.todo.plans.length">
          <view class="sub-h" :class="{ 'bt-first': !d.todo.tasks.length }"
            >约定的下一步<text class="sub-n">{{ d.todo.plans.length }}</text></view
          >
          <PlanRow
            v-for="(p, i) in d.todo.plans"
            :key="p.fromId"
            :plan="p"
            :first="!i"
            :flush="!i"
            :last="i === d.todo.plans.length - 1"
          />
        </block>
        <EmptyBlock v-if="!d.todo.tasks.length && !d.todo.plans.length" text="这个客户暂时没有待办" icon="todo" />
      </view>
      <view v-else-if="store.baseTab === 'review'">
        <view v-for="(r, i) in d.reviews" :key="r.id" class="rv" :class="{ sep: i, last: i === d.reviews.length - 1 }">
          <view class="rv-h">
            <text class="tag">{{ r.kind }}</text>
            <text class="tag" :class="r.status === '待审核' ? 'warn' : 'ok'">{{ r.status }}</text>
            <view class="sp" />
            <text class="m">{{ fmt.md(r.day) }} {{ r.time }}</text>
          </view>
          <text class="rv-t">{{ r.title }}</text>
          <text class="rv-p">{{ r.text }}</text>
          <text class="m">{{
            r.kind === '标签复核' ? '申请人 ' + r.by + ' · 审核人 ' + r.auditor : '复核人 ' + r.auditor
          }}</text>
        </view>
        <EmptyBlock v-if="!d.reviews.length" text="还没有复核记录" icon="shield" />
      </view>
      <view v-else>
        <view class="hint bt-hint">近 7 天 {{ d.touches.recent7 }} 次互动，共 {{ d.touches.list.length }} 条</view>
        <view v-for="(t, i) in d.touches.list" :key="i" class="tch" :class="{ last: i === d.touches.list.length - 1 }">
          <view class="tch-ic"><AppIcon :name="t.ch === '企微' ? 'chat' : 'bag'" :size="16" color="tx2" /></view>
          <view class="tch-c">
            <view class="tch-h">
              <text class="tch-t">{{ t.title }}</text>
              <text v-if="t.state" class="tag bad">{{ t.state }}</text>
              <view class="sp" />
              <text class="m">{{ fmt.md(t.day) }} {{ t.time }}</text>
            </view>
            <view class="tch-p">{{ t.text }}</view>
            <text class="m">{{ t.ch }}</text>
          </view>
        </view>
        <view class="btn block ghost" hover-class="hv-dim" @tap="sheets.open('contacts', { mode: 'wecom' })">
          <AppIcon name="chat" :size="15" color="tx2" /><text>打开企微回复</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
/* 基本信息页签：关键数 → 资金与信用 → 六个入口 → 近期交易 → 待办 / 复核 / 互动 */
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import LoadState from '@/components/LoadState.vue'
import EmptyBlock from '@/components/EmptyBlock.vue'
import SegTabs from '@/components/SegTabs.vue'
import OrderRow from '@/components/OrderRow.vue'
import TaskRow from '@/components/TaskRow.vue'
import PlanRow from '@/components/PlanRow.vue'
import { store, loadBasic, setTab } from '@/store/detail'
import { useSheets } from '@/composables/useSheets'
import { fmt } from '@/utils/format'
import { open } from '@/utils/nav'

defineOptions({ options: { virtualHost: true } })
const sheets = useSheets()
const d = computed(() => store.basic.data)
const usedWidth = computed(() => Math.min(100, Math.max(2, d.value.finance.used * 100)).toFixed(1) + '%')
const entries = computed(() => {
  const e = d.value.entries
  return [
    { id: 'orders', icon: 'doc', name: '销售订单', sub: '近 30 天 ' + e.orders30 + ' 笔' },
    { id: 'ledger', icon: 'book', name: '客户往来账', sub: '近 30 天 ' + e.ledger30 + ' 笔' },
    {
      id: 'receivable',
      icon: 'yen',
      name: '应收款余额表',
      sub: e.overdueCnt ? e.overdueCnt + ' 笔逾期' : '无逾期',
      bad: e.overdueCnt > 0,
    },
    { id: 'quotes', icon: 'quote', name: '询报价记录', sub: e.inquiries + ' 条 · ' + e.inquiriesPending + ' 待报价' },
    { id: 'tlFollow', icon: 'pin', name: '跟进/拜访记录', sub: e.follows + ' 条' },
    { id: 'license', icon: 'idcard', name: '关联与营业执照', sub: e.relations + ' 个关联方' },
  ]
})
const subTabs = computed(() => [
  { id: 'todo', name: '客户待办', n: d.value.todo.tasks.length + d.value.todo.plans.length },
  { id: 'review', name: '跟进/复核', n: d.value.reviews.length },
  { id: 'touch', name: '最近互动', n: d.value.touches.recent7 },
])
function go(id) {
  if (id !== 'tlFollow') return open(id)
  // 跟进/拜访记录不单独做页面：切到时间轴并只看跟进
  store.tl = 'follow'
  setTab('timeline', 'sec-tl')
}
</script>

<style>
.kpis {
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 0;
  overflow: hidden;
}
.kpi {
  padding: 14px 16px 13px;
  min-width: 0;
}
.kpi.r {
  box-shadow: inset -1px 0 0 var(--line);
}
.kpi.t {
  border-top: 1px solid var(--line);
}
.kl {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--tx2);
}
.kn {
  font-size: 26px;
  font-weight: 600;
  line-height: 1.2;
  margin-top: 6px;
  white-space: nowrap;
}
.kpi.bad .kn {
  color: var(--bad);
}
.kn-u {
  font-family: var(--font);
  font-size: 13px;
  font-weight: 500;
  margin-left: 2px;
}
.kn-sep {
  font-weight: 500;
  color: var(--tx4);
  margin: 0 4px;
  font-size: 20px;
}
.kp {
  font-size: 11.5px;
  color: var(--tx3);
  line-height: 1.5;
  margin-top: 4px;
}
.kp-b {
  color: var(--tx2);
  font-weight: 500;
}
.c-tx4 {
  color: var(--tx4);
}
.fin-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
}
.fin-total {
  display: block;
  font-size: 28px;
  font-weight: 600;
  line-height: 1.25;
}
.fin-eq {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--tx3);
  margin-top: 2px;
  flex-wrap: wrap;
}
.fin-eq-b {
  color: var(--tx2);
  font-weight: 500;
  font-size: 13px;
}
.fin-grid {
  display: grid;
  grid-template-columns: 1.1fr 0.7fr 1.1fr;
  margin-top: 14px;
  padding: 12px 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.fin-c {
  border-left: 1px solid var(--line);
  padding-left: 14px;
}
.fin-v {
  font-size: 15px;
  font-weight: 600;
}
.fin-u {
  font-family: var(--font);
  font-size: 11.5px;
  font-weight: 500;
}
.credit {
  margin-top: 12px;
}
.credit-h {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--tx3);
}
.credit-v {
  font-size: 16px;
  font-weight: 600;
  color: var(--tx);
}
.credit-f {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  color: var(--tx3);
  margin-top: 6px;
}
.ent {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 6px 4px;
}
.ent-i {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 12px 2px;
  border-radius: 10px;
}
.ent-ic {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 7px;
  background: var(--fill);
}
.ent-n {
  font-size: 13px;
  font-weight: 500;
}
.ent-s {
  font-size: 11px;
  color: var(--tx3);
  margin-top: 1px;
}
.bt-first {
  margin-top: 16px;
}
.bt-hint {
  margin: 14px 0 2px;
}
.tch {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.tch.last {
  border-bottom: 0;
}
.tch-ic {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  background: var(--fill);
}
.tch-c {
  flex: 1;
  min-width: 0;
}
.tch-h {
  display: flex;
  align-items: center;
  gap: 6px;
}
.tch-t {
  font-size: 14px;
  font-weight: 600;
}
.tch-p {
  font-size: 13px;
  color: var(--tx2);
  margin: 3px 0;
  line-height: 1.6;
}
@media (max-width: 374px) {
  .kpi {
    padding-left: 14px;
    padding-right: 12px;
  }
  .kn {
    font-size: 24px;
  }
}
</style>
