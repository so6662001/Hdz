<script setup>
/* 商机推进
 * 汇总：GET /pipeline/summary；在手商机清单：GET /pipeline/opportunities（后端分页）
 * 操作：快捷筛选、搜索、排序、翻页、导出、点行看商机明细 */
import { computed, ref, watch } from 'vue'
import { getPipelineSummary, getOpenOpportunities, exportOpenOpportunities } from '@/api/pipeline'
import { usePageData } from '@/composables/usePageData'
import { useRemoteTable } from '@/composables/useRemoteTable'
import { useDetailStore } from '@/stores/detail'
import { useMetaStore } from '@/stores/meta'
import { barOption, heatOption, waterfallOption } from '@/charts/options'
import { fmt, delta } from '@/utils/format'
import { saveExport } from '@/utils/csv'

const detail = useDetailStore()
const meta = useMetaStore()
const R = computed(() => meta.rules)

const { data, loading, error, reload, params } = usePageData(getPipelineSummary)
const period = computed(() => data.value.period)
const open = computed(() => data.value.open)
const cov = computed(() => data.value.coverage)
const fc = computed(() => data.value.forecast)
const flow = computed(() => data.value.flow)
const lost = computed(() => data.value.lost)

/* ---- 指标卡 ---- */
const weightedTip = computed(
  () =>
    `Σ 商机金额 × 阶段赢率：${open.value.stages.map((s) => `${s.stageName} ${fmt.pct(s.winProb, 0)}`).join(' / ')}。`,
)
// 覆盖率只在有「剩余目标」概念的区间展示；低于 3 倍着色提醒
const covShown = computed(() => cov.value.live && cov.value.target != null)
const covValue = computed(() => (!covShown.value ? '—' : cov.value.remainTarget ? cov.value.rate.toFixed(1) : '已达成'))

/* ---- 在手管道 ---- */
const stageBarMax = computed(() => Math.max(1, ...open.value.stages.map((s) => s.amount)))

/* ---- 期末预测：条形按「目标」与「乐观预测」中较大者留 4% 余量定比例 ---- */
const fcBar = computed(() => {
  const f = fc.value
  if (!f.available) return null
  const max = Math.max(f.target, f.optimisticAmount) * 1.04
  const w = (v) => ((v / max) * 100).toFixed(2) + '%'
  return {
    won: w(f.wonAmount),
    commit: w(f.commitAmount),
    push: w(f.pushAmount),
    target: w(f.target),
    labelLeft: f.target / max > 0.8,
  }
})

/* ---- 在手商机清单 ---- */
const tag = ref('stall')
const keywordInput = ref('')
const keyword = ref('')
let kwTimer = null
watch(keywordInput, (v) => {
  clearTimeout(kwTimer)
  kwTimer = setTimeout(() => (keyword.value = v.trim()), 200)
})
const listParams = computed(() => ({
  teamId: params.value.teamId,
  repId: params.value.repId,
  source: params.value.source,
  tag: tag.value,
  keyword: keyword.value,
}))
// 不指定排序：接口默认按金额从大到小
const table = useRemoteTable(getOpenOpportunities, listParams, { size: 10 })

const oppCols = [
  { key: 'health', title: '健康度', nowrap: true },
  { key: 'company', title: '客户', asc: true },
  { key: 'source', title: '来源' },
  { key: 'ownerName', title: '销售', nowrap: true, asc: true },
  { key: 'stageName', title: '阶段', nowrap: true, sortKey: 'stage' },
  { key: 'amount', title: '金额（万元）', align: 'right' },
  { key: 'dwellDays', title: '阶段停留 / 标准', align: 'right', sortKey: 'dwell' },
  { key: 'lastFollowAt', title: '最近跟进', align: 'right', sortKey: 'lastFollow' },
  { key: 'nextPlanAt', title: '下次计划', align: 'right', sortKey: 'nextPlan' },
  { key: 'createdAt', title: '创建', align: 'right' },
]
const HEALTH_TONE = { stall: 'bad', over: 'warn', ok: 'ok' }
const dwellColor = (h) =>
  h.dwellDays > h.stdDays * R.value.stallX ? 'var(--bad)' : h.dwellDays > h.stdDays ? 'var(--warn)' : 'inherit'
