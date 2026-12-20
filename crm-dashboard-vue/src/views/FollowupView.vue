<script setup>
/* 客户跟进
 * 汇总：GET /followups/summary；逾期未回访客户：GET /followups/overdue-customers（后端分页）
 * 跟进记录抽检：GET /followups/recent；操作：派回访任务、导出 */
import { computed, ref, watch } from 'vue'
import {
  getFollowupSummary,
  getOverdueCustomers,
  exportOverdueCustomers,
  getRecentFollowups,
  createVisitTask,
} from '@/api/followup'
import { usePageData } from '@/composables/usePageData'
import { useRemoteTable } from '@/composables/useRemoteTable'
import { useDetailStore } from '@/stores/detail'
import { useMetaStore } from '@/stores/meta'
import { toast } from '@/composables/useToast'
import { barOption, pieOption, heatOption } from '@/charts/options'
import { fmt, delta } from '@/utils/format'
import { exportCsv, saveExport } from '@/utils/csv'

const detail = useDetailStore()
const meta = useMetaStore()
const touch = computed(() => meta.rules.custTouch || {})

const { data, loading, error, reload, params } = usePageData(getFollowupSummary)
const k = computed(() => data.value.kpi)
const period = computed(() => data.value.period)
const won = computed(() => data.value.outcome.won)
const lost = computed(() => data.value.outcome.lost)

const fix1 = (v) => (v == null ? '—' : v.toFixed(1))
const pct0 = (v) => fmt.pct(v, 0)

// 抽屉里改派转介绍会改变商机负责人，影响各销售的在手商机覆盖率
watch(() => detail.version, reload)

/* ---- 图表 ---- */
const TARGET_COLOR = { LEAD: '#12908a', OPP: '#1b4f8a', CUSTOMER: '#c9a227' }
const TYPE_COLORS = ['#1b4f8a', '#5b7db1', '#e8590c', '#12908a', '#b9c2ce']
const weekCats = (weeks) => weeks.map((w) => w.label + (w.current ? '*' : ''))

const trendBy = ref('target')
const trendOption = computed(() => {
  const t = data.value.trend
  return barOption({
    cats: weekCats(t.weeks),
    barW: 30,
    series:
      trendBy.value === 'target'
        ? t.byTarget.map((s) => ({ name: s.name, color: TARGET_COLOR[s.targetType], stack: 'a', data: s.data }))
        : t.byType.map((s, i) => ({ name: s.type, color: TYPE_COLORS[i], stack: 'a', data: s.data })),
  })
})

const typeOption = computed(() =>
  pieOption({
    data: data.value.typeDist.map((t, i) => ({ name: t.type, value: t.count, color: TYPE_COLORS[i] })),
    title: fmt.n(k.value.followups),
    sub: '次跟进',
    unit: ' 次',
  }),
)

const heatHeight = computed(() => Math.max(220, data.value.heat.reps.length * 28 + 50))
const heatOpt = computed(() => {
  const h = data.value.heat
  return heatOption({
    xs: weekCats(h.weeks),
    ys: h.reps.map((x) => x.repName),
    data: h.reps.flatMap((x, y) => x.data.map((v, i) => [i, y, v])),
    max: h.max,
  })
})

const tierTone = (rate) => (rate >= 0.85 ? 'ok' : rate >= 0.7 ? '' : 'warn')

/* ---- 逾期未回访的成交客户 ---- */
const chip = ref('all')
const overdueParams = computed(() => ({
  teamId: params.value.teamId,
  repId: params.value.repId,
  tag: chip.value,
}))
const table = useRemoteTable(getOverdueCustomers, overdueParams, { size: 10 })

/* 与原型一致：切换全局筛选后，三张表都回到默认排序和第一页。
 * 本地排序的两张表用 filterKey 重建；后端分页的清单在这里复位（团队 / 销售变化时 useRemoteTable 已自行回到第一页重新请求） */
