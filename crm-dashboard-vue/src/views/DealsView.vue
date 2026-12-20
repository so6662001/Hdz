<script setup>
/* 成交分析
 * 汇总：GET /deals/summary；成交明细：GET /deals/won（后端分页）；导出：GET /deals/won/export */
import { computed, watch } from 'vue'
import { getDealSummary, getWonDeals, exportWonDeals } from '@/api/deal'
import { usePageData } from '@/composables/usePageData'
import { useRemoteTable } from '@/composables/useRemoteTable'
import { useDetailStore } from '@/stores/detail'
import { barOption, pieOption } from '@/charts/options'
import { fmt, delta } from '@/utils/format'
import { saveExport } from '@/utils/csv'

const detail = useDetailStore()

const { data, loading, error, reload, params } = usePageData(getDealSummary)
const period = computed(() => data.value.period)
const ov = computed(() => data.value.overview)
const newC = computed(() => data.value.newCustomer)
const oldC = computed(() => data.value.oldCustomer)
const big = computed(() => data.value.bigDeal)
const cycle = computed(() => data.value.cycle)

const days0 = (v) => (v == null ? '—' : v.toFixed(0))
const customerRows = computed(() => [
  { name: '新客户', x: newC.value },
  { name: '老客户', x: oldC.value },
])

/* ---- 成交明细 ---- */
const DEFAULT_SORT = { key: 'amount', order: 'desc' }
const table = useRemoteTable(getWonDeals, params, { size: 10, sort: DEFAULT_SORT })

/* 与原型一致：切换全局筛选后明细表回到默认排序（useRemoteTable 只负责回到第一页） */
watch(
  () => JSON.stringify(params.value),
  () => {
    const s = table.sort.value
    if (!s || s.key !== DEFAULT_SORT.key || s.order !== DEFAULT_SORT.order)
      table.onChange({ page: 1, sort: DEFAULT_SORT })
  },
)

const wonCols = [
  { key: 'closedAt', title: '成交日期', nowrap: true },
  { key: 'company', title: '客户', asc: true },
  { key: 'isOldCustomer', title: '客户类型' },
  { key: 'source', title: '来源' },
  { key: 'sub', title: '子来源', asc: true },
  { key: 'product', title: '产品', asc: true },
  { key: 'ownerName', title: '销售', nowrap: true, asc: true },
  { key: 'amount', title: '金额（万元）', align: 'right' },
  { key: 'cycleDays', title: '周期（天）', align: 'right' },
  { key: 'followupCount', title: '跟进次数', align: 'right' },
]

async function exportWon() {
  saveExport(await exportWonDeals(table.query()), '成交明细', table.total.value)
}

/* ---- 图表 ---- */
const monthOption = computed(() => {
  const t = data.value.monthly
  return barOption({
    cats: t.map((m) => m.label + (m.current ? '*' : '')),
    unit: '万元',
    y2: {},
    barW: 30,
    series: [
      { name: '新客户', stack: 'a', color: '#1b4f8a', unit: ' 万元', data: t.map((m) => m.newAmount) },
      { name: '老客户', stack: 'a', color: '#8fb1d6', unit: ' 万元', data: t.map((m) => m.oldAmount) },
      { name: '成交单数', line: 1, y2: 1, color: '#e8590c', unit: ' 单', data: t.map((m) => m.wonCount) },
    ],
  })
})

const productOption = computed(() =>
  pieOption({
    data: data.value.byProduct.map((x) => ({ name: x.name, value: x.amount })),
    title: fmt.wan(ov.value.wonAmount),
    sub: '万元',
    unit: ' 万元',
  }),
)

const rankOption = (rows, color) =>
  barOption({
    cats: rows.map((x) => x.name),
    horiz: 1,
    legend: false,
    barW: 14,
    grid: { right: 86 },
    series: [
      {
        name: '成交额',
        color,
        unit: ' 万元',
        data: rows.map((x) => x.amount),
        label: (v, i) => `${fmt.wan(v)} 万 / ${rows[i].count} 单`,
      },
    ],
  })
const industryOption = computed(() => rankOption(data.value.byIndustry, '#1b4f8a'))
const regionOption = computed(() => rankOption(data.value.byRegion, '#12908a'))

