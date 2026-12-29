<template>
  <LoadState v-if="!v" :error="store.value.error" @retry="reload" />
  <view v-else>
    <!-- 时间范围：下面「经营表现、采购趋势、常买货品」跟着它变 -->
    <view id="sec-range" class="card rangebar">
      <SegTabs :items="RANGES" :value="store.range" @change="setRange" />
      <view class="daterange" hover-class="hv-dim" @tap="customRange">
        <AppIcon name="cal" :size="14" color="tx3" />
        <text class="daterange-d num">{{ v.range.from }} ~ {{ v.range.to }}</text>
        <text class="daterange-n">共 {{ v.range.days }} 天</text>
        <AppIcon name="down" :size="14" color="tx3" />
      </view>
      <view v-if="v.thin" class="range-tip">
        <view class="range-tip-ic"><AppIcon name="info" :size="14" color="warnA" /></view>
        <view class="range-tip-t"><MarkText :text="v.thin" strong="num" /></view>
        <view class="btn sm range-tip-btn" hover-class="hv-dim" @tap="setRange('m6')">看近6月</view>
      </view>
      <view class="prof">
        <text
          >行业<text class="prof-v">{{ v.profile.industry }}</text></text
        >
        <text
          >区域<text class="prof-v">{{ v.profile.region }}</text></text
        >
        <text
          >归属销售<text class="prof-v">{{ v.profile.owner }}</text></text
        >
      </view>
    </view>

    <!-- 分区导航：平时跟在时间范围后面，滚过去以后吸在页签下方，并多出一个「当前时间范围」 -->
    <view id="anchors" class="anchors">
      <scroll-view
        class="anchors-sv"
        scroll-x
        scroll-with-animation
        :show-scrollbar="false"
        :scroll-into-view="intoView"
      >
        <view class="anchors-in">
          <view v-if="stuck" class="an rg" @tap="scrollTo('sec-range')">
            <AppIcon name="cal" :size="13" color="tx" /><text>{{ v.range.name }}</text>
          </view>
          <view
            v-for="a in ANCHORS"
            :id="'an-' + a.id"
            :key="a.id"
            class="an"
            :class="{ on: a.id === curSec }"
            @tap="scrollTo(a.id)"
          >
            {{ a.name }}
          </view>
          <view class="an-end" />
        </view>
      </scroll-view>
    </view>

    <view id="sec-metric" class="card spy first">
      <view class="ch">
        <view class="ch-main">
          <text class="ch-t">经营表现</text>
          <view class="ch-s">{{ v.range.name }} · {{ v.range.from }} ~ {{ v.range.to }}</view>
        </view>
        <text v-if="m.verdict" class="tag lg" :class="m.verdict.tone">{{ m.verdict.text }}</text>
      </view>
      <block v-if="m.has">
        <view class="mt-top">
          <view>
            <text class="lv-k">采购量</text>
            <text class="mt-big num">{{ fmt.tons(m.tons, m.tons >= 100 ? 1 : 3) }}<text class="unit">吨</text></text>
            <text v-if="m.tonsDelta != null" class="delta" :class="m.tonsDelta >= 0 ? 'up' : 'dn'">{{
              delta(m.tonsDelta)
            }}</text>
          </view>
          <view class="mt-c">
            <text class="lv-k">业务净利</text>
            <text class="mt-big num" :class="{ 'c-bad': m.profit < 0 }">{{ fmt.wan(m.profit) }}</text>
            <text v-if="m.profitDelta != null" class="delta" :class="m.profitDelta >= 0 ? 'up' : 'dn'">{{
              delta(m.profitDelta)
            }}</text>
          </view>
        </view>
        <view class="mt-row">
          <view>
            <text class="lv-k">单吨净利</text>
            <text class="mt-v num" :class="{ 'c-bad': m.ppt < 0 }"
              >{{ fmt.ppt(m.ppt) }}<text class="unit">元</text></text
            >
            <image v-if="spark" class="spark" :src="spark" />
          </view>
          <view class="mt-c2">
            <text class="lv-k">采购间隔</text>
            <text class="mt-v num"
              >{{ m.gap == null ? '—' : m.gap }}<text v-if="m.gap != null" class="unit">天</text></text
            >
            <text class="mt-e">{{ m.days }} 个采购日</text>
          </view>
          <view class="mt-c2">
            <text class="lv-k">平均账期</text>
            <text class="mt-v num">{{ m.term }}<text class="unit">天</text></text>
            <text class="mt-e">{{ m.orders }} 单</text>
          </view>
        </view>
      </block>
      <EmptyBlock v-else :text="v.range.name + '没有采购记录，换个时间范围看看'" icon="bars" />
    </view>

    <view id="sec-score" class="card spy">
      <view class="ch">
        <view class="ch-main">
          <text class="ch-t">AI 评分</text>
          <view class="ch-s">每天凌晨按近 12 个月数据更新，不随上面的时间范围变化</view>
        </view>
      </view>
      <view class="sc">
        <view class="sc-i r top">
          <text class="lv-k">潜力分</text>
          <text class="sc-v num">{{ v.score.potential.toFixed(2) }}<text class="unit">/ 10</text></text>
          <view class="bar sc-bar"><view class="bar-i" :style="{ width: v.score.potential * 10 + '%' }" /></view>
          <text class="sc-e">{{ v.score.potentialNote }}</text>
        </view>
        <view class="sc-i l top">
          <text class="lv-k">流失分</text>
          <text class="sc-v num c-bad">{{ v.score.churn }}<text class="unit">/ 100</text></text>
          <view class="bar sc-bar"><view class="bar-i bad" :style="{ width: v.score.churn + '%' }" /></view>
          <text class="sc-e c-bad">{{ v.score.churnNote }}</text>
        </view>
        <view class="sc-i r btm">
          <text class="lv-k">复购信号</text>
          <view class="sc-tag"
            ><text class="tag lg bad">{{ v.score.signal }}</text></view
          >
          <text class="sc-e">{{ v.score.signalNote }}</text>
        </view>
        <view class="sc-i l btm">
          <text class="lv-k">复购概率</text>
          <text class="sc-v num">{{ Math.round(v.score.repurchase * 100) }}<text class="unit">%</text></text>
          <view class="bar sc-bar"><view class="bar-i warn" :style="{ width: v.score.repurchase * 100 + '%' }" /></view>
          <text class="sc-e">{{ v.score.repurchaseNote }}</text>
        </view>
      </view>
    </view>

    <view id="sec-trend" class="card spy">
      <view class="ch">
        <view class="ch-main">
          <text class="ch-t">采购趋势</text>
          <view class="ch-s">{{ v.range.name }} · {{ v.range.unit }}</view>
        </view>
        <view class="legend">
          <view class="legend-i"><view class="lg-bar" /><text>采购吨</text></view>
          <view class="legend-i"><view class="lg-ln" /><text>采购额(万)</text></view>
        </view>
      </view>
      <block v-if="m.has">
        <view v-if="v.trend.lead" class="lead"><MarkText :text="v.trend.lead" strong="num lead-b" /></view>
        <view class="axis-u"><text>吨</text><text>万</text></view>
        <ComboChart :labels="chart.labels" :tips="chart.tips" :bar="chart.bar" :line="chart.line" :rows="tipRows" />
      </block>
      <EmptyBlock v-else :text="v.range.name + '没有采购记录'" icon="bars" />
    </view>

    <view id="sec-spec" class="card spy">
      <view class="ch">
        <view class="ch-main">
          <text class="ch-t">规格洞察 · 带什么货去谈</text>
          <view class="ch-s">近 12 个月共 {{ v.specs.count }} 个规格（品类 · 规格 · 材质）</view>
        </view>
      </view>
      <SegTabs :items="specTabs" :value="store.specTab" @change="(id) => (store.specTab = id)" />
      <view class="hint">{{ specCur.desc }}</view>
      <view class="specs">
        <view
          v-for="(h, i) in specCur.list"
          :key="h.key"
          class="spec"
          :class="{ last: i === specCur.list.length - 1 }"
          hover-class="hv-dim"
          @tap="sheets.open('spec', { key: h.key, name: h.name })"
        >
          <text class="rk" :class="{ top: i < 3 }">{{ i + 1 }}</text>
          <view class="spec-c">
            <view>
              <text class="spec-t">{{ h.name }}</text><text class="sm-sub">{{ h.sub }}</text>
            </view>
            <view v-if="store.specTab === 'freq'" class="spec-p">
              买过 <text class="spec-b">{{ h.buys }}</text> 回 · 约 {{ h.cycle }} 天一回 · {{ fmt.tons(h.tons) }} 吨
            </view>
            <view v-else-if="store.specTab === 'vol'" class="spec-p">
              <text class="spec-b">{{ fmt.tons(h.tons) }}</text> 吨 · 占吨 {{ fmt.pct(h.share) }} · 单吨净利
              <text :class="{ 'c-bad': h.ppt < 0 }">{{ fmt.ppt(h.ppt) }}</text> 元
            </view>
            <view v-else class="spec-p">
              <text v-if="h.over > 0" class="spec-b c-bad">已超期 {{ h.over }} 天</text>
              <text v-else class="spec-b c-ok">约 {{ -h.over }} 天后</text>
              · 上次 {{ h.last }} · 约 {{ h.cycle }} 天一回
            </view>
          </view>
          <view class="spec-go"><AppIcon name="right" :size="14" color="tx4" /></view>
        </view>
        <EmptyBlock v-if="!specCur.list.length" text="暂时没有到采购期的规格" />
      </view>
      <RuleFold title="这三栏是怎么算的">
        常采购按去重下单日数排（同一天开几张单算一回买）；用量大按吨排；即将采购 = 上次采购日 +
        该规格自己的采购周期。静默超过 2 个周期的算法失准、不进队列。点任意规格可看构成它的成交单据。
      </RuleFold>
    </view>

    <view id="sec-last" class="card spy">
      <view class="ch">
        <view class="ch-main">
          <text class="ch-t">最近一次采购清单</text>
          <view class="ch-s">{{ lp.day }} · {{ lp.orders }} 张单 · {{ lp.lines.length }} 个规格</view>
          <view class="ch-s ch-s2"
            >{{ fmt.tons(lp.tons) }} 吨 · {{ fmt.wan(lp.amount) }} · 单吨净利 {{ fmt.ppt(lp.ppt) }} 元</view
          >
        </view>
        <view
          class="btn sm"
          hover-class="hv-dim"
          @tap="sheets.open('orderList', { title: '当天全部单据', from: lp.day, to: lp.day })"
        >
          当天全部单据
        </view>
      </view>
      <NoteBox v-if="lp.firstCount" tone="warn">
        这次有 <text class="b c-tx">{{ lp.firstCount }}</text>
        个规格是第一次买：可能是试单或从别家转过来的货，值得当面问清用途与后续用量。
      </NoteBox>
      <view class="px-sum">
        <AppIcon name="tag" :size="13" color="warnA" />
        <view class="px-sum-t">
          <text v-if="lp.avgDiff === 0">成交价平均与挂牌价持平</text>
          <text v-else>
            成交价平均{{ lp.avgDiff < 0 ? '低于' : '高于' }}挂牌
            <text class="px-sum-b num">{{ Math.abs(lp.avgDiff) }}</text> 元/吨
          </text>
        </view>
        <text class="px-sum-e">按吨加权</text>
      </view>
      <view
        v-for="(l, i) in lp.lines"
        :key="i"
        class="lp-i"
        :class="{ sep: i, first: !i }"
        hover-class="hv-dim"
        @tap="sheets.open('order', { id: l.orderId })"
      >
        <view class="lp-h">
          <view>
            <text class="lp-t">{{ l.cat }} {{ l.spec }}</text
            ><text class="sm-sub">{{ l.mat }}</text>
          </view>
          <text v-if="l.first" class="tag warn">首次采购</text>
          <text v-else class="tag mute">常买 · 约 {{ l.cycle }} 天一回</text>
        </view>
        <PriceStrip :cells="priceCells(l)" />
        <view class="px-ref">
          今日挂牌 <text class="px-ref-b num">{{ fmt.num(l.todayList, 0) }}</text>，按这次价差折算
          <text class="px-ref-b num">{{ fmt.num(l.refPrice, 0) }}</text>
        </view>
        <view class="lp-g">
          <view
            ><text class="lv-k">销量</text><text class="lp-v num">{{ fmt.tons(l.tons) }}吨</text></view
          >
          <view
            ><text class="lv-k">金额</text><text class="lp-v num">{{ fmt.wan(l.amount) }}</text></view
          >
          <view>
            <text class="lv-k">单吨净利</text
            ><text class="lp-v num" :class="{ 'c-bad': l.ppt < 0 }">{{ fmt.ppt(l.ppt) }}元</text>
          </view>
          <view
            ><text class="lv-k">结算</text><text class="lp-v">{{ l.settle }}</text></view
          >
        </view>
        <view class="lp-f">
          <text class="m num">{{ l.orderId }}</text><AppIcon name="right" :size="13" color="tx4" />
        </view>
      </view>
      <RuleFold title="价差怎么看">
        价格单位都是元/吨。价差 = 实际成交价 − 开单当天的挂牌价，负数表示比挂牌低了多少。「按这次价差折算」=
        今天的挂牌价 +
        这次的价差，是照上次让价幅度算出来的数，不是系统建议价；报价前还要看询报价记录里客户的期望价和友商报价。
      </RuleFold>
    </view>

    <view id="sec-goods" class="card spy">
      <view class="ch">
        <view class="ch-main">
          <text class="ch-t">常买货品 · 权重与采购周期</text>
          <view v-if="g && g.count" class="ch-s">
            {{ g.rangeName }} · {{ g.count }} 个{{ g.dimName }} · {{ fmt.tons(g.tons, g.tons >= 100 ? 1 : 3) }} 吨 ·
            {{ fmt.wan(g.amount) }} · {{ g.orders }} 单
          </view>
          <view v-else-if="g" class="ch-s">{{ g.rangeName }}没有采购记录</view>
        </view>
      </view>
      <LoadState v-if="!g" :error="store.goods.error" @retry="loadGoods" />
      <block v-else>
        <SegTabs :items="g.dims" :value="store.dim" @change="setDim" />
        <block v-if="g.rows.length">
          <view class="pts">
            <view v-for="(p, i) in g.points" :key="i" class="pt" :class="{ sep: i }">
              <view class="pt-dot" :class="p.tone" />
              <MarkText :text="p.text" :strong="p.tone === 'bad' ? 'pt-n' : ''" />
            </view>
          </view>
          <view class="gds">
            <view v-for="(r, i) in goodsShown" :key="r.key" class="gd" :class="{ last: i === goodsShown.length - 1 }">
              <view class="gd-h">
                <text class="rk" :class="{ top: i < 3 }">{{ i + 1 }}</text>
                <view class="gd-name">
                  <text class="gd-t">{{ r.name }}</text><text v-if="r.sub" class="sm-sub">{{ r.sub }}</text>
                </view>
                <text v-if="r.over == null" class="m">—</text>
                <text v-else-if="r.over > 0" class="tag bad">已超期 {{ r.over }} 天</text>
                <text v-else class="tag ok">约 {{ -r.over }} 天后</text>
              </view>
              <view class="gd-w">
                <view class="gd-c">
                  <text class="lv-k"
                    >销售额 <text class="gd-pct">{{ fmt.pct(r.wAmount) }}</text></text
                  >
                  <text class="gd-v num">{{ fmt.wan(r.amount) }}</text>
                  <view class="bar gd-bar"
                    ><view class="bar-i" :style="{ width: (r.wAmount * 100).toFixed(1) + '%' }"
                  /></view>
                </view>
                <view class="gd-c">
                  <text class="lv-k"
                    >销量 <text class="gd-pct">{{ fmt.pct(r.wTons) }}</text></text
                  >
                  <text class="gd-v num">{{ fmt.tons(r.tons) }}<text class="gd-u">吨</text></text>
                  <view class="bar gd-bar"
                    ><view class="bar-i lt" :style="{ width: (r.wTons * 100).toFixed(1) + '%' }"
                  /></view>
                </view>
                <view class="gd-c">
                  <text class="lv-k">单吨净利</text>
                  <text class="gd-v num" :class="{ 'c-bad': r.ppt < 0 }"
                    >{{ fmt.ppt(r.ppt) }}<text class="gd-u">元</text></text
                  >
                </view>
              </view>
              <view class="gd-f">
                <text
                  >{{ r.cycle ? '约 ' + r.cycle + ' 天一回' : '只买过一次' }} · {{ r.cnt }} 次 · 上次
                  {{ fmt.md(r.last) }}</text
                >
                <view class="gd-a">
                  <view
                    v-if="g.dim !== 'spec'"
                    class="lnk gd-lnk"
                    @tap="sheets.open('drill', { key: r.key, name: r.name, by: 'spec' })"
                  >
                    <text>规格</text><AppIcon name="right" :size="12" color="brand" />
                  </view>
                  <view class="lnk gd-lnk" @tap="sheets.open('drill', { key: r.key, name: r.name, by: 'deal' })">
                    <text>明细</text><AppIcon name="right" :size="12" color="brand" />
                  </view>
                </view>
              </view>
            </view>
          </view>
          <view v-if="g.rows.length > 5" class="btn block ghost" hover-class="hv-dim" @tap="toggleAll">
            <text>{{ store.dimAll ? '收起' : '展开全部 ' + g.rows.length + ' 个' + g.dimName }}</text>
            <AppIcon name="down" :size="14" color="tx2" :flip="store.dimAll" />
          </view>
          <RuleFold title="权重和周期是怎么算的">
            额权重 = 该{{ g.dimName }}销售额 ÷ 客户总销售额；重量权重同理按吨数。采购周期 = 该{{ g.dimName }}（末次 −
            首次）÷（去重下单日数 − 1），同一天多单只算一次采购；只买过一次的不推算周期。周期按近 12
            个月全部记录推算，不随时间范围变化。
          </RuleFold>
        </block>
        <EmptyBlock v-else text="换个时间范围看看" icon="bars" />
      </block>
    </view>

    <view id="sec-task" class="card spy">
      <view class="ch">
        <view class="ch-main"
          ><text class="ch-t">该客户跟进任务</text><text class="cnt">{{ v.tasks.length }}</text></view
        >
      </view>
      <TaskRow
        v-for="(t, i) in v.tasks"
        :key="t.id"
        :task="t"
        :first="!i"
        :flush="!i"
        :last="i === v.tasks.length - 1"
      />
      <EmptyBlock v-if="!v.tasks.length" text="任务都处理完了" icon="todo" />
    </view>

    <view id="sec-hist" class="card spy">
      <view class="ch">
        <view class="ch-main"
          ><text class="ch-t">跟进历史</text><text class="cnt">{{ v.follows.total }}</text></view
        >
        <view class="btn sm" hover-class="hv-dim" @tap="openFollow()">
          <AppIcon name="plus" :size="13" color="tx" /><text>记一笔跟进</text>
        </view>
      </view>
      <block v-if="v.follows.list.length">
        <view v-for="(f, i) in v.follows.list" :key="f.id" class="mini">
          <view v-if="i < v.follows.list.length - 1" class="mini-ln" />
          <view class="mini-dot" :class="{ on: !i }" />
          <view class="mini-c">
            <view class="mini-h">
              <text class="mini-d">{{ fmt.md(f.day) }}</text>
              <view class="way"
                ><AppIcon :name="wayIcon(f.way)" :size="12" color="tx2" /><text>{{ f.way }}</text></view
              >
              <text class="m">{{ f.by }}</text>
              <text v-if="f.result" class="tag" :class="resultTone(f.result)">{{ f.result }}</text>
            </view>
            <view class="mini-p">{{ f.text }}</view>
          </view>
        </view>
        <view class="btn block ghost" hover-class="hv-dim" @tap="toTimeline">
          <text>查看完整跟进时间轴</text><AppIcon name="right" :size="14" color="tx2" />
        </view>
      </block>
      <view v-else class="hint">
        还没有跟进记录。客户来电、路过顺访这类沟通也建议随手记一笔，接手的同事才知道谈到哪了。
      </view>
    </view>

    <view id="sec-ai" class="spy"><AiCard :basis="v.aiBasis" /></view>
  </view>