const followColor = (h) =>
  h.noFollowDays > R.value.oppNoFollowD ? 'var(--bad)' : h.noFollowDays > 7 ? 'var(--warn)' : 'inherit'

async function exportOpen() {
  saveExport(await exportOpenOpportunities(table.query()), '在手商机清单', table.total.value)
}

/* ---- 图表 ---- */
const passOption = computed(() => {
  const st = data.value.stagePass.stages
  return barOption({
    cats: st.map((s) => `${s.stageName}\n→ ${s.nextName}`),
    pct: 1,
    max: 1,
    y2: { unit: '天' },
    barW: 34,
    series: [
      { name: '通过率', color: '#1b4f8a', label: 1, data: st.map((s) => s.passRate) },
      {
        name: '实际平均停留',
        line: 1,
        y2: 1,
        color: '#e8590c',
        unit: ' 天',
        data: st.map((s) => s.avgDwellDays),
      },
      {
        name: '标准时长',
        line: 1,
        y2: 1,
        dash: 1,
        color: '#8a94a2',
        unit: ' 天',
        data: st.map((s) => s.stdDays),
      },
    ],
  })
})

const flowOption = computed(() => {
  const f = flow.value
  return waterfallOption({
    unit: '万元',
    items: [
      { name: '期初在手', value: f.beginAmount, total: 1 },
      { name: '新增商机', value: f.newAmount, note: f.newCount + ' 个' },
      { name: '赢单', value: -f.wonAmount, note: f.wonCount + ' 单' },
      { name: '输单', value: -f.lostAmount, note: f.lostCount + ' 单' },
      { name: period.value.closed ? '期末在手' : '当前在手', value: f.endAmount, total: 1 },
    ],
  })
})

const whyOption = computed(() => {
  const rs = lost.value.reasons
  return barOption({
    cats: rs.map((x) => x.name),
    horiz: 1,
    legend: false,
    barW: 14,
    grid: { right: 92 },
    series: [
      {
        name: '输单数',
        data: rs.map((x) => ({ value: x.count, itemStyle: { color: x.avoidable ? '#c92a2a' : '#7a8aa0' } })),
        label: (v, i) => `${v} 单 / ${fmt.wan(rs[i].amount)} 万`,
      },
    ],
  })
})

const whereOption = computed(() => {
  const m = lost.value.byStage
  return barOption({
    cats: m.stages,
    barW: 26,
    series: m.series.map((s) => ({
      name: s.sourceName,
      color: (meta.source(s.source) || {}).color,
      stack: 'a',
      data: s.data,
    })),
  })
})

const lostCols = [
  { key: 'company', title: '客户', sortable: false },
  { key: 'lostReason', title: '原因', sortable: false },
  { key: 'amount', title: '万元', align: 'right', sortable: false, format: (v) => fmt.wan(v) },
]

const heatHeight = computed(() => Math.max(200, data.value.repStage.reps.length * 30 + 50))
const heatOpt = computed(() => {
  const m = data.value.repStage
  const cells = []
  let max = 1
  m.reps.forEach((rep, y) =>
    rep.amounts.forEach((a, x) => {
      const v = Math.round(a)
      max = Math.max(max, v)
      cells.push([x, y, v])
    }),
  )
  return heatOption({
    xs: m.stages,
    ys: m.reps.map((rep) => `${rep.repName}（${rep.openCount} 个）`),
    data: cells,
    max,
    fmt: (v) => (v ? fmt.n(v) : ''),
  })
})
</script>

