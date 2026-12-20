<script setup>
/* 管理驾驶舱
 * 汇总：GET /dashboard/summary（一次返回全部数据）
 * 交互：今日待办与各卡片跳转到专题页、来源对比表排序、点击高风险转介绍打开闭环明细（催办 / 改派后刷新） */
import { computed, watch } from 'vue'
import { getDashboardSummary } from '@/api/dashboard'
import LeadFunnel from '@/views/dashboard/LeadFunnel.vue'
import { usePageData } from '@/composables/usePageData'
import { useDetailStore } from '@/stores/detail'
import { useMetaStore } from '@/stores/meta'
import { barOption } from '@/charts/options'
import { fmt, delta } from '@/utils/format'

const detail = useDetailStore()
const meta = useMetaStore()
const R = computed(() => meta.rules)

const { data, loading, error, reload, filterKey } = usePageData(getDashboardSummary)
const period = computed(() => data.value.period)
const kpi = computed(() => data.value.kpi)
const pipe = computed(() => data.value.pipeline)
const refs = computed(() => data.value.referral)
const goal = computed(() => data.value.goal)

// 抽屉里催办、改派成功后刷新
watch(() => detail.version, reload)

const pct0 = (v) => fmt.pct(v, 0)
const days0 = (v) => (v == null ? '—' : v.toFixed(0))

const openTip = computed(
  () =>
    `当前未结案商机金额合计。加权预测 = Σ 金额 × 阶段赢率（${meta.stages.map((s) => pct0(s.winProb)).join(' / ')}）。`,
)

/* 成交金额的进度条：领先时间进度为绿色，否则为蓝色；已结束的区间不画时间进度线 */
const wonProgress = computed(() =>
  kpi.value.target == null
    ? null
    : {
        value: kpi.value.achieveRate,
        mark: period.value.closed ? null : period.value.progress,
        color: kpi.value.achieveRate >= period.value.progress ? '#1f8a4c' : '#1b4f8a',
      },
)

/* ---- 线索转化漏斗 ---- */
const funnelSteps = computed(() => {
  const f = data.value.funnel
  return f.steps.map((s) => ({
    ...s,
    ext: s.key === 'WON' && s.value ? fmt.wan(f.wonAmount) + ' 万元' : '',
  }))
})

/* ---- 三类来源对比 ---- */
const sourceColor = (id) => (meta.source(id) || {}).color
const srcCols = [
  { key: 'sourceName', title: '来源' },
  { key: 'leads', title: '线索', align: 'right', format: (v) => fmt.n(v) },
  { key: 'validRate', title: '有效率', align: 'right', format: pct0 },
  { key: 'convRate', title: '转商机率', align: 'right', format: pct0 },
  { key: 'winRate', title: '赢单率', align: 'right' },
  { key: 'wonAmount', title: '成交额（万元）', align: 'right', format: fmt.wan },
  { key: 'wonShare', title: '占比', nowrap: true },
  { key: 'avgAmount', title: '客单价（万元）', align: 'right', format: fmt.wan },
  { key: 'cycleDays', title: '周期（天）', align: 'right', format: days0 },
]
const srcSummary = computed(() => {
  const t = data.value.bySource.total
  return (
    t && {
      sourceName: '合计',
      leads: fmt.n(t.leads),
      validRate: pct0(t.validRate),
      convRate: pct0(t.convRate),
      winRate: pct0(t.winRate),
      wonAmount: fmt.wan(t.wonAmount),
      avgAmount: fmt.wan(t.avgAmount),
      cycleDays: days0(t.cycleDays),
    }
  )
})

/* ---- 转介绍高风险 Top 5 / 销售成交排行 ---- */
const refCols = [
  { key: 'company', title: '客户', sortable: false },
  { key: 'ownerName', title: '销售', nowrap: true, sortable: false },
  { key: 'amount', title: '万元', align: 'right', sortable: false, format: fmt.wan },
]
const rankCols = [
  { key: 'rank', title: '#', width: 30, sortable: false },
  { key: 'repName', title: '销售', nowrap: true, sortable: false },
  { key: 'wonAmount', title: '成交（万元）', align: 'right', sortable: false, format: fmt.wan },
  { key: 'achieveRate', title: '达成率', nowrap: true, sortable: false },
]

const insights = computed(() =>
  data.value.insights.length
    ? data.value.insights
    : [{ level: '', text: '当前筛选条件下没有需要特别关注的异常。', link: null }],
)