</template>

<script setup>
/* 企业价值页签：时间范围 → 经营表现 → AI 评分 → 采购趋势 → 规格洞察 → 最近采购 → 常买货品 → 任务 → 跟进历史 → AI 诊断。
 * 页面上的数都来自接口（GET /customers/:id/value 和 /value/goods），这里不做业务计算。 */
import { computed, getCurrentInstance, nextTick, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import LoadState from '@/components/LoadState.vue'
import EmptyBlock from '@/components/EmptyBlock.vue'
import NoteBox from '@/components/NoteBox.vue'
import MarkText from '@/components/MarkText.vue'
import SegTabs from '@/components/SegTabs.vue'
import RuleFold from '@/components/RuleFold.vue'
import PriceStrip from '@/components/PriceStrip.vue'
import TaskRow from '@/components/TaskRow.vue'
import ComboChart from '@/components/ComboChart.vue'
import AiCard from '../parts/AiCard.vue'
import { store, RANGES, loadValue, loadGoods, setTab } from '@/store/detail'
import { useSheets } from '@/composables/useSheets'
import { scrollToId } from '@/composables/usePageScroll'
import { fmt, diffNum, diffTone, diffWord, resultTone, wayIcon } from '@/utils/format'
import { sparkline } from '@/utils/chart'
import { openFollow } from '@/utils/nav'

defineOptions({ options: { virtualHost: true } })

const ANCHORS = [
  { id: 'sec-metric', name: '经营表现' },
  { id: 'sec-score', name: 'AI 评分' },
  { id: 'sec-trend', name: '采购趋势' },
  { id: 'sec-spec', name: '规格洞察' },
  { id: 'sec-last', name: '最近采购' },
  { id: 'sec-goods', name: '常买货品' },
  { id: 'sec-task', name: '跟进任务' },
  { id: 'sec-hist', name: '跟进历史' },
  { id: 'sec-ai', name: 'AI 诊断' },
]
// 分区导航自己的高度：吸顶后会盖住一截，滚到某个分区时要多让出来
const ANCHORS_H = 48

const { proxy } = getCurrentInstance()
const sheets = useSheets()
const v = computed(() => store.value.data)
const g = computed(() => store.goods.data)
const m = computed(() => v.value.metric)
const lp = computed(() => v.value.lastPurchase)

const reload = () => Promise.all([loadValue(), loadGoods()])

/* ---------- 时间范围 ---------- */
function setRange(id) {
  if (id === 'c') return customRange()
  store.range = id
  reload()
}
function customRange() {
  const r = v.value.range
  sheets.open('range', {
    title: '自定义时间范围',
    from: r.from,
    to: r.to,
    min: v.value.bounds.min,
    max: v.value.bounds.max,
    done(c) {
      store.custom = c
      store.range = 'c'
      reload()
    },
  })
}

/* ---------- 经营表现 / 趋势 ---------- */
const delta = (d) => '较上期 ' + (d >= 0 ? '+' : '−') + Math.abs(d * 100).toFixed(0) + '%'
const spark = computed(() => sparkline(m.value.pptSeries))
const chart = computed(() => {
  const ps = v.value.trend.points
  return {
    labels: ps.map((k) => k.label),
    tips: ps.map((k) => k.tip),
    bar: ps.map((k) => k.tons),
    line: ps.map((k) => k.amount / 1e4),
  }
})
function tipRows(i) {
  const k = v.value.trend.points[i]
  return [
    { name: '采购吨', value: fmt.tons(k.tons) + ' 吨', sw: 'bar' },
    { name: '采购额', value: (k.amount / 1e4).toFixed(2) + ' 万', sw: 'ln' },
    { name: '单吨净利', value: k.ppt == null ? '—' : fmt.ppt(k.ppt) + ' 元', sw: '' },
  ]
}

/* ---------- 规格洞察 / 最近采购 ---------- */
const specTabs = computed(() => v.value.specs.tabs.map((t) => ({ id: t.id, name: t.name, n: t.list.length })))
const specCur = computed(() => v.value.specs.tabs.find((t) => t.id === store.specTab) || v.value.specs.tabs[0])
const priceCells = (l) => [
  { k: '实际成交价', v: fmt.num(l.price, 0) },
  { k: '当日挂牌价', v: fmt.num(l.list, 0) },
  { k: '价差', v: diffNum(l.diff), sub: diffWord(l.diff), tone: diffTone(l.diff) },
]

/* ---------- 常买货品 ---------- */
const goodsShown = computed(() => (store.dimAll ? g.value.rows : g.value.rows.slice(0, 5)))
function setDim(id) {
  store.dim = id
  store.dimAll = false
  loadGoods()
}
function toggleAll() {
  store.dimAll = !store.dimAll
  if (!store.dimAll) nextTick(() => scrollTo('sec-goods'))
}

function toTimeline() {
  store.tl = 'follow'
  setTab('timeline', 'sec-tl')
}

/* ---------- 分区导航 ---------- */
const stuck = ref(false)
const curSec = ref(ANCHORS[0].id)
// 横向滚动条跟着当前分区走：把它前一个露出来，当前项大致在中间。
// 等这一轮渲染完再改，否则「当前时间范围」那一项刚插进来，滚动位置会按旧布局算
const intoView = ref('')
watch(curSec, (id) => {
  const i = ANCHORS.findIndex((a) => a.id === id)
  nextTick(() => (intoView.value = 'an-' + ANCHORS[Math.max(0, i - 1)].id))
})
function scrollTo(id) {
  return scrollToId(proxy, id, store.stickTop + (id === 'sec-range' ? 8 : ANCHORS_H))
}
function spy() {
  if (!v.value) return
  uni
    .createSelectorQuery()
    .in(proxy)
    .select('#anchors')
    .boundingClientRect()
    .selectAll('.spy')
    .boundingClientRect()
    .selectViewport()
    .scrollOffset()
    .exec(([nav, secs, vp]) => {
      if (!nav || !secs || !secs.length) return
      stuck.value = nav.top <= store.stickTop + 0.5
      let cur = secs[0].id
      secs.forEach((s) => {
        if (s.top <= store.stickTop + ANCHORS_H + 24) cur = s.id
      })
      // 滚到底时最后一个分区可能够不到顶部，直接算它
      const winH = uni.getSystemInfoSync().windowHeight
      if (vp && vp.scrollHeight && vp.scrollTop + winH >= vp.scrollHeight - 2) cur = secs[secs.length - 1].id
      curSec.value = cur
    })
}
watch(() => store.scrollTop, spy)
// 数据到了以后：有要去的分区就滚过去
watch(
  () => [!!v.value, store.goto],
  ([ready, goto]) => {
    if (!ready || !goto || store.tab !== 'value') return
    store.goto = ''
    nextTick(() => setTimeout(() => scrollTo(goto), 60))
  },
  { immediate: true },
)
</script>

<style>
.rangebar {
  padding: 12px;
}
.daterange {
  margin-top: 10px;
  height: 24px;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 4px;
}
.daterange-d {
  font-size: 14px;
  font-weight: 500;
}
.daterange-n {
  font-size: 12px;
  color: var(--tx3);
  flex: 1;
}
.range-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 10px 10px 10px 12px;
  border-radius: var(--r2);
  background: var(--warn-l);
  color: #6b4a14;
  font-size: 12.5px;
  line-height: 1.6;
}
.range-tip-ic {
  flex: none;
  align-self: flex-start;
  margin-top: 3px;
}
.range-tip-t {
  flex: 1;
  min-width: 0;
}
.range-tip-btn {
  box-shadow: inset 0 0 0 1px rgba(178, 92, 0, 0.22);
}
.prof {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  margin-top: 10px;
  padding: 10px 4px 0;
  border-top: 1px solid var(--line);
  font-size: 12px;
  color: var(--tx3);
}
.prof-v {
  color: var(--tx2);
  margin-left: 6px;
}
.anchors {
  position: sticky;
  top: var(--stick-top);
  z-index: 4;
  padding: 10px 0 8px;
  background: linear-gradient(180deg, var(--bg) 88%, rgba(243, 244, 246, 0));
}
.anchors-sv {
  width: 100%;
  white-space: nowrap;
}
.anchors-in {
  display: flex;
  gap: 8px;
  padding: 0 12px;
}
.an {
  flex: none;
  height: 30px;
  padding: 0 12px;
  border-radius: 15px;
  background: #fff;
  font-size: 13px;
  color: var(--tx2);
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
}
.an.on {
  background: var(--tx);
  color: #fff;
  font-weight: 500;
}
.an.rg {
  gap: 4px;
  color: var(--tx);
  font-weight: 500;
  box-shadow: inset 0 0 0 1px var(--line2);
}
.an-end {
  flex: none;
  width: 4px;
  height: 1px;
}
.card.first {
  margin-top: 2px;
}
.mt-top {
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.mt-c {
  border-left: 1px solid var(--line);
  padding-left: 16px;
}
.mt-big {
  display: block;
  font-size: 26px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
}
.delta {
  font-size: 11.5px;
  font-weight: 500;
}
.delta.up {
  color: var(--ok);
}
.delta.dn {
  color: var(--bad);
}
.mt-row {
  display: grid;
  grid-template-columns: 1.25fr 1fr 1fr;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.mt-c2 {
  border-left: 1px solid var(--line);
  padding-left: 14px;
}
.mt-v {
  display: block;
  font-size: 18px;
  font-weight: 600;
}
.mt-e {
  display: block;
  font-size: 11.5px;
  color: var(--tx3);
}
.spark {
  display: block;
  width: 68px;
  height: 24px;
  margin-top: 2px;
}
.sc {
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.sc-i {
  padding: 14px 0;
  min-width: 0;
}
.sc-i.r {
  padding-right: 16px;
  box-shadow: inset -1px 0 0 var(--line);
}
.sc-i.l {
  padding-left: 16px;
}
.sc-i.top {
  padding-top: 0;
}
.sc-i.btm {
  border-top: 1px solid var(--line);
  padding-bottom: 0;
}
.sc-v {
  display: block;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.35;
}
.sc-tag {
  padding: 8px 0 9px;
}
.sc-bar {
  margin: 5px 0 7px;
}
.sc-e {
  font-size: 11.5px;
  color: var(--tx3);
}
.lead {
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--tx2);
  margin: -4px 0 12px;
}
.lead-b {
  font-size: 13.5px;
}
.axis-u {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--tx3);
  padding: 0 6px;
  margin-bottom: -2px;
}
.specs {
  margin-top: 4px;
}
.ch-s2 {
  margin-top: 0;
}
.px-sum {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--tx2);
  margin-bottom: 6px;
}
.px-sum-t {
  flex: 1;
  min-width: 0;
}
.px-sum-b {
  color: var(--warn);
  font-size: 15px;
  font-weight: 600;
}
.px-sum-e {
  flex: none;
  font-size: 11px;
  color: var(--tx3);
}
.lp-i {
  padding: 14px 0;
}
.lp-i.sep {
  border-top: 1px solid var(--line);
}
.lp-i.first {
  padding-top: 10px;
}
.lp-h {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.lp-t {
  font-size: 15px;
  font-weight: 600;
}
.px-ref {
  font-size: 12px;
  color: var(--tx3);
  margin-top: 8px;
}
.px-ref-b {
  color: var(--tx);
  font-size: 13px;
  font-weight: 600;
}
.lp-g {
  display: grid;
  grid-template-columns: 1.1fr 1fr 1.1fr 0.7fr;
  margin-top: 10px;
}
.lp-v {
  font-size: 14px;
  font-weight: 500;
}
.lp-f {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
}
.pts {
  margin: 14px 0 2px;
}
.pt {
  position: relative;
  padding-left: 14px;
  font-size: 13px;
  line-height: 1.65;
  color: var(--tx2);
}
.pt.sep {
  margin-top: 6px;
}
.pt-dot {
  position: absolute;
  left: 1px;
  top: 8px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--tx4);
}
.pt-dot.warn {
  background: var(--warn-a);
}
.pt-dot.bad {
  background: var(--bad);
}
.pt-n {
  color: var(--bad);
  font-family: var(--num);
  font-size: 14px;
}
.gds {
  margin-top: 4px;
}
.gd {
  padding: 14px 0 12px;
  border-bottom: 1px solid var(--line);
}
.gd.last {
  border-bottom: 0;
  padding-bottom: 2px;
}
.gd-h {
  display: flex;
  align-items: center;
  gap: 8px;
}
.gd-name {
  flex: 1;
  min-width: 0;
}
.gd-t {
  font-size: 15px;
  font-weight: 600;
}
.gd-w {
  display: grid;
  grid-template-columns: 1fr 1fr 0.8fr;
  gap: 14px;
  margin: 10px 0 8px 26px;
}
.gd-c {
  min-width: 0;
}
.gd-pct {
  font-family: var(--num);
  font-weight: 500;
  font-size: 11.5px;
  color: var(--tx2);
  margin-left: 2px;
}
.gd-v {
  display: block;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}
