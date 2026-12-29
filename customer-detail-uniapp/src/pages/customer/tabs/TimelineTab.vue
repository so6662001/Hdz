<template>
  <LoadState v-if="!d" :error="store.timeline.error" @retry="loadTimeline" />
  <view v-else>
    <!-- 概览：多久没跟进了、跟得勤不勤、下一步是什么 -->
    <view class="card">
      <view class="tls-g">
        <view>
          <text class="lv-k">最近跟进</text>
          <text class="tls-v num" :class="{ 'c-bad': o.late }">
            {{ o.gap == null ? '—' : o.gap === 0 ? '今天' : o.gap }}<text v-if="o.gap" class="unit">天前</text>
          </text>
          <text class="tls-e ell">{{ o.lastDay ? fmt.md(o.lastDay) + ' ' + o.lastWay : '还没有记录' }}</text>
        </view>
        <view class="tls-c">
          <text class="lv-k">近 90 天跟进</text>
          <text class="tls-v num">{{ o.count90 }}<text class="unit">次</text></text>
          <text class="tls-e ell">{{
            o.count90 > 1 ? '平均 ' + Math.round(90 / o.count90) + ' 天一次' : '次数偏少'
          }}</text>
        </view>
        <view class="tls-c">
          <text class="lv-k">下一步计划</text>
          <text class="tls-v num">{{ o.nextPlan ? fmt.rel(o.nextPlan.ago) : '—' }}</text>
          <text class="tls-e ell">{{ o.nextPlan ? short(o.nextPlan.text) : '没有约定下一步' }}</text>
        </view>
      </view>
      <view class="wk">
        <view class="wk-h">
          <text>近 12 周跟进覆盖</text><text class="wk-n">{{ o.covered }} / 12 周</text>
        </view>
        <view class="wk-c">
          <view v-for="w in o.weeks" :key="w.from" class="wk-i" :class="w.n > 1 ? 'n2' : w.n ? 'n1' : ''" />
        </view>
        <view class="wk-f">
          <text>{{ fmt.md(o.weeks[0].from) }}</text>
          <text :class="o.late ? 'c-bad' : 'c-ok'">
            {{ o.level }} 级客户要求每 {{ o.rule }} 天至少跟进 1 次{{
              o.late ? '，已超 ' + o.overBy + ' 天' : '，当前达标'
            }}
          </text>
          <text>本周</text>
        </view>
      </view>
    </view>

    <view v-if="d.plans.length" class="card">
      <view class="ch">
        <view class="ch-main">
          <text class="ch-t">待执行的下一步</text><text class="cnt">{{ d.plans.length }}</text>
          <view class="ch-s">来自跟进记录里约定的下次动作</view>
        </view>
      </view>
      <PlanRow
        v-for="(p, i) in d.plans"
        :key="p.fromId"
        :plan="p"
        :first="!i"
        :flush="!i"
        :last="i === d.plans.length - 1"
      />
    </view>

    <!-- 筛选条会吸顶，吸顶以后量不到它原来的位置，所以前面放一个不吸顶的定位点 -->
    <view id="sec-tl" class="tl-anchor" />
    <view class="tl-filter">
      <ChipTabs :items="d.filters" :value="store.tl" @change="setFilter" />
    </view>

    <block v-if="d.total">
      <view v-for="mo in d.months" :key="mo.key">
        <view class="tl-mh">
          <text class="tl-mt">{{ fmt.month(mo.key) }}</text>
          <text class="tl-ms"
            >{{ mo.count }} 条记录{{ store.tl === 'all' ? ' · 跟进 ' + mo.followCount + ' 次' : '' }}</text
          >
        </view>
        <view class="tl">
          <view v-for="(e, i) in mo.items" :key="i" class="tl-i" :class="nodeClass(e)">
            <view class="tl-d">
              <block v-if="!i || mo.items[i - 1].day !== e.day">
                <text class="tl-dd num">{{ fmt.dd(e.day) }}</text>
                <text class="tl-dw">{{ fmt.week(e.day) }}</text>
              </block>
            </view>
            <view class="tl-x">
              <view class="tl-ln" :class="{ first: !i }" />
              <view class="tl-node"
                ><AppIcon :name="nodeIcon(e)" :size="12" :color="strong(e) ? 'white' : 'tx3'"
              /></view>
            </view>
            <view class="tl-c">
              <FollowCard v-if="e.type === 'follow'" :f="e.follow" />

              <view v-else-if="e.type === 'task'" class="tn">
                <view class="tn-h">
                  <text class="tn-t ell">任务{{ e.phase }} · {{ e.task.type }}</text>
                  <text v-if="e.phase === '派发'" class="tag" :class="e.task.state.tone">{{ e.task.state.text }}</text>
                  <text v-else class="tag ok">已完成</text>
                  <text class="tn-tm num">{{ e.time }}</text>
                </view>
                <block v-if="e.phase === '派发'">
                  <view class="tn-p">{{ e.task.text }}</view>
                  <view class="tn-f">
                    <text class="m">{{ e.task.src }} · 截止 {{ fmt.md(e.task.due) }}</text>
                    <view
                      v-if="e.task.status !== '已完成'"
                      class="btn sm pri"
                      hover-class="hv-dim"
                      @tap="openFollow({ task: e.task.id })"
                    >
                      记录跟进
                    </view>
                  </view>
                </block>
                <view v-else class="tn-p sub">已通过跟进记录关闭</view>
              </view>

              <block v-else-if="e.type === 'trade'">
                <view v-if="e.order" class="tn" hover-class="hv-dim" @tap="sheets.open('order', { id: e.order.id })">
                  <view class="tn-h">
                    <text class="tn-t ell">下单 · {{ e.order.type }}</text>
                    <text class="tag" :class="ORDER_TONE[e.order.status]">{{ e.order.status }}</text>
                    <text v-if="e.order.lateDays" class="tag bad">超预交期 {{ e.order.lateDays }} 天</text>
                    <text v-if="e.order.overdue" class="tag bad">欠款逾期</text>
                    <text class="tn-tm num">{{ e.time }}</text>
                    <AppIcon name="right" :size="13" color="tx4" />
                  </view>
                  <view class="tn-p">
                    <text class="tn-n num">{{ fmt.tons(e.order.tons) }}</text> 吨 ·
                    <text class="tn-n num">{{ fmt.wan(e.order.amount) }}</text> · {{ e.order.settle }}
                  </view>
                  <view class="tn-p sub num">{{ e.order.id }}</view>
                </view>
                <view
                  v-else
                  class="tn"
                  hover-class="hv-dim"
                  @tap="sheets.open('orderList', { title: '当周成交', from: e.week, to: e.weekEnd })"
                >
                  <view class="tn-h">
                    <text class="tn-t ell">当周成交 {{ e.count }} 单</text>
                    <text class="tn-tm num">{{ fmt.md(e.week) }} ~ {{ fmt.md(e.weekEnd) }}</text>
                    <AppIcon name="right" :size="13" color="tx4" />
                  </view>
                  <view class="tn-p">
                    <text class="tn-n num">{{ fmt.tons(e.tons, 1) }}</text> 吨 ·
                    <text class="tn-n num">{{ fmt.wan(e.amount) }}</text>
                  </view>
                </view>
              </block>

              <block v-else-if="e.type === 'pay'">
                <view v-if="e.alert" class="tn warn">
                  <view class="tn-h">
                    <text class="tn-t ell">{{ e.title }}</text>
                    <text class="tag bad">预警</text>
                    <text class="tn-tm num">{{ e.time }}</text>
                  </view>
                  <view class="tn-p alert">{{ e.text }}</view>
                  <view class="tn-f">
                    <text class="m">系统</text>
                    <view class="btn sm" hover-class="hv-dim" @tap="open('receivable')">看应收</view>
                  </view>
                </view>
                <view v-else-if="e.pay" class="tn" hover-class="hv-dim" @tap="open('ledger')">
                  <view class="tn-h">
                    <text class="tn-t ell"
                      >{{ e.pay.kind }} <text class="num c-ok">{{ fmt.yuan(e.pay.credit) }}</text></text
                    >
                    <text class="tn-tm num">{{ e.time }}</text>
                    <AppIcon name="right" :size="13" color="tx4" />
                  </view>
                  <view class="tn-p sub">{{ e.pay.memo }}</view>
                </view>
                <view v-else class="tn" hover-class="hv-dim" @tap="open('ledger')">
                  <view class="tn-h">
                    <text class="tn-t ell">当周回款 {{ e.count }} 笔</text>
                    <text class="tn-tm num">{{ fmt.md(e.week) }} ~ {{ fmt.md(e.weekEnd) }}</text>
                    <AppIcon name="right" :size="13" color="tx4" />
                  </view>
                  <view class="tn-p"
                    ><text class="tn-n num c-ok">{{ fmt.wan(e.amount) }}</text></view
                  >
                </view>
              </block>

              <view
                v-else-if="e.type === 'quote'"
                class="tn"
                hover-class="hv-dim"
                @tap="sheets.open('quote', { id: e.quote.id })"
              >
                <view class="tn-h">
                  <text class="tn-t ell">询价 · {{ e.quote.src }}</text>
                  <text class="tag" :class="QUOTE_TONE[e.quote.status]">{{ e.quote.status }}</text>
                  <text class="tn-tm num">{{ e.time }}</text>
                  <AppIcon name="right" :size="13" color="tx4" />
                </view>
                <view class="tn-p">{{ quoteLine(e.quote) }}</view>
                <view v-if="e.quote.note" class="tn-p sub">{{ e.quote.note }}</view>
              </view>

              <view v-else-if="e.type === 'touch'" class="tn">
                <view class="tn-h">
                  <text class="tn-t ell">{{ e.touch.title }}</text>
                  <text class="tag">{{ e.touch.ch }}</text>
                  <text v-if="e.touch.state" class="tag bad">{{ e.touch.state }}</text>
                  <text class="tn-tm num">{{ e.time }}</text>
                </view>
                <view class="tn-p">{{ e.touch.text }}</view>
                <view v-if="e.touch.state" class="tn-f">
                  <text class="m">客户在等回复</text>
                  <view class="btn sm pri" hover-class="hv-dim" @tap="sheets.open('contacts', { mode: 'wecom' })"
                    >去回复</view
                  >
                </view>
              </view>

              <view v-else class="tn">
                <view class="tn-h">
                  <text class="tn-t ell">{{ e.title }}</text>
                  <text class="tn-tm num">{{ e.time }}</text>
                </view>
                <view class="tn-p">{{ e.text }}</view>
                <view class="tn-p sub">{{ e.by }}</view>
              </view>
            </view>
          </view>
        </view>
      </view>
      <view v-if="d.rest > 0" class="btn block ghost out" hover-class="hv-dim" @tap="more">
        <text>查看更早的记录（还有 {{ d.rest }} 个月）</text><AppIcon name="down" :size="14" color="tx2" />
      </view>
      <view v-else class="list-end">已显示近 12 个月的全部记录</view>
    </block>
    <view v-else class="card"><EmptyBlock text="这个分类下还没有记录" icon="clock" /></view>
  </view>