/* ---- 图表 ---- */
const monthOption = computed(() => {
  const m = data.value.monthly
  const series = m.series.map((s) => ({
    name: s.sourceName,
    color: sourceColor(s.source),
    stack: 'a',
    unit: ' 万元',
    data: s.data,
  }))
  if (m.targets) series.push({ name: '目标', line: 1, color: '#1c2430', dash: 1, unit: ' 万元', data: m.targets })
  return barOption({
    cats: m.months.map((x) => x.label + (x.current ? '*' : '')),
    series,
    unit: '万元',
    barW: 30,
  })
})

const stageOption = computed(() => {
  const stages = pipe.value.stages
  return barOption({
    cats: stages.map((s) => s.stageName),
    horiz: 1,
    legend: false,
    barW: 20,
    grid: { right: 70 },
    series: [
      {
        name: '在手金额',
        color: '#1b4f8a',
        unit: ' 万元',
        data: stages.map((s) => s.amount),
        label: (v, i) => `${fmt.wan(v)} 万 / ${stages[i].count} 个`,
      },
    ],
  })
})

const FU_COLORS = ['#1b4f8a', '#5b7db1', '#e8590c', '#12908a', '#b9c2ce']
const activityOption = computed(() => {
  const a = data.value.activity
  return barOption({
    cats: a.weeks.map((w) => w.label),
    barW: 22,
    series: a.series.map((s, i) => ({
      name: s.type,
      stack: 'a',
      color: FU_COLORS[i % FU_COLORS.length],
      data: s.data,
    })),
  })
})
</script>

