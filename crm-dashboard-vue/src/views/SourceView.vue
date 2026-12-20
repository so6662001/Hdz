<script setup>
/* 来源分析
 * 汇总：GET /sources/summary；超时未首联线索：GET /sources/late-leads（后端分页）
 * 操作：催办、导出渠道明细 */
import { computed, ref, watch } from 'vue'
import { getSourceSummary, getLateLeads, urgeLateLeads } from '@/api/source'
import { usePageData } from '@/composables/usePageData'
import { useRemoteTable } from '@/composables/useRemoteTable'
import { useDetailStore } from '@/stores/detail'
import { useMetaStore } from '@/stores/meta'
import { toast } from '@/composables/useToast'
import { barOption } from '@/charts/options'
import { fmt, delta } from '@/utils/format'
import { exportCsv } from '@/utils/csv'
import SourceFunnel from './source/SourceFunnel.vue'

const detail = useDetailStore()
const meta = useMetaStore()
const R = computed(() => meta.rules)
const colorOf = (source) => (meta.source(source) || {}).color

const { data, loading, error, reload, params, filterKey } = usePageData(getSourceSummary)
const period = computed(() => data.value.period)
const mkt = computed(() => data.value.sources.find((x) => x.source === 'MKT'))

/* ---- 三类来源概览 ---- */
const POS = {
  SELF: '量的基本盘。看人均开发量、老带新占比，防止只靠公司喂线索。',
  MKT: '花钱买来的量。看有效率、首响速度和投入产出，不看线索总数。',
  CS: '转化最高的来源。看首联时效和未成交盯办，每一条都不该被搁置。',
}
/* 每类来源各自最该盯的一个比率 */
const focus = (x) =>
  x.source === 'SELF'
    ? { label: '老带新占比', value: x.customerReferralRate }
    : x.source === 'MKT'
      ? { label: `${R.value.mktSlaH}h 首响达标`, value: x.firstContactRate }
      : { label: `${R.value.csSlaH}h 首联达标`, value: x.firstContactRate }

/* ---- 图表 ---- */
const TREND_KEYS = [
  ['wonAmount', '成交额'],
  ['leads', '线索数'],
  ['newOpps', '新增商机'],
]
const TREND_UNIT = { wonAmount: '万元', leads: '条', newOpps: '个' }
const trendKey = ref('wonAmount')

const trendOption = computed(() => {
  const t = data.value.trend
  return barOption({
    cats: t.months.map((m) => m.label + (m.current ? '*' : '')),
    barW: 30,
    unit: TREND_UNIT[trendKey.value],
    series: t.series.map((s) => ({
      name: s.sourceName,
      color: colorOf(s.source),
      stack: 'a',
      data: s[trendKey.value],
    })),
  })
})

const mixOption = computed(() =>
  barOption({
    cats: ['线索数', '有效线索', '新增商机', '成交额'],
    horiz: 1,
    pct: 1,
    max: 1,
    barW: 22,
    series: data.value.mix.map((m) => ({
      name: m.sourceName,
      color: colorOf(m.source),
      stack: 'a',
      label: (v) => Math.round(v * 100) + '%',
      data: [m.leadShare, m.validLeadShare, m.newOppShare, m.wonShare],
    })),
  }),
)
/* 某一项三类来源合计为 0 时，接口按约定返回 null；说明文字里按 0% 显示 */
const mixPct = (source, key) => fmt.pct(data.value.mix.find((m) => m.source === source)[key] || 0, 0)

const respOption = computed(() => {
  const e = data.value.respEffect
  return barOption({
    cats: e.buckets.map((b) => `${b.name}\n${b.count} 条`),
    pct: 1,
    legend: false,
    barW: 34,
    series: [{ name: '转商机率', color: '#12908a', label: 1, data: e.buckets.map((b) => b.convRate) }],
  })
})

const whyOption = computed(() => {
  const c = data.value.closeReasons
  return barOption({
    cats: c.reasons,
    horiz: 1,
    barW: 14,
    series: c.series.map((s) => ({ name: s.sourceName, color: colorOf(s.source), stack: 'a', data: s.data })),
  })
})