/* 图上的占比保留 3 位小数、天数保留 1 位小数，没有数据的画成 0 */
const rate3 = (v) => +(v || 0).toFixed(3)
const day1 = (v) => (v == null ? 0 : +v.toFixed(1))

const bandOption = computed(() => {
  const bands = data.value.amountBands
  return barOption({
    cats: bands.map((b) => b.name),
    pct: 1,
    barW: 18,
    series: [
      { name: '单数占比', color: '#8fb1d6', data: bands.map((b) => rate3(b.countRate)) },
      { name: '金额占比', color: '#1b4f8a', data: bands.map((b) => rate3(b.amountRate)) },
    ],
    tipExtra: (i) => `<br>${bands[i].count} 单 · ${fmt.wan(bands[i].amount)} 万元`,
  })
})

const cycleOption = computed(() => {
  const rows = cycle.value.bySource
  return barOption({
    cats: rows.map((x) => x.sourceName),
    horiz: 1,
    barW: 20,
    series: [
      {
        name: '线索 → 商机',
        stack: 'a',
        color: '#8fb1d6',
        unit: ' 天',
        label: (v) => v.toFixed(0),
        data: rows.map((x) => day1(x.leadToOppDays)),
      },
      {
        name: '商机 → 赢单',
        stack: 'a',
        color: '#1b4f8a',
        unit: ' 天',
        label: (v) => v.toFixed(0),
        data: rows.map((x) => day1(x.oppToWonDays)),
      },
    ],
  })
})

const histOption = computed(() =>
  barOption({
    cats: cycle.value.bands.map((b) => b.name),
    legend: false,
    barW: 30,
    series: [
      { name: '成交单数', color: '#7a8aa0', label: 1, unit: ' 单', data: cycle.value.bands.map((b) => b.count) },
    ],
  }),
)
</script>