<template>
  <PageState :loading="loading" :error="error" :ready="!!data" @retry="reload">
    <template v-if="data">
      <!-- 今日待办：当前快照，不随时间筛选变化 -->
      <div class="alerts">
        <router-link to="/referral">
          <div class="t">转介绍未成交 <span class="snap">快照</span></div>
          <div class="n" style="color: var(--acc)">
            {{ refs.total }}<small>条在跟，预估 {{ fmt.wan(refs.amount) }} 万元</small>
          </div>
          <div class="d">
            其中高风险 <b style="color: var(--bad)">{{ refs.highRisk }}</b> 条，需今天催办或改派
          </div>
        </router-link>
        <router-link to="/pipeline">
          <div class="t">停滞商机 <span class="snap">快照</span></div>
          <div class="n">
            {{ pipe.stalledCount }}<small>个，{{ fmt.wan(pipe.stalledAmount) }} 万元</small>
          </div>
          <div class="d">占在手金额 {{ pct0(pipe.stalledAmountRate) }}；另有 {{ pipe.overdueCount }} 个阶段超期</div>
        </router-link>
        <router-link to="/source">
          <div class="t">超时未首联线索 <span class="snap">快照</span></div>
          <div class="n">{{ data.lateLeads.total }}<small>条</small></div>
          <div class="d">
            线上营销 {{ data.lateLeads.mkt }} 条（超 {{ R.mktSlaH }} 小时）· 转介绍 {{ data.lateLeads.cs }} 条（超
            {{ R.csSlaH }} 小时）
          </div>
        </router-link>
        <router-link to="/followup">
          <div class="t">逾期未回访成交客户 <span class="snap">快照</span></div>
          <div class="n">{{ data.overdueCustomers.total }}<small>家</small></div>
          <div class="d">
            A 级 {{ data.overdueCustomers.tierA }} 家 · B 级 {{ data.overdueCustomers.tierB }} 家 · C 级
            {{ data.overdueCustomers.tierC }} 家
          </div>
        </router-link>
        <router-link to="/pipeline">
          <div class="t">合同审批中（临门一脚） <span class="snap">快照</span></div>
          <div class="n">
            {{ pipe.approvalCount }}<small>个，{{ fmt.wan(pipe.approvalAmount) }} 万元</small>
          </div>
          <div class="d">盯紧审批与回签，是本期最确定的增量</div>
        </router-link>
      </div>

      <div class="kpis n8">
        <KpiCard
          tone="pri"
          label="成交金额"
          tip="期间内赢单商机金额合计，按赢单日期归属。进度条上的竖线是时间进度。"
          :value="fmt.wan(kpi.wonAmount)"
          unit="万元"
          :progress="wonProgress"
          :delta="delta(kpi.wonAmount, kpi.wonAmountPrev)"
        >
          <template #foot>
            <template v-if="kpi.target != null"
              >目标 {{ fmt.wan(kpi.target) }} · 达成 <b>{{ pct0(kpi.achieveRate) }}</b></template
            >
            <template v-else>目标不按来源拆分</template>
          </template>
        </KpiCard>
        <KpiCard
          label="成交单数"
          :value="fmt.n(kpi.wonCount)"
          unit="单"
          :delta="delta(kpi.wonCount, kpi.wonCountPrev)"
          :foot="`输单 ${kpi.lostCount} 单`"
        />
        <KpiCard
          label="赢单率"
          tip="赢单数 ÷（赢单数 + 输单数），按结案日期归属。"
          :value="fmt.pct(kpi.winRate)"
          :delta="delta(kpi.winRate, kpi.winRatePrev, { pp: 1 })"
          :foot="`结案 ${kpi.closedCount} 单`"
        />
        <KpiCard
          label="客单价"
          :value="fmt.wan(kpi.avgAmount)"
          unit="万元"
          :delta="delta(kpi.avgAmount, kpi.avgAmountPrev)"
        />
        <KpiCard
          label="新增线索"
          :value="fmt.n(kpi.leads)"
          unit="条"
          :delta="delta(kpi.leads, kpi.leadsPrev)"
          :foot="`有效率 ${pct0(kpi.validRate)}`"
        />
        <KpiCard
          label="新增商机"
          :value="fmt.n(kpi.newOpps)"
          unit="个"
          :delta="delta(kpi.newOpps, kpi.newOppsPrev)"
          :foot="`${fmt.wan(kpi.newOppAmount)} 万元`"
        />
        <KpiCard
          label="在手商机"
          snap
          :tip="openTip"
          :value="fmt.wan(pipe.openAmount)"
          unit="万元"
          :foot="`${pipe.openCount} 个 · 加权 ${fmt.wan(pipe.weightedAmount)} 万元`"
        />
        <KpiCard
          label="平均成交周期"
          tip="线索创建 → 赢单的平均天数。"
          :value="days0(kpi.cycleDays)"
          unit="天"
          :delta="delta(kpi.cycleDays, kpi.cycleDaysPrev, { abs: 1, unit: ' 天', d: 0, inv: 1 })"
        />
      </div>

      <div class="grid">
        <PanelCard
          title="月度成交与目标"
          sub="近 12 个月 · 按来源堆叠 · 万元"
          tip="柱：各来源当月成交金额；折线：当月目标。当月为截至今天的数据。"
          span="8"
        >
          <EChart :option="monthOption" :height="290" />
        </PanelCard>
        <PanelCard title="目标达成" :sub="period.short" span="4">
          <table class="t">
            <thead>
              <tr>
                <th>团队</th>
                <th class="r">成交 / 目标（万元）</th>
                <th>达成</th>
              </tr>
            </thead>
            <tbody>
              <template v-if="kpi.target != null">
                <tr v-for="x in goal.teams" :key="x.teamId">
                  <td>
                    {{ x.teamName }}
                    <div class="m">{{ x.leader }}</div>
                  </td>
                  <td class="r">{{ fmt.wan(x.wonAmount) }} / {{ fmt.wan(x.target) }}</td>
                  <td class="nw"><ProgressBar ach :value="x.achieveRate" /></td>
                </tr>
              </template>
              <tr v-else>
                <td colspan="3"><div class="empty">目标不按来源拆分，请将来源切回「全部」</div></td>
              </tr>
            </tbody>
          </table>
          <template v-if="goal.forecastRate != null">
            <div class="mini m3" style="margin-top: 12px">
              <div>
                <span>时间进度</span><b>{{ pct0(period.progress) }}</b>
              </div>
              <div>
                <span>缺口（万元）</span><b>{{ fmt.wan(goal.gapAmount) }}</b>
              </div>
              <div>
                <span>预计期末达成</span
                ><b :style="{ color: goal.forecastRate >= 1 ? 'var(--ok)' : 'var(--warn)' }">{{
                  pct0(goal.forecastRate)
                }}</b>
              </div>
            </div>
            <div class="note" style="margin-top: 10px">
              预计期末 = 已成交 + 「合同审批」阶段未停滞商机金额 × {{ pct0(goal.commitRate) }}（本期可落地承诺
              {{ fmt.wan(goal.commitAmount) }} 万元）。「商务谈判」阶段的冲刺空间见<router-link to="/pipeline"
                >商机推进</router-link
              >。
            </div>
          </template>
        </PanelCard>
      </div>

      <div class="grid">
        <PanelCard title="线索转化漏斗" :sub="`${period.short}新增线索`" span="5">
          <LeadFunnel :steps="funnelSteps" />
          <div class="note" style="margin-top: 10px">
            同期群口径：以{{ period.short }}新增的 {{ kpi.leads }} 条线索为分母，看它们截至今天的进展；其中
            <b>{{ data.funnel.pending }}</b> 条仍在推进中，转化率会继续上升。
          </div>
        </PanelCard>
        <PanelCard title="三类来源对比" sub="线索指标按线索创建日，成交指标按赢单日" span="7" flush>
          <template #extra><router-link to="/source">来源分析 →</router-link></template>
          <DataTable
            :key="filterKey"
            row-key="source"
            :columns="srcCols"
            :rows="data.bySource.rows"
            :summary="srcSummary"
          >
            <template #cell-sourceName="{ row }"><SourceTag :source="row.source" /></template>
            <template #cell-winRate="{ row }">
              <HeatCell :value="row.winRate" :max="0.6" :text="pct0(row.winRate)" />
            </template>
            <template #cell-wonShare="{ row }">
              <span class="pbar" style="width: 60px"
                ><i :style="{ width: (row.wonShare || 0) * 100 + '%', background: sourceColor(row.source) }" /></span
              ><span class="num">{{ pct0(row.wonShare) }}</span>
            </template>
          </DataTable>
        </PanelCard>
      </div>

      <div class="grid">
        <PanelCard title="转介绍未成交" span="4">
          <template #sub><span class="snap">快照</span> 高风险 Top 5</template>
          <template #extra><router-link to="/referral">全部 →</router-link></template>
          <div class="mini">
            <div>
              <span>待分配 / 待首联</span><b>{{ refs.waiting }}</b>
            </div>
            <div>
              <span>线索跟进中</span><b>{{ refs.leadFollowing }}</b>
            </div>
            <div>
              <span>商机推进中</span><b>{{ refs.oppOpen }}</b>
            </div>
            <div>
              <span>高风险</span><b style="color: var(--bad)">{{ refs.highRisk }}</b>
            </div>
          </div>
          <div style="margin: 10px -16px -14px">
            <DataTable
              clickable
              :columns="refCols"
              :rows="refs.top"
              empty-text="没有高风险的转介绍"
              @row-click="detail.open('referral', $event.id)"
            >
              <template #cell-company="{ row }">
                {{ row.company }}
                <div class="m">{{ row.reasons[0] }}</div>
              </template>
              <template #cell-ownerName="{ row }">{{ row.ownerName || '未分配' }}</template>
            </DataTable>
          </div>
        </PanelCard>
        <PanelCard title="在手商机阶段分布" span="4">
          <template #sub><span class="snap">快照</span> 万元</template>
          <template #extra><router-link to="/pipeline">商机推进 →</router-link></template>
          <EChart :option="stageOption" :height="236" />
          <div class="note">
            阶段超期 {{ pipe.overdueCount }} 个、停滞 {{ pipe.stalledCount }} 个，合计占在手
            {{ pct0(pipe.unhealthyRate) }}。
          </div>
        </PanelCard>
        <PanelCard title="销售成交排行" :sub="period.short" span="4" flush>
          <template #extra><router-link to="/team">团队与个人 →</router-link></template>
          <DataTable row-key="repId" :columns="rankCols" :rows="data.ranking">
            <template #cell-rank="{ row }"
              ><span class="num">{{ row.rank }}</span></template
            >
            <template #cell-repName="{ row }">
              {{ row.repName }} <span class="m">{{ row.teamName }}</span>
            </template>
            <template #cell-achieveRate="{ row }"><ProgressBar ach :value="row.achieveRate" /></template>
          </DataTable>
        </PanelCard>
      </div>

      <div class="grid">
        <PanelCard title="系统结论" sub="按规则自动生成，口径见「指标口径」页" span="7">
          <InsightList :items="insights" />
        </PanelCard>
        <PanelCard title="跟进活动量" sub="近 10 周 · 次" span="5">
          <template #extra><router-link to="/followup">客户跟进 →</router-link></template>
          <EChart :option="activityOption" :height="250" />
        </PanelCard>
      </div>
    </template>
  </PageState>
</template>