const filterKey = computed(() => JSON.stringify(params.value))
watch(filterKey, () => {
  if (table.sort.value || table.page.value !== 1) table.onChange({ page: 1, sort: null })
})

const overdueCols = [
  { key: 'tier', title: '等级', asc: true },
  { key: 'company', title: '客户', asc: true },
  { key: 'ownerName', title: '负责人', nowrap: true, asc: true },
  { key: 'wonAmount', title: '累计成交（万元）', align: 'right' },
  { key: 'lastTouchAt', title: '最近触达', align: 'right', sortKey: 'lastTouch' },
  { key: 'gapDays', title: '间隔 / 要求', align: 'right', sortKey: 'gapRatio' },
  { key: 'overdueDays', title: '已逾期', align: 'right' },
  { key: 'actions', title: '', sortable: false },
]

async function dispatchVisit(row) {
  const res = await createVisitTask(row.id)
  toast(`已给 ${res.ownerName} 创建回访任务：${res.company}，${res.dueDays} 天内完成`)
  table.load()
}

async function exportOverdue() {
  saveExport(await exportOverdueCustomers(table.query()), '逾期未回访客户清单', table.total.value)
}

/* ---- 销售跟进质量 ---- */
const repCols = [
  { key: 'repName', title: '销售', nowrap: true, asc: true },
  { key: 'followups', title: '跟进次数', align: 'right', format: (v) => fmt.n(v) },
  {
    key: 'perWorkday',
    title: '日均',
    align: 'right',
    tip: '每工作日平均跟进次数。低于全员均值 70% 标红。',
    csv: (x) => fix1(x.perWorkday),
  },
  { key: 'visitRate', title: '面访占比', align: 'right', csv: (x) => pct0(x.visitRate) },
  { key: 'nextPlanRate', title: '约定下次占比', align: 'right', csv: (x) => pct0(x.nextPlanRate) },
  { key: 'leadFollowups', title: '线索', align: 'right' },
  { key: 'oppFollowups', title: '商机', align: 'right' },
  { key: 'customerFollowups', title: '客户回访', align: 'right' },
  { key: 'oppCoverRate', title: '在手商机 7 天覆盖', align: 'right', csv: (x) => pct0(x.oppCoverRate) },
  { key: 'overdueCustomers', title: '逾期未回访客户', align: 'right' },
]
const repTable = ref(null)

/* ---- 跟进记录抽检 ---- */
const SAMPLE_LIMIT = 60
const onlyNoNext = ref(false)
const { data: sample } = usePageData(getRecentFollowups, () => ({
  limit: SAMPLE_LIMIT,
  onlyNoNext: onlyNoNext.value || undefined,
}))
// nextSort：未约定下次跟进的记录按最小值参与排序（升序时排在最前），而不是固定排在最后
const sampleRows = computed(() => sample.value.list.map((f) => ({ ...f, nextSort: f.nextAt || '' })))

const sampleCols = [
  { key: 'at', title: '时间', nowrap: true },
  { key: 'ownerName', title: '销售', nowrap: true, asc: true },
  { key: 'targetType', title: '对象', nowrap: true },
  { key: 'company', title: '客户', sortable: false },
  { key: 'type', title: '方式', nowrap: true },
  { key: 'note', title: '跟进内容', sortable: false },
  { key: 'nextAt', title: '下次计划', align: 'right', sortKey: 'nextSort' },
]
const TARGET_TONE = { LEAD: 'teal', OPP: 'pri', CUSTOMER: '' }
const TARGET_DETAIL = { LEAD: 'lead', OPP: 'opp', CUSTOMER: 'customer' }
</script>