<template>
  <PageState :loading="loading" :error="error" :ready="!!data" @retry="reload">
    <template v-if="data">
      <div class="kpis n7">
        <KpiCard
          tone="pri"
          label="成交金额"
          :value="fmt.wan(ov.wonAmount)"
          unit="万元"
          :delta="delta(ov.wonAmount, ov.wonAmountPrev)"
        />
        <KpiCard
          label="成交单数"
          :value="ov.wonCount"
          unit="单"
          :delta="delta(ov.wonCount, ov.wonCountPrev)"
          :foot="`赢单率 ${fmt.pct(ov.winRate, 0)}`"
        />
        <KpiCard
          label="客单价"
          :value="fmt.wan(ov.avgAmount)"
          unit="万元"
          :delta="delta(ov.avgAmount, ov.avgAmountPrev)"
        />
        <KpiCard
          label="平均成交周期"
          tip="线索创建 → 赢单。"
          :value="days0(ov.cycleDays)"
          unit="天"
          :delta="delta(ov.cycleDays, ov.cycleDaysPrev, { abs: 1, unit: ' 天', d: 0, inv: 1 })"
        />
        <KpiCard
          label="新客户成交"
          tip="线索创建时该客户尚未成交过。"
          :value="fmt.wan(newC.wonAmount)"
          unit="万元"
          :delta="delta(newC.wonAmount, newC.wonAmountPrev)"
          :foot="`${newC.wonCount} 单 · 占 ${fmt.pct(newC.wonShare, 0)}`"
        />
        <KpiCard
          label="老客户复购"
          :value="fmt.wan(oldC.wonAmount)"
          unit="万元"
          :foot="`${oldC.wonCount} 单 · 占 ${fmt.pct(oldC.wonShare, 0)}`"
        />
        <KpiCard
          :label="`大单（≥ ${big.thresholdAmount} 万）`"
          :value="big.wonCount"
          unit="单"
          :foot="`${fmt.wan(big.wonAmount)} 万元 · 占 ${fmt.pct(big.wonShare, 0)}`"
        />
      </div>

      <div class="grid">
        <PanelCard title="月度成交" sub="近 12 个月 · 新客户 / 老客户 · 万元" span="8">
          <EChart :option="monthOption" :height="290" />
        </PanelCard>
        <PanelCard title="产品结构" :sub="`${period.short}成交额`" span="4">
          <EChart :option="productOption" :height="290" />
        </PanelCard>
      </div>

      <div class="grid">
        <PanelCard title="行业" sub="成交额 · 万元" span="4">
          <EChart :option="industryOption" :height="260" />
        </PanelCard>
        <PanelCard title="区域" sub="成交额 · 万元" span="4">
          <EChart :option="regionOption" :height="260" />
        </PanelCard>
        <PanelCard title="金额分段" sub="单数与金额占比" span="4">
          <EChart :option="bandOption" :height="260" />
        </PanelCard>
      </div>

      <div class="grid">
        <PanelCard
          title="成交周期拆解"
          sub="按来源 · 天"
          tip="线索 → 商机：从线索创建到转为商机；商机 → 赢单：从商机创建到赢单。"
          span="6"
        >
          <EChart :option="cycleOption" :height="230" />
          <div class="note">
            <template v-if="ov.wonCount">
              商机阶段平均用时 <b>{{ days0(cycle.oppToWonDays) }}</b> 天，四个阶段的标准时长合计
              {{ cycle.stageStdDays }} 天<template v-if="cycle.overStdDays != null"
                >，超出 {{ days0(cycle.overStdDays) }} 天</template
              >。缩短周期的抓手在「线索 → 商机」的响应速度和「方案报价 / 商务谈判」两个阶段的停留。
            </template>
            <template v-else>本期没有成交。</template>
          </div>
        </PanelCard>
        <PanelCard title="新客户与老客户" :sub="`${period.short} · 下图为成交周期分布（单）`" span="6">
          <table class="t">
            <thead>
              <tr>
                <th></th>
                <th class="r">成交单数</th>
                <th class="r">成交额（万元）</th>
                <th class="r">客单价</th>
                <th class="r">赢单率</th>
                <th class="r">周期（天）</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in customerRows" :key="row.name">
                <td>{{ row.name }}</td>
                <td class="r">{{ row.x.wonCount }}</td>
                <td class="r">{{ fmt.wan(row.x.wonAmount) }}</td>
                <td class="r">{{ fmt.wan(row.x.avgAmount) }}</td>
                <td class="r"><HeatCell :value="row.x.winRate" :max="0.7" :text="fmt.pct(row.x.winRate, 0)" /></td>
                <td class="r">{{ days0(row.x.cycleDays) }}</td>
              </tr>
            </tbody>
          </table>
          <div class="note" style="margin-top: 10px">
            <template v-if="oldC.winRate && newC.winRate">
              老客户商机的赢单率 <b>{{ fmt.pct(oldC.winRate, 0) }}</b>，新客户
              <b>{{ fmt.pct(newC.winRate, 0) }}</b><template v-if="oldC.cycleDays && newC.cycleDays"
                >；老客户成交周期 {{ days0(oldC.cycleDays) }} 天，新客户 {{ days0(newC.cycleDays) }} 天</template
              >。老客户的复购与转介绍成本最低，回访不能断，见<router-link to="/followup">客户跟进</router-link>。
            </template>
            <template v-else>样本不足。</template>
          </div>
          <EChart :option="histOption" :height="150" />
        </PanelCard>
      </div>

      <PanelCard title="成交明细" :sub="`${period.label} · 共 ${ov.wonCount} 单`" flush>
        <template #extra>
          <button class="btn" @click="exportWon"><SvgIcon name="dl" />导出</button>
        </template>
        <DataTable
          remote
          clickable
          :columns="wonCols"
          :rows="table.rows.value"
          :total="table.total.value"
          :page="table.page.value"
          :page-size="table.size"
          :sort="table.sort.value"
          empty-text="本期没有成交"
          @change="table.onChange"
          @row-click="detail.open('opp', $event.id)"
        >
          <template #cell-closedAt="{ row }"
            ><span class="num">{{ fmt.ymd(row.closedAt) }}</span></template
          >
          <template #cell-company="{ row }">
            {{ row.company }}
            <div class="m">{{ row.industry }} · {{ row.region }}</div>
          </template>
          <template #cell-isOldCustomer="{ row }">
            <AppTag v-if="row.isOldCustomer">老客户</AppTag>
            <AppTag v-else tone="pri">新客户</AppTag>
          </template>
          <template #cell-source="{ row }"><SourceTag :source="row.source" /></template>
          <template #cell-amount="{ row }"
            ><b>{{ fmt.wan(row.amount) }}</b></template
          >
        </DataTable>
      </PanelCard>
    </template>
  </PageState>
</template>