<template>
  <PageState :loading="loading" :error="error" :ready="!!data" @retry="reload">
    <template v-if="data">
      <div class="kpis n8">
        <KpiCard
          tone="pri"
          label="在手商机"
          snap
          :value="fmt.wan(open.amount)"
          unit="万元"
          :foot="`${open.count} 个 · 均 ${fmt.wan(open.avgAmount)} 万`"
        />
        <KpiCard
          label="加权预测"
          snap
          :tip="weightedTip"
          :value="fmt.wan(open.weightedAmount)"
          unit="万元"
          :foot="`占在手 ${fmt.pct(open.weightedRate, 0)}`"
        />
        <KpiCard
          :tone="cov.rate != null && cov.rate < 3 ? 'warn' : ''"
          label="管道覆盖率"
          tip="在手商机金额 ÷（目标 − 已成交）。经验上至少要 3 倍才稳。"
          :value="covValue"
          :unit="cov.live && cov.remainTarget ? '倍' : ''"
          :foot="covShown ? `剩余目标 ${fmt.wan(cov.remainTarget)} 万元` : '仅本月 / 本季度 / 今年'"
        />
        <KpiCard
          label="新增商机"
          :value="fmt.n(flow.newCount)"
          unit="个"
          :delta="delta(flow.newCount, flow.newCountPrev)"
          :foot="`${fmt.wan(flow.newAmount)} 万元`"
        />
        <KpiCard
          label="赢单"
          :value="fmt.wan(flow.wonAmount)"
          unit="万元"
          :delta="delta(flow.wonAmount, flow.wonAmountPrev)"
          :foot="`${flow.wonCount} 单`"
        />
        <KpiCard
          label="输单"
          :value="fmt.wan(flow.lostAmount)"
          unit="万元"
          :delta="delta(flow.lostAmount, flow.lostAmountPrev, { inv: 1 })"
          :foot="`${flow.lostCount} 单 · 赢单率 ${fmt.pct(flow.winRate, 0)}`"
        />
        <KpiCard
          tone="bad"
          label="停滞商机"
          snap
          :tip="`当前阶段停留超过标准时长 ${R.stallX} 倍，或超过 ${R.oppNoFollowD} 天没有任何跟进。`"
          :value="open.stallCount"
          unit="个"
          :foot="`${fmt.wan(open.stallAmount)} 万元 · 占在手 ${fmt.pct(open.stallRate, 0)}`"
        />
        <KpiCard
          tone="warn"
          label="阶段超期"
          snap
          tip="当前阶段停留超过标准时长，但尚未达到停滞。"
          :value="open.overCount"
          unit="个"
          :foot="`${fmt.wan(open.overAmount)} 万元`"
        />
      </div>

      <div class="grid">
        <PanelCard title="在手管道" span="6" flush>
          <template #sub><span class="snap">快照</span></template>
          <table class="t">
            <thead>
              <tr>
                <th>阶段</th>
                <th class="r">个数</th>
                <th>金额（万元）</th>
                <th class="r">平均停留 / 标准</th>
                <th class="r">超期</th>
                <th class="r">停滞</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in open.stages" :key="s.stageId">
                <td class="nw">
                  {{ s.stageName }}
                  <div class="m">赢率 {{ fmt.pct(s.winProb, 0) }}</div>
                </td>
                <td class="r">{{ s.count }}</td>
                <td class="nw">
                  <span class="pbar" style="width: 110px"
                    ><i :style="{ width: (s.amount / stageBarMax) * 100 + '%' }" /></span
                  ><span class="num">{{ fmt.wan(s.amount) }}</span>
                </td>
                <td class="r">
                  <span :style="{ color: s.avgDwellDays > s.stdDays ? 'var(--bad)' : 'inherit' }">{{
                    s.avgDwellDays == null ? '—' : s.avgDwellDays.toFixed(0)
                  }}</span>
                  / {{ s.stdDays }} 天
                </td>
                <td class="r">
                  <span v-if="s.overCount" style="color: var(--warn)">{{ s.overCount }}</span>
                  <template v-else>0</template>
                </td>
                <td class="r">
                  <b v-if="s.stallCount" style="color: var(--bad)">{{ s.stallCount }}</b>
                  <template v-else>0</template>
                </td>
              </tr>
              <tr class="sum">
                <td>合计</td>
                <td class="r">{{ open.count }}</td>
                <td>
                  <span class="num">{{ fmt.wan(open.amount) }}</span>
                </td>
                <td />
                <td class="r">{{ open.overCount }}</td>
                <td class="r">{{ open.stallCount }}</td>
              </tr>
            </tbody>
          </table>
        </PanelCard>

        <PanelCard title="期末预测" :sub="cov.live ? `${period.short} · 万元` : ''" span="6">
          <div v-if="!fc.available" class="empty">{{ fc.reason }}</div>
          <template v-else>
            <div class="fc">
              <i :style="{ width: fcBar.won, background: '#1b4f8a' }" />
              <i :style="{ width: fcBar.commit, background: '#5b8ac0' }" />
              <i :style="{ width: fcBar.push, background: '#b9cde3' }" />
              <em :class="{ r: fcBar.labelLeft }" :style="{ left: fcBar.target }">
                <span>目标 {{ fmt.wan(fc.target) }}</span>
              </em>
            </div>
            <div class="fc-legend">
              <span
                ><i class="dot" style="background: #1b4f8a" />已成交
                <b class="num">{{ fmt.wan(fc.wonAmount) }}</b></span
              >
              <span
                ><i class="dot" style="background: #5b8ac0" />承诺（{{ fc.commitStageName }} ×
                {{ fmt.pct(fc.commitProb, 0) }}）<b class="num">{{ fmt.wan(fc.commitAmount) }}</b></span
              >
              <span
                ><i class="dot" style="background: #b9cde3" />冲刺（{{ fc.pushStageName }} ×
                {{ fmt.pct(fc.pushProb, 0) }}）<b class="num">{{ fmt.wan(fc.pushAmount) }}</b></span
              >
            </div>
            <div class="mini m3" style="margin-top: 12px">
              <div>
                <span>保守预测（已成交 + 承诺）</span>
                <b :style="{ color: fc.reached ? 'var(--ok)' : 'var(--warn)' }"
                  >{{ fmt.wan(fc.conservativeAmount) }} · {{ fmt.pct(fc.conservativeRate, 0) }}</b
                >
              </div>
              <div>
                <span>乐观预测（再加冲刺）</span>
                <b>{{ fmt.wan(fc.optimisticAmount) }} · {{ fmt.pct(fc.optimisticRate, 0) }}</b>
              </div>
              <div>
                <span>{{ fc.reached ? '保守口径已覆盖目标' : '保守口径缺口' }}</span>
                <b>{{ fc.reached ? '—' : fmt.wan(fc.gapAmount) + ' 万元' }}</b>
              </div>
            </div>
            <div class="note" style="margin-top: 10px">预测不计入停滞商机。{{ fc.advice }}</div>
          </template>
        </PanelCard>
      </div>

      <div class="grid">
        <PanelCard
          title="阶段通过率与停留时长"
          :sub="`${period.short}结案的 ${data.stagePass.closedCount} 个商机`"
          tip="通过率 = 进入下一阶段（或赢单）的商机数 ÷ 到达本阶段的商机数。停留时长只统计走出本阶段的商机。"
          span="6"
        >
          <EChart :option="passOption" :height="270" />
        </PanelCard>
        <PanelCard
          title="管道流量"
          :sub="`${period.short} · 万元`"
          tip="期初在手 + 新增 − 赢单 − 输单 = 期末在手。新增小于流出时，管道在变薄。"
          span="6"
        >
          <EChart :option="flowOption" :height="270" />
        </PanelCard>
      </div>

      <div class="card" style="margin-bottom: 14px">
        <div class="hd">
          <h3>在手商机清单</h3>
          <span class="sub"><span class="snap">快照</span> 点击一行查看阶段轨迹与跟进记录</span>
          <div class="ex">
            <input v-model="keywordInput" class="inp" placeholder="搜索客户 / 销售" style="width: 170px" />
            <button class="btn" @click="exportOpen"><SvgIcon name="dl" />导出</button>
          </div>
        </div>
        <div class="bd" style="padding-bottom: 10px">
          <ChipGroup v-model="tag" :options="open.tags" />
        </div>
        <DataTable
          remote
          clickable
          :columns="oppCols"
          :rows="table.rows.value"
          :total="table.total.value"
          :page="table.page.value"
          :page-size="table.size"
          :sort="table.sort.value"
          empty-text="没有符合条件的商机"
          @change="table.onChange"
          @row-click="detail.open('opp', $event.id)"
        >
          <template #cell-health="{ row }">
            <AppTag :tone="HEALTH_TONE[row.health.level]">{{ row.health.levelName }}</AppTag>
          </template>
          <template #cell-company="{ row }">
            {{ row.company }}
            <div class="m">{{ row.product }} · {{ row.isOldCustomer ? '老客户' : '新客户' }}</div>
          </template>
          <template #cell-source="{ row }"><SourceTag :source="row.source" /></template>
          <template #cell-stageName="{ row }">
            <AppTag tone="pri">{{ row.stageName }}</AppTag>
          </template>
          <template #cell-amount="{ row }">{{ fmt.wan(row.amount) }}</template>
          <template #cell-dwellDays="{ row }">
            <span :style="{ color: dwellColor(row.health) }">{{ Math.floor(row.health.dwellDays) }}</span>
            / {{ row.health.stdDays }} 天
          </template>
          <template #cell-lastFollowAt="{ row }">
            <span :style="{ color: followColor(row.health) }">{{ fmt.ago(row.lastFollowAt) }}</span>
          </template>
          <template #cell-nextPlanAt="{ row }">
            <span v-if="row.nextPlanAt" :style="{ color: row.nextPlanLate ? 'var(--warn)' : 'inherit' }">{{
              fmt.date(row.nextPlanAt)
            }}</span>
            <span v-else style="color: var(--warn)">未约定</span>
          </template>
          <template #cell-createdAt="{ row }">{{ fmt.date(row.createdAt) }}</template>
        </DataTable>
      </div>

      <div class="sec">
        <h2>输单复盘</h2>
        <span>{{ period.short }}输单 {{ lost.count }} 个、{{ fmt.wan(lost.amount) }} 万元</span>
      </div>
      <div class="grid">
        <PanelCard title="输单原因" span="4">
          <EChart :option="whyOption" :height="270" />
        </PanelCard>
        <PanelCard title="输在哪个阶段" sub="按来源" span="4">
          <EChart :option="whereOption" :height="230" />
          <div class="note">
            <template v-if="lost.topStage">
              <b>{{ fmt.pct(lost.topStage.rate, 0) }}</b> 的输单发生在「{{
                lost.topStage.stageName
              }}」阶段。因「跟进不及时」输掉 <b>{{ lost.avoidableCount }}</b> 单、{{ fmt.wan(lost.avoidableAmount) }}
              万元，属于可避免损失。
            </template>
            <template v-else>本期没有输单。</template>
          </div>
        </PanelCard>
        <PanelCard title="最大的 6 笔输单" span="4" flush>
          <DataTable
            clickable
            :columns="lostCols"
            :rows="lost.top"
            empty-text="本期没有输单"
            @row-click="detail.open('opp', $event.id)"
          >
            <template #cell-company="{ row }">
              {{ row.company }}
              <div class="m">{{ row.ownerName }} · {{ row.lostStageName }}</div>
            </template>
            <template #cell-lostReason="{ row }">
              <span :style="{ color: row.avoidable ? 'var(--bad)' : 'inherit' }">{{ row.lostReason }}</span>
            </template>
          </DataTable>
        </PanelCard>
      </div>

      <div class="sec">
        <h2>销售 × 阶段</h2>
        <span
          ><span class="snap">快照</span> 在手商机金额（万元）。看谁的管道集中在前段（远水）、谁集中在后段（近水）</span
        >
      </div>
      <div class="card">
        <div class="bd"><EChart :option="heatOpt" :height="heatHeight" /></div>
      </div>
    </template>
  </PageState>
</template>

<style scoped>
.fc {
  position: relative;
  height: 34px;
  background: var(--line2);
  border-radius: 3px;
  display: flex;
  overflow: visible;
  margin: 26px 0 8px;
}
.fc i {
  display: block;
  height: 100%;
}
.fc i:first-child {
  border-radius: 3px 0 0 3px;
}
.fc em {
  position: absolute;
  top: -20px;
  bottom: -6px;
  width: 0;
  border-left: 2px dashed var(--ink);
  font-style: normal;
}
.fc em span {
  position: absolute;
  top: -2px;
  left: 6px;
  white-space: nowrap;
  font-size: 12px;
  color: var(--ink);
}
.fc em.r span {
  left: auto;
  right: 6px;
}
.fc-legend {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: var(--ink2);
}
</style>