/* ---- 渠道 / 子来源明细 ---- */
const channelCols = [
  { key: 'sourceName', title: '来源', asc: true },
  { key: 'sub', title: '渠道 / 子来源', asc: true },
  { key: 'leads', title: '线索', align: 'right', format: (v) => fmt.n(v) },
  { key: 'validRate', title: '有效率', align: 'right', csv: (x) => fmt.pct(x.validRate, 0) },
  { key: 'convRate', title: '转商机率', align: 'right', csv: (x) => fmt.pct(x.convRate, 0) },
  {
    key: 'winRate',
    title: '赢单率',
    align: 'right',
    format: (v) => fmt.pct(v, 0),
    csv: (x) => fmt.pct(x.winRate, 0),
  },
  { key: 'wonCount', title: '成交', align: 'right', format: (v) => v + ' 单' },
  {
    key: 'wonAmount',
    title: '成交额（万）',
    align: 'right',
    format: (v) => fmt.wan(v),
    csv: (x) => x.wonAmount.toFixed(1),
  },
  {
    key: 'spendAmount',
    title: '投放（万）',
    align: 'right',
    csv: (x) => (x.spendAmount == null ? '' : x.spendAmount.toFixed(1)),
  },
  {
    key: 'leadCost',
    title: '线索成本',
    tip: '投放额 ÷ 线索数',
    align: 'right',
    csv: (x) => (x.leadCost == null ? '' : Math.round(x.leadCost)),
  },
  {
    key: 'validLeadCost',
    title: '有效线索成本',
    tip: '投放额 ÷ 有效线索数',
    align: 'right',
    csv: (x) => (x.validLeadCost == null ? '' : Math.round(x.validLeadCost)),
  },
  { key: 'roi', title: '投入产出', align: 'right', csv: (x) => (x.roi == null ? '' : x.roi.toFixed(1)) },
]
const channelTable = ref(null)
const roiColor = (v) => (v >= 5 ? 'var(--ok)' : v < 2 ? 'var(--bad)' : 'inherit')

/* ---- 超时未首联线索 ---- */
const lateParams = computed(() => ({ teamId: params.value.teamId, repId: params.value.repId }))
const LATE_SORT = { key: 'waitHours', order: 'desc' }
const lateTable = useRemoteTable(getLateLeads, lateParams, { size: 8, sort: LATE_SORT })
// 切换全局筛选后，超时清单和上面两张表一样回到默认排序和第一页
watch(filterKey, () => {
  const s = lateTable.sort.value
  if (lateTable.page.value !== 1 || !s || s.key !== LATE_SORT.key || s.order !== LATE_SORT.order)
    lateTable.onChange({ page: 1, sort: LATE_SORT })
})
const lateCols = [
  { key: 'company', title: '客户', asc: true },
  { key: 'source', title: '来源' },
  { key: 'ownerName', title: '销售', nowrap: true, asc: true },
  { key: 'waitHours', title: '已等待', align: 'right' },
  { key: 'actions', title: '', sortable: false },
]

async function urge(row) {
  const res = await urgeLateLeads([row.id])
  toast(
    `已向 ${res.repNames.slice(0, 3).join('、')}${res.repNames.length > 3 ? ' 等 ' + res.repNames.length + ' 人' : ''}发送催办（企业微信 + CRM 待办），并抄送其主管`,
  )
}

// 在明细抽屉里改派后，线索的首联计时重新开始，清单和汇总都要刷新
watch(
  () => detail.version,
  () => {
    reload()
    lateTable.load()
  },
)

/* ---- 销售 × 来源 ---- */
const fitKey = (source) => 'rate_' + source
const fitCols = computed(() => [
  { key: 'repName', title: '销售', nowrap: true, asc: true },
  ...data.value.repFit.averages.map((s) => ({
    key: fitKey(s.source),
    title: s.sourceName,
    align: 'right',
    nowrap: true,
  })),
  { key: 'bestIndex', title: '相对优势', nowrap: true },
])
// 把每个来源的转商机率摊平到行上，表格才能按列排序
const fitRows = computed(() =>
  data.value.repFit.reps.map((x) => {
    const row = { ...x, bySource: {} }
    x.sources.forEach((s) => {
      row[fitKey(s.source)] = s.convRate
      row.bySource[s.source] = s
    })
    return row
  }),
)
const fitSummary = computed(() => {
  const sum = { repName: '全员均值' }
  data.value.repFit.averages.forEach((s) => (sum[fitKey(s.source)] = fmt.pct(s.convRate, 0)))
  return sum
})
</script>