</template>

<script setup>
/* 跟进时间轴页签：把跟进、任务、交易、询报价、回款、互动、变更排在一条线上。
 * 只有跟进记录是卡片，其余事件是平铺的一两行；只强调两类节点：我方的跟进（蓝）和预警（红）。 */
import { computed, getCurrentInstance, nextTick, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import LoadState from '@/components/LoadState.vue'
import EmptyBlock from '@/components/EmptyBlock.vue'
import ChipTabs from '@/components/ChipTabs.vue'
import PlanRow from '@/components/PlanRow.vue'
import FollowCard from '@/components/FollowCard.vue'
import { store, loadTimeline } from '@/store/detail'
import { useSheets } from '@/composables/useSheets'
import { scrollToId } from '@/composables/usePageScroll'
import { fmt, ORDER_TONE, QUOTE_TONE, diffText, wayIcon } from '@/utils/format'
import { open, openFollow } from '@/utils/nav'

defineOptions({ options: { virtualHost: true } })

const ICON = { task: 'todo', trade: 'doc', quote: 'quote', pay: 'yen', touch: 'bag', change: 'swap' }
const { proxy } = getCurrentInstance()
const sheets = useSheets()
const d = computed(() => store.timeline.data)
const o = computed(() => d.value.overview)

const short = (s) => s.slice(0, 9) + (s.length > 9 ? '…' : '')
const strong = (e) => e.type === 'follow' || !!e.alert
const nodeIcon = (e) => (e.type === 'follow' ? wayIcon(e.follow.way, 'chat') : ICON[e.type])
const nodeClass = (e) => (e.type === 'follow' ? 't-follow' : e.alert ? 't-alert' : '')
function quoteLine(q) {
  const items = q.items.map((i) => i.name + ' ' + fmt.tonsAuto(i.tons) + ' 吨').join('；')
  return q.price ? items + ' · 报 ' + fmt.num(q.price, 0) + ' 元/吨（' + diffText(q.diff) + '）' : items
}

const scrollTo = (id) => scrollToId(proxy, id, store.stickTop + 8)
async function setFilter(id) {
  store.tl = id
  await loadTimeline()
  nextTick(() => scrollTo('sec-tl'))
}
function more() {
  store.tlMonths += 3
  loadTimeline()
}
// 数据到了以后：有要去的分区就滚过去
watch(
  () => [!!d.value, store.goto],
  ([ready, goto]) => {
    if (!ready || !goto || store.tab !== 'timeline') return
    store.goto = ''
    nextTick(() => setTimeout(() => scrollTo(goto), 60))
  },
  { immediate: true },
)
</script>

<style>
.tls-g {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
}
.tls-c {
  min-width: 0;
  border-left: 1px solid var(--line);
  padding-left: 14px;
}
.tls-v {
  display: block;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.35;
}
.tls-e {
  display: block;
  font-size: 11.5px;
  color: var(--tx3);
}
.wk {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.wk-h {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--tx3);
}
.wk-n {
  color: var(--tx);
  font-family: var(--num);
  font-weight: 600;
  font-size: 12.5px;
}
.wk-c {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 4px;
  margin: 8px 0 6px;
}
.wk-i {
  height: 16px;
  border-radius: 4px;
  background: var(--fill2);
}
.wk-i.n1 {
  background: #a9c0f5;
}
.wk-i.n2 {
  background: var(--brand);
}
.wk-f {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  color: var(--tx3);
  gap: 6px;
}
.tl-anchor {
  height: 4px;
}
.tl-filter {
  position: sticky;
  top: var(--stick-top);
  z-index: 4;
  padding: 10px 0 8px 12px;
  background: linear-gradient(180deg, var(--bg) 88%, rgba(243, 244, 246, 0));
}
.tl-mh {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 10px 16px 8px;
}
.tl-mt {
  font-size: 15px;
  font-weight: 600;
}
.tl-ms {
  font-size: 12px;
  color: var(--tx3);
}
.tl {
  padding: 0 12px 0 8px;
}
.tl-i {
  display: grid;
  grid-template-columns: 34px 22px 1fr;
  position: relative;
}
.tl-d {
  text-align: center;
  padding-top: 1px;
  line-height: 1.15;
}
.tl-dd {
  display: block;
  font-size: 17px;
  font-weight: 600;
}
.tl-dw {
  font-size: 10.5px;
  color: var(--tx3);
}
.tl-x {
  position: relative;
  display: flex;
  justify-content: center;
}
.tl-ln {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--line2);
}
.tl-ln.first {
  top: 6px;
}
.tl-node {
  position: relative;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  box-shadow:
    0 0 0 1px var(--line2),
    0 0 0 4px var(--bg);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 1px;
}
.t-follow .tl-node {
  background: var(--brand);
  box-shadow: 0 0 0 4px var(--bg);
  margin-top: 11px;
}
.t-alert .tl-node {
  background: var(--bad);
  box-shadow: 0 0 0 4px var(--bg);
  margin-top: 11px;
}
.tl-c {
  padding: 0 0 16px 8px;
  min-width: 0;
}
.t-follow .tl-c,
.t-alert .tl-c {
  padding-bottom: 14px;
}
/* 跟进以外的事件：不加卡片，直接排在页面底色上 */
.tn-h {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 22px;
}
.tn-t {
  font-size: 14px;
  font-weight: 500;
  min-width: 0;
}
.tn-tm {
  margin-left: auto;
  font-size: 12px;
  color: var(--tx3);
  flex: none;
  padding-left: 4px;
}
.tn-p {
  font-size: 13px;
  color: var(--tx2);
  margin-top: 3px;
  line-height: 1.6;
}
.tn-n {
  color: var(--tx);
  font-weight: 500;
}
.tn-p.sub {
  color: var(--tx3);
  font-size: 12px;
  margin-top: 1px;
}
.tn-f {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
}
.tn.warn {
  background: var(--bad-l);
  border-radius: 12px;
  padding: 10px 14px 12px;
}
.tn-p.alert {
  color: #7a2a23;
}
</style>