<template>
  <PageState :loading="loading" :error="error" :ready="!!data" @retry="reload">
    <template v-if="data">
      <div class="kpis n7">
        <KpiCard
          tone="pri"
          label="跟进次数"
          :value="fmt.n(k.followups)"
          unit="次"
          :delta="delta(k.followups, k.followupsPrev)"
          :foot="`人均每工作日 ${fix1(k.perRepWorkday)} 次`"
        />
        <KpiCard
          label="面访占比"
          tip="拜访 + 会议在全部跟进中的占比。面访是推进商机最有效的动作。"
          :value="pct0(k.visitRate)"
          :delta="delta(k.visitRate, k.visitRatePrev, { pp: 1 })"
        />
        <KpiCard
          label="约定下次占比"
          tip="跟进记录里填写了下次跟进时间的比例。没有下一步的跟进，等于没跟。"
          :value="pct0(k.nextPlanRate)"
          :delta="delta(k.nextPlanRate, k.nextPlanRatePrev, { pp: 1 })"
        />
        <KpiCard
          :tone="(k.oppCoverRate || 0) < 0.8 ? 'warn' : ''"
          label="商机 7 天覆盖率"
          snap
          tip="近 7 天内有过跟进的在手商机 ÷ 全部在手商机。"
          :value="pct0(k.oppCoverRate)"
          :foot="`${k.oppUncovered} 个超过 7 天没跟`"
        />
        <KpiCard
          :tone="k.overdueCustomers ? 'warn' : ''"
          label="客户回访达标率"
          snap
          :tip="`A / B / C 级客户分别要求 ${touch.A} / ${touch.B} / ${touch.C} 天内至少触达一次。`"
          :value="pct0(k.customerOnTimeRate)"
          :foot="`逾期 ${k.overdueCustomers} 家`"
        />
        <KpiCard
          label="营销线索 2h 首响达标"
          :value="pct0(k.mktRespRate)"
          :delta="delta(k.mktRespRate, k.mktRespRatePrev, { pp: 1 })"
          :foot="`中位 ${fmt.dur(k.mktMedianRespHours)}`"
        />
        <KpiCard
          label="转介绍 24h 首联达标"
          :value="pct0(k.csRespRate)"
          :delta="delta(k.csRespRate, k.csRespRatePrev, { pp: 1 })"
          :foot="`中位 ${fmt.dur(k.csMedianRespHours)}`"
        />
      </div>

      <div class="grid">
        <PanelCard title="跟进量趋势" sub="近 12 周 · 次" span="8">
          <template #extra>
            <SegControl
              v-model="trendBy"
              small
              :options="[
                ['target', '按对象'],
                ['type', '按方式'],
              ]"
            />
          </template>
          <EChart :option="trendOption" :height="280" />
        </PanelCard>
        <PanelCard title="跟进方式" :sub="period.short" span="4">
          <EChart :option="typeOption" :height="280" />
        </PanelCard>
      </div>

      <div class="grid">
        <PanelCard title="销售 × 周 跟进热力" sub="近 8 周 · 次。连续变浅的行，是活动量在下滑的人" span="7">
          <EChart :option="heatOpt" :height="heatHeight" />
        </PanelCard>
        <PanelCard title="跟进强度与成交结果" span="5">
          <table class="t">
            <thead>
              <tr>
                <th>{{ period.short }}结案的商机</th>
                <th class="r">赢单（{{ won.count }}）</th>
                <th class="r">输单（{{ lost.count }}）</th>
                <th class="r">差异</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>平均跟进次数</td>
                <td class="r">{{ fmt.n(won.avgFollowups, 1) }}</td>
                <td class="r">{{ fmt.n(lost.avgFollowups, 1) }}</td>
                <td class="r"><DeltaBadge :value="delta(won.avgFollowups, lost.avgFollowups)" /></td>
              </tr>
              <tr>
                <td>其中面访次数</td>
                <td class="r">{{ fmt.n(won.avgVisits, 1) }}</td>
                <td class="r">{{ fmt.n(lost.avgVisits, 1) }}</td>
                <td class="r"><DeltaBadge :value="delta(won.avgVisits, lost.avgVisits)" /></td>
              </tr>
              <tr>
                <td>平均跟进间隔（天）</td>
                <td class="r">{{ fmt.n(won.avgGapDays, 1) }}</td>
                <td class="r">{{ fmt.n(lost.avgGapDays, 1) }}</td>
                <td class="r"><DeltaBadge :value="delta(won.avgGapDays, lost.avgGapDays, { inv: 1 })" /></td>
              </tr>
              <tr>
                <td>线索首响（中位）</td>
                <td class="r">{{ fmt.dur(won.medianRespHours) }}</td>
                <td class="r">{{ fmt.dur(lost.medianRespHours) }}</td>
                <td class="r">
                  <DeltaBadge :value="delta(won.medianRespHours, lost.medianRespHours, { inv: 1 })" />
                </td>
              </tr>
            </tbody>
          </table>
          <div class="note" style="margin-top: 10px">
            <template v-if="won.count && lost.count">
              赢单商机平均跟进 <b>{{ fmt.n(won.avgFollowups, 1) }}</b> 次、面访
              <b>{{ fmt.n(won.avgVisits, 1) }}</b> 次；输单商机只有 {{ fmt.n(lost.avgFollowups, 1) }} 次、面访
              {{ fmt.n(lost.avgVisits, 1) }}
              次。赢单走完四个阶段，跟进次数天然更多，更该看的是「面访次数」和「跟进间隔」。
            </template>
            <template v-else>本期结案样本不足。</template>
          </div>
          <h4 class="tier-title">成交客户分层回访 <span class="snap">快照</span></h4>
          <div v-for="x in data.tiers" :key="x.tier" class="tier-row">
            <span
              >{{ x.tier }} 级 <span class="lim">{{ x.touchLimitDays }} 天一访</span></span
            >
            <span class="pbar" :class="tierTone(x.onTimeRate)"
              ><i :style="{ width: (x.onTimeRate || 0) * 100 + '%' }"
            /></span>
            <span class="num val">{{ pct0(x.onTimeRate) }}　{{ x.onTime }} / {{ x.customers }} 家</span>
          </div>
        </PanelCard>
      </div>

      <div class="card" style="margin-bottom: 14px">
        <div class="hd">
          <h3>逾期未回访的成交客户</h3>
          <span class="sub"><span class="snap">快照</span> 老客户是复购和转介绍的来源，逾期越久越容易被竞品撬走</span>
          <div class="ex">
            <button class="btn" @click="exportOverdue"><SvgIcon name="dl" />导出</button>
          </div>
        </div>
        <div class="bd" style="padding-bottom: 10px">
          <ChipGroup v-model="chip" :options="data.overdue.tags" />
        </div>
        <DataTable
          remote
          clickable
          :columns="overdueCols"
          :rows="table.rows.value"
          :total="table.total.value"
          :page="table.page.value"
          :page-size="table.size"
          :sort="table.sort.value"
          empty-text="没有逾期未回访的客户"
          @change="table.onChange"
          @row-click="detail.open('customer', $event.id)"
        >
          <template #cell-tier="{ row }">
            <AppTag :tone="row.tier === 'A' ? 'acc' : row.tier === 'B' ? 'pri' : ''">{{ row.tier }} 级</AppTag>
          </template>
          <template #cell-company="{ row }">
            {{ row.company }}
            <div class="m">{{ row.industry }} · {{ row.region }}</div>
          </template>
          <template #cell-wonAmount="{ row }">
            {{ fmt.wan(row.wonAmount) }} <span class="m">{{ row.wonCount }} 单</span>
          </template>
          <template #cell-lastTouchAt="{ row }">
            <template v-if="row.lastTouchAt">{{ fmt.ymd(row.lastTouchAt) }}</template>
            <span v-else style="color: var(--bad)">从未</span>
          </template>
          <template #cell-gapDays="{ row }">{{ row.gapDays }} / {{ row.touchLimitDays }} 天</template>
          <template #cell-overdueDays="{ row }">
            <b :style="{ color: row.severe ? 'var(--bad)' : 'var(--warn)' }">{{ row.overdueDays }} 天</b>
          </template>
          <template #cell-actions="{ row }">
            <button class="btn sm" @click="dispatchVisit(row)">派回访任务</button>
          </template>
        </DataTable>
      </div>

      <div class="sec">
        <h2>销售跟进质量</h2>
        <span>{{ period.label }}</span>
        <div class="ex">
          <button class="btn sm" @click="exportCsv('销售跟进质量', repCols, repTable.sortedRows())">
            <SvgIcon name="dl" />导出
          </button>
        </div>
      </div>
      <div class="card" style="margin-bottom: 14px">
        <DataTable
          ref="repTable"
          :key="filterKey"
          row-key="repId"
          :columns="repCols"
          :rows="data.byRep"
          :default-sort="{ key: 'followups', order: 'desc' }"
        >
          <template #cell-repName="{ row }">
            {{ row.repName }} <span class="m">{{ row.teamName }}</span>
          </template>
          <template #cell-perWorkday="{ row }">
            <span :style="{ color: row.perWorkdayLow ? 'var(--bad)' : 'inherit' }">{{ fix1(row.perWorkday) }}</span>
          </template>
          <template #cell-visitRate="{ row }">
            <HeatCell :value="row.visitRate" :max="0.3" :text="pct0(row.visitRate)" />
          </template>
          <template #cell-nextPlanRate="{ row }">
            <HeatCell :value="row.nextPlanRate" :max="1" :text="pct0(row.nextPlanRate)" />
          </template>
          <template #cell-oppCoverRate="{ row }">
            <span :style="{ color: row.oppCoverRate != null && row.oppCoverRate < 0.7 ? 'var(--bad)' : 'inherit' }">{{
              pct0(row.oppCoverRate)
            }}</span>
          </template>
          <template #cell-overdueCustomers="{ row }">
            <template v-if="row.overdueCustomers">
              {{ row.overdueCustomers }} 家<template v-if="row.overdueA">
                {{ ' ' }}<span class="m">A 级 {{ row.overdueA }}</span></template
              >
            </template>
            <template v-else>0</template>
          </template>
        </DataTable>
      </div>

      <PanelCard
        title="跟进记录抽检"
        :sub="`${period.short}最近 ${SAMPLE_LIMIT} 条 · 主管抽查记录是否真实、有没有下一步`"
        flush
      >
        <template #extra>
          <label class="only"><input v-model="onlyNoNext" type="checkbox" />只看未约定下次跟进</label>
        </template>
        <DataTable
          v-if="sample"
          :key="filterKey"
          clickable
          :columns="sampleCols"
          :rows="sampleRows"
          :page-size="10"
          @row-click="detail.open(TARGET_DETAIL[$event.targetType], $event.targetId)"
        >
          <template #cell-at="{ row }"
            ><span class="num">{{ fmt.dt(row.at) }}</span></template
          >
          <template #cell-targetType="{ row }">
            <AppTag :tone="TARGET_TONE[row.targetType]">{{ row.targetTypeName }}</AppTag>
          </template>
          <template #cell-nextAt="{ row }">
            <template v-if="row.hasNext">{{ fmt.date(row.nextAt) }}</template>
            <span v-else style="color: var(--warn)">未约定</span>
          </template>
        </DataTable>
        <div v-else class="empty">加载中…</div>
      </PanelCard>
    </template>
  </PageState>
</template>

<style scoped>
.tier-title {
  margin: 14px 0 8px;
  font-size: 13px;
}
.tier-row {
  display: grid;
  grid-template-columns: 96px 1fr 150px;
  gap: 10px;
  align-items: center;
  margin-bottom: 6px;
}
.tier-row .lim {
  color: var(--ink3);
  font-size: 12px;
}
.tier-row .pbar {
  width: 100%;
  height: 8px;
}
.tier-row .val {
  text-align: right;
}
.only {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
</style>