<template>
  <PageState :loading="loading" :error="error" :ready="!!data" @retry="reload">
    <template v-if="data">
      <div class="grid">
        <PanelCard
          v-for="x in data.sources"
          :key="x.source"
          :title="x.sourceName"
          :sub="`成交额占比 ${fmt.pct(x.wonShare, 0)}`"
          span="4"
          :style="{ borderTop: `3px solid ${colorOf(x.source)}` }"
        >
          <div class="headline">
            <span class="num">{{ fmt.wan(x.wonAmount) }}</span>
            <span>万元成交 · {{ x.wonCount }} 单</span>
          </div>
          <div class="mini" style="margin-top: 10px">
            <div>
              <span>线索</span><b>{{ fmt.n(x.leads) }}</b>
            </div>
            <div>
              <span>有效率</span><b>{{ fmt.pct(x.validRate, 0) }}</b>
            </div>
            <div>
              <span>转商机率</span><b>{{ fmt.pct(x.convRate, 0) }}</b>
            </div>
            <div>
              <span>赢单率</span><b>{{ fmt.pct(x.winRate, 0) }}</b>
            </div>
          </div>
          <div class="mini" style="margin-top: -1px">
            <div>
              <span>客单价（万）</span><b>{{ fmt.wan(x.avgAmount) }}</b>
            </div>
            <div>
              <span>周期（天）</span><b>{{ x.cycleDays == null ? '—' : x.cycleDays.toFixed(0) }}</b>
            </div>
            <div>
              <span>{{ focus(x).label }}</span><b>{{ fmt.pct(focus(x).value, 0) }}</b>
            </div>
            <div>
              <span>在手（万）</span><b>{{ fmt.wan(x.openAmount) }}</b>
            </div>
          </div>
          <div class="pos">{{ POS[x.source] }}</div>
          <div class="foot">
            线索量
            <DeltaBadge v-if="delta(x.leads, x.leadsPrev)" :value="delta(x.leads, x.leadsPrev)" />
            <template v-else>—</template>
            <template v-if="x.source === 'MKT'"
              >　投放 {{ fmt.wan(x.spendAmount) }} 万元，投入产出 1 :
              {{ x.roi == null ? '—' : x.roi.toFixed(1) }}</template
            >
            <template v-if="x.source === 'CS'">　<router-link to="/referral">转介绍专项 →</router-link></template>
          </div>
        </PanelCard>
      </div>

      <div class="grid">
        <PanelCard title="来源趋势" sub="近 12 个月" span="8">
          <template #extra><SegControl v-model="trendKey" :options="TREND_KEYS" small /></template>
          <EChart :option="trendOption" :height="290" />
        </PanelCard>
        <PanelCard title="量与质的错位" :sub="`${period.short} · 各来源占比`" span="4">
          <EChart :option="mixOption" :height="230" />
          <div class="note">
            线上营销占线索 <b>{{ mixPct('MKT', 'leadShare') }}</b>、占成交额
            <b>{{ mixPct('MKT', 'wonShare') }}</b>；客服转介绍占线索 <b>{{ mixPct('CS', 'leadShare') }}</b>、占成交额
            <b>{{ mixPct('CS', 'wonShare') }}</b>。只看线索量会严重高估营销、低估转介绍。
          </div>
        </PanelCard>
      </div>

      <div class="sec">
        <h2>三类来源的漏斗</h2>
        <span>同期群：{{ period.short }}新增线索截至今天的进展</span>
      </div>
      <div class="grid">
        <PanelCard
          v-for="x in data.sources"
          :key="x.source"
          :title="x.sourceName"
          :sub="`线索 → 成交 ${fmt.pct(x.funnel.wonRate)}，仍在推进 ${x.funnel.pending} 条`"
          span="4"
        >
          <SourceFunnel :funnel="x.funnel" :color="colorOf(x.source)" />
        </PanelCard>
      </div>

      <div class="sec">
        <h2>渠道 / 子来源明细</h2>
        <span>线索指标为{{ period.short }}同期群；成交额与投放为{{ period.short }}发生额</span>
        <div class="ex">
          <button class="btn sm" @click="exportCsv('渠道子来源明细', channelCols, channelTable.sortedRows())">
            <SvgIcon name="dl" />导出
          </button>
        </div>
      </div>
      <div class="card" style="margin-bottom: 14px">
        <DataTable ref="channelTable" :key="filterKey" row-key="sub" :columns="channelCols" :rows="data.channels">
          <template #cell-sourceName="{ row }"><SourceTag :source="row.source" /></template>
          <template #cell-validRate="{ row }">
            <HeatCell :value="row.validRate" :max="1" :text="fmt.pct(row.validRate, 0)" />
          </template>
          <template #cell-convRate="{ row }">
            <HeatCell :value="row.convRate" :max="0.55" :text="fmt.pct(row.convRate, 0)" />
          </template>
          <template #cell-spendAmount="{ row }">
            <span v-if="row.spendAmount == null" class="m">—</span>
            <template v-else>{{ row.spendAmount.toFixed(1) }}</template>
          </template>
          <template #cell-leadCost="{ row }">
            <span v-if="row.leadCost == null" class="m">—</span>
            <template v-else>¥{{ fmt.n(row.leadCost) }}</template>
          </template>
          <template #cell-validLeadCost="{ row }">
            <span v-if="row.validLeadCost == null" class="m">—</span>
            <template v-else>¥{{ fmt.n(row.validLeadCost) }}</template>
          </template>
          <template #cell-roi="{ row }">
            <span v-if="row.roi == null" class="m">—</span>
            <b v-else :style="{ color: roiColor(row.roi) }">1 : {{ row.roi.toFixed(1) }}</b>
          </template>
        </DataTable>
        <div class="ft">
          投入产出 = 期间成交额 ÷ 期间投放额。营销线索从投放到成交平均约
          {{ mkt.cycleDays ? mkt.cycleDays.toFixed(0) : '—' }}
          天，看投入产出请把时间切到「本季度」或「今年」，单月数据会低估。
        </div>
      </div>

      <div class="sec"><h2>响应时效与无效原因</h2></div>
      <div class="grid">
        <PanelCard title="线上营销：首响越快，转商机率越高" sub="近 12 个月、已满 45 天的营销线索" span="6">
          <EChart :option="respOption" :height="250" />
          <div class="note">
            {{ period.short }} {{ R.mktSlaH }} 小时首响达标率 <b>{{ fmt.pct(mkt.firstContactRate, 0) }}</b>，中位首响
            {{ fmt.dur(mkt.medianRespHours) }}。2 小时内响应的转商机率
            <b>{{ fmt.pct(data.respEffect.within2hConvRate) }}</b>，拖过 24 小时只有
            <b>{{ fmt.pct(data.respEffect.over24hConvRate) }}</b>；另有
            {{ data.respEffect.neverCount }} 条线索从未被联系，投放费用直接浪费。
          </div>
        </PanelCard>
        <PanelCard title="线索为什么没转成商机" :sub="`${period.short}关闭的线索 · 条`" span="6">
          <EChart :option="whyOption" :height="290" />
        </PanelCard>
      </div>

      <div class="grid">
        <PanelCard title="超时未首联线索" span="6" flush>
          <template #sub>
            <span class="snap">快照</span> 营销超 {{ R.mktSlaH }} 小时 / 转介绍超 {{ R.csSlaH }} 小时，共
            {{ data.lateLeadCount }} 条
          </template>
          <DataTable
            remote
            clickable
            :columns="lateCols"
            :rows="lateTable.rows.value"
            :total="lateTable.total.value"
            :page="lateTable.page.value"
            :page-size="lateTable.size"
            :sort="lateTable.sort.value"
            empty-text="没有超时未首联的线索"
            @change="lateTable.onChange"
            @row-click="detail.open('lead', $event.id)"
          >
            <template #cell-company="{ row }">
              {{ row.company }}
              <div class="m">{{ row.sub }}</div>
            </template>
            <template #cell-source="{ row }"><SourceTag :source="row.source" /></template>
            <template #cell-waitHours="{ row }">
              <b style="color: var(--bad)">{{ fmt.dur(row.waitHours) }}</b>
            </template>
            <template #cell-actions="{ row }">
              <button class="btn sm" @click="urge(row)">催办</button>
            </template>
          </DataTable>
        </PanelCard>
        <PanelCard
          title="谁更擅长哪类来源"
          sub="近 180 天线索的转商机率 · 用于调整分配规则"
          tip="底色越深代表该销售在这一来源上的转商机率越高。样本少于 8 条不显示。"
          span="6"
          flush
        >
          <DataTable :key="filterKey" row-key="repId" :columns="fitCols" :rows="fitRows" :summary="fitSummary">
            <template #cell-repName="{ row }">
              {{ row.repName }} <span class="m">{{ row.teamName }}</span>
            </template>
            <template v-for="s in data.repFit.averages" :key="s.source" #[`cell-${fitKey(s.source)}`]="{ row }">
              <HeatCell
                :value="row.bySource[s.source].convRate"
                :max="0.6"
                :text="fmt.pct(row.bySource[s.source].convRate, 0)"
              />
              {{ ' ' }}
              <span class="m">{{ row.bySource[s.source].leads }} 条</span>
            </template>
            <template #cell-bestIndex="{ row }">
              <template v-if="row.advantageRate != null">
                <SourceTag :source="row.bestSource" />
                {{ ' ' }}
                <span class="m">高于均值 {{ Math.round(row.advantageRate * 100) }}%</span>
              </template>
              <span v-else class="m">无明显优势</span>
            </template>
          </DataTable>
        </PanelCard>
      </div>
    </template>
  </PageState>
</template>

<style scoped>
.headline {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.headline .num {
  font-size: 28px;
  font-weight: 600;
}
.headline span:last-child {
  color: var(--ink2);
}
.pos {
  margin-top: 10px;
  color: var(--ink2);
  font-size: 12.5px;
}
.foot {
  margin-top: 6px;
  font-size: 12px;
  color: var(--ink3);
}
</style>