.gd-u {
  font-family: var(--font);
  font-weight: 500;
  font-size: 11.5px;
  margin-left: 1px;
  color: var(--tx2);
}
.gd-bar {
  margin-top: 5px;
  height: 3px;
}
.gd-f {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-left: 26px;
  font-size: 12px;
  color: var(--tx3);
  white-space: nowrap;
}
.gd-a {
  display: inline-flex;
  gap: 14px;
  flex: none;
}
.gd-lnk {
  height: 24px;
}
.mini {
  display: flex;
  gap: 12px;
  position: relative;
  padding-bottom: 14px;
}
.mini-ln {
  position: absolute;
  left: 3px;
  top: 10px;
  bottom: -6px;
  width: 1px;
  background: var(--line2);
}
.mini-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--tx4);
  margin-top: 7px;
  flex: none;
  position: relative;
  z-index: 1;
  box-shadow: 0 0 0 3px #fff;
}
.mini-dot.on {
  background: var(--brand);
}
.mini-c {
  flex: 1;
  min-width: 0;
}
.mini-h {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.mini-d {
  font-family: var(--num);
  font-weight: 600;
  font-size: 13.5px;
}
.mini-p {
  font-size: 13px;
  color: var(--tx2);
  margin-top: 3px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.6;
}
</style>
