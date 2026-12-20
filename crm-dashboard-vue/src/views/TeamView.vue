<script setup>
/* 团队与个人
 * 汇总：GET /team/summary；个人画像抽屉：GET /team/reps/:id（见 team/RepProfileDrawer.vue） */
import { computed, ref, watch } from 'vue'
import { getTeamSummary } from '@/api/team'
import { usePageData } from '@/composables/usePageData'
import { useDetailStore } from '@/stores/detail'
import { useMetaStore } from '@/stores/meta'
import { barOption, radarOption, axisVal, legend, tooltip, PAL } from '@/charts/options'
import { fmt } from '@/utils/format'
import { exportCsv } from '@/utils/csv'
import RepProfileDrawer from './team/RepProfileDrawer.vue'
import { PROFILE_TONE } from './team/constants'

const detail = useDetailStore()
const meta = useMetaStore()
const R = computed(() => meta.rules)

const { data, loading, error, reload, params } = usePageData(getTeamSummary)
const period = computed(() => data.value.period)

// 画像抽屉里进入转介绍明细后催办、改派，会改变「转介绍未成交」等数字
watch(() => detail.version, reload)

/* ---- 团队卡片 ---- */
const TEAM_COLORS = ['#1b4f8a', '#12908a', '#e8590c']
const teamColor = (id) => {
  const i = meta.teams.findIndex((t) => t.id === id)
  return i >= 0 && i < TEAM_COLORS.length ? TEAM_COLORS[i] : PAL[(i + PAL.length) % PAL.length]
}
const PACE_TONE = { AHEAD: 'ok', ON_TRACK: '', BEHIND: 'bad' }
const PACE_COLOR = { AHEAD: 'var(--ok)', ON_TRACK: 'var(--ink)', BEHIND: 'var(--bad)' }
const barWidth = (v) => Math.min(100, (v || 0) * 100) + '%'

/* ---- 个人画像抽屉 ---- */
const personId = ref(null)
const openPerson = (repId) => (personId.value = repId)

/* ---- 排行榜 ---- */
const pct0 = (key) => (x) => fmt.pct(x[key], 0)
const rankCols = computed(() => [
  { key: 'repName', title: '销售', nowrap: true, asc: true },
  { key: 'profileName', title: '画像', nowrap: true },
  {
    key: 'wonAmount',
    title: '成交 / 目标（万）',
    align: 'right',
    nowrap: true,
    csv: (x) => x.wonAmount.toFixed(1),
  },
  { key: 'achieveRate', title: '达成率', nowrap: true, csv: pct0('achieveRate') },
  { key: 'wonCount', title: '单数', align: 'right' },
  { key: 'winRate', title: '赢单率', align: 'right', csv: pct0('winRate') },
  {
    key: 'avgAmount',
    title: '客单价',
    align: 'right',
    format: (v) => fmt.wan(v),
    csv: (x) => (x.avgAmount == null ? '' : x.avgAmount.toFixed(1)),
  },
  { key: 'leads', title: '新增线索', align: 'right', nowrap: true },
  {
    key: 'convRate',
    title: '转商机率',
    align: 'right',
    format: (v) => fmt.pct(v, 0),
    csv: pct0('convRate'),
  },
  { key: 'newOpps', title: '新增商机', align: 'right' },
  { key: 'followups', title: '跟进', align: 'right', format: (v) => fmt.n(v) },
  {
    key: 'slaRate',
    title: '首响达标',
    align: 'right',
    tip: `营销线索 ${R.value.mktSlaH} 小时 + 转介绍 ${R.value.csSlaH} 小时的合并达标率。`,
    csv: pct0('slaRate'),
  },
  {
    key: 'openAmount',
    title: '在手（万）',
    align: 'right',
    nowrap: true,
    csv: (x) => x.openAmount.toFixed(1),
  },
  { key: 'stalledCount', title: '停滞', align: 'right' },
  { key: 'openReferrals', title: '转介绍未成交', align: 'right', nowrap: true },
])
const rankTable = ref(null)
// 与原型一致：数据重新加载（切换筛选、催办或改派后刷新）时排行榜回到默认排序
const rankVersion = ref(0)
watch(data, () => rankVersion.value++)

/* ---- 活动量 × 产出 ---- */
const QUAD_LABELS = [
  { text: '高效', left: 60, top: 40 },
  { text: '明星', right: 44, top: 40 },
  { text: '双低', left: 60, bottom: 44 },
  { text: '勤奋低效', right: 44, bottom: 44 },
]
const quadOption = computed(() => {
  const q = data.value.quadrant
  return {
    grid: { left: 10, right: 30, top: 34, bottom: 8, containLabel: true },
    legend: legend(),
    tooltip: tooltip({
      trigger: 'item',
      formatter: (p) => {
        const x = p.data.point
        return (
          `<b>${x.repName}</b>　${x.profileName}<br>跟进 ${x.followups} 次 · 成交 ${fmt.wan(x.wonAmount)} 万元` +
          `<br>达成 ${fmt.pct(x.achieveRate, 0)} · 赢单率 ${fmt.pct(x.winRate, 0)}<br>在手 ${fmt.wan(x.openAmount)} 万元`
        )
      },
    }),
    xAxis: axisVal({ name: '跟进次数', nameLocation: 'middle', nameGap: 26, scale: true }),
    yAxis: axisVal({ name: '成交额（万元）' }),
    series: q.teams.map((t, i) => ({
      name: t.teamName,
      type: 'scatter',
      itemStyle: { color: teamColor(t.teamId), opacity: 0.82 },
      data: t.points.map((x) => ({
        value: [x.followups, +x.wonAmount.toFixed(1)],
        point: x,
        symbolSize: 12 + Math.sqrt(x.openAmount / q.maxOpenAmount) * 30,
      })),
      label: { show: true, formatter: (p) => p.data.point.repName, position: 'top', color: '#1c2430', fontSize: 12 },
      emphasis: { scale: false },
      // 中位数十字线只需画一次，挂在第一个系列上
      markLine: i
        ? undefined
        : {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#8a94a2', type: 'dashed' },
            label: { color: '#8a94a2', fontSize: 11 },
            data: [
              { xAxis: q.medianFollowups, label: { formatter: '跟进中位数', position: 'end' } },
              { yAxis: q.medianWonAmount, label: { formatter: '成交中位数', position: 'insideEndTop' } },
            ],
          },
    })),
    graphic: QUAD_LABELS.map(({ text, ...pos }) => ({
      type: 'text',
      ...pos,
      style: { text, fill: '#b3bcc8', fontSize: 13, fontWeight: 600 },
      silent: true,
    })),
  }
})
const onQuadClick = (e) => e.data && e.data.point && openPerson(e.data.point.repId)

/* ---- 能力对比 ---- */
const ra = ref('')
const rb = ref('')
watch(
  () => data.value && data.value.radar,
  (rd) => {
    if (!rd) return
    const has = (id) => rd.reps.some((x) => x.repId === id)
    const first = rd.reps[0] ? rd.reps[0].repId : ''
    if (!has(ra.value)) ra.value = rd.defaultRepIds[0] || first
    if (!has(rb.value)) rb.value = rd.defaultRepIds[1] || first
  },
  { immediate: true },
)
const radarOpt = computed(() => {
  const rd = data.value.radar
  const one = (id, color) => {
    const x = rd.reps.find((y) => y.repId === id)
    return x ? [{ name: x.repName, data: x.scores, color }] : []
  }
  return radarOption({
    inds: rd.dims,
    series: [
      ...one(ra.value, '#1b4f8a'),
      ...one(rb.value, '#e8590c'),
      { name: '全员均值', data: rd.average, color: '#8a94a2', dash: 1 },
    ],
  })
})

/* ---- 个人业绩的来源结构 ---- */
const mixOption = computed(() => {
  const mix = data.value.sourceMix
  return barOption({
    cats: mix.repNames,
    horiz: 1,
    barW: 14,
    unit: '',
    series: mix.series.map((s) => ({
      name: s.sourceName,
      color: (meta.source(s.source) || {}).color,
      stack: 'a',
      unit: ' 万元',
      data: s.data.map((v) => +v.toFixed(1)),
    })),
  })
})
const mixHeight = computed(() => Math.max(240, data.value.sourceMix.repNames.length * 25 + 50))
</script>

<template>
  <PageState :loading="loading" :error="error" :ready="!!data" @retry="reload">
    <template v-if="data">
      <div class="grid">
        <PanelCard
          v-for="t in data.teams"
          :key="t.teamId"
          span="4"
          :title="t.teamName"
          :sub="`${t.leader} · ${t.headcount} 人`"
          :style="{ borderTop: `3px solid ${teamColor(t.teamId)}` }"
        >
          <template #extra>
            <AppTag :tone="PACE_TONE[t.pace]">{{ t.paceName }}</AppTag>
          </template>
          <div class="team-head">
            <span class="num amt">{{ fmt.wan(t.wonAmount) }}</span>
            <span class="tg">/ {{ fmt.wan(t.target) }} 万元</span>
            <span class="num ach" :style="{ color: PACE_COLOR[t.pace] }">{{ fmt.pct(t.achieveRate, 0) }}</span>
          </div>
          <div class="kpi team-prog">
            <div class="prog">
              <i :style="{ width: barWidth(t.achieveRate), background: teamColor(t.teamId) }" />
              <em v-if="data.timeProgress < 1" :style="{ left: data.timeProgress * 100 + '%' }" title="时间进度" />
            </div>
          </div>
          <div class="mini m3" style="margin-top: 12px">
            <div>
              <span>赢单率</span><b>{{ fmt.pct(t.winRate, 0) }}</b>
            </div>
            <div>
              <span>人均成交（万）</span><b>{{ fmt.wan(t.wonAmountPerRep) }}</b>
            </div>
            <div>
              <span>人均跟进（次）</span><b>{{ fmt.n(t.followupsPerRep) }}</b>
            </div>
          </div>
          <div class="mini m3" style="margin-top: -1px">
            <div>
              <span>在手（万）</span><b>{{ fmt.wan(t.openAmount) }}</b>
            </div>
            <div>
              <span>停滞商机</span
              ><b :style="{ color: t.stalledCount >= 10 ? 'var(--bad)' : 'inherit' }">{{ t.stalledCount }}</b>
            </div>
            <div>
              <span>转介绍 24h 达标</span
              ><b :style="{ color: t.referralSlaRate != null && t.referralSlaRate < 0.7 ? 'var(--bad)' : 'inherit' }">{{
                fmt.pct(t.referralSlaRate, 0)
              }}</b>
            </div>
          </div>
        </PanelCard>
      </div>

      <div class="sec">
        <h2>销售排行榜</h2>
        <span>{{ period.label }} · 点击表头排序，点击一行看个人画像</span>
        <div class="ex">
          <button class="btn sm" @click="exportCsv('销售个人业绩', rankCols, rankTable.sortedRows())">
            <SvgIcon name="dl" />导出
          </button>
        </div>
      </div>
      <div class="card" style="margin-bottom: 14px">
        <DataTable
          ref="rankTable"
          :key="rankVersion"
          clickable
          row-key="repId"
          :columns="rankCols"
          :rows="data.reps"
          :default-sort="{ key: 'wonAmount', order: 'desc' }"
          @row-click="openPerson($event.repId)"
        >
          <template #cell-repName="{ row }">
            {{ row.repName }} <span class="m">{{ row.teamName }}</span>
          </template>
          <template #cell-profileName="{ row }">
            <AppTag :tone="PROFILE_TONE[row.profile]">{{ row.profileName }}</AppTag>
          </template>
          <template #cell-wonAmount="{ row }">
            {{ fmt.wan(row.wonAmount) }} <span class="m">/ {{ fmt.wan(row.target) }}</span>
          </template>
          <template #cell-achieveRate="{ row }"><ProgressBar ach :value="row.achieveRate" /></template>
          <template #cell-winRate="{ row }">
            <HeatCell :value="row.winRate" :max="0.6" :text="fmt.pct(row.winRate, 0)" />
          </template>
          <template #cell-leads="{ row }">
            {{ row.leads }} <span class="m">自拓 {{ row.selfLeads }}</span>
          </template>
          <template #cell-slaRate="{ row }">
            <span :style="{ color: row.slaRate != null && row.slaRate < 0.6 ? 'var(--bad)' : 'inherit' }">{{
              fmt.pct(row.slaRate, 0)
            }}</span>
          </template>
          <template #cell-openAmount="{ row }">
            {{ fmt.wan(row.openAmount) }} <span class="m">{{ row.openCount }} 个</span>
          </template>
          <template #cell-stalledCount="{ row }">
            <b v-if="row.stalledCount >= 4" style="color: var(--bad)">{{ row.stalledCount }}</b>
            <template v-else>{{ row.stalledCount }}</template>
          </template>
          <template #cell-openReferrals="{ row }">
            {{ row.openReferrals }}
            <span v-if="row.highRiskReferrals" class="m" style="color: var(--bad)"
              >高风险 {{ row.highRiskReferrals }}</span
            >
          </template>
        </DataTable>
      </div>

      <div class="grid">
        <PanelCard
          title="活动量 × 产出"
          :sub="`横轴：${period.short}跟进次数；纵轴：成交额（万元）；圆越大在手商机越多`"
          tip="十字线为全员中位数。右下角是「勤奋低效」，左上角是「高效」。"
          span="7"
        >
          <EChart :option="quadOption" :height="380" @chart-click="onQuadClick" />
        </PanelCard>
        <PanelCard title="个人诊断" sub="按规则自动生成，供一对一辅导参考" span="5">
          <div class="diag">
            <div v-for="x in data.diagnoses" :key="x.repId" class="dg-item" @click="openPerson(x.repId)">
              <div class="dg-head">
                <b>{{ x.repName }}</b>
                <AppTag :tone="PROFILE_TONE[x.profile]">{{ x.profileName }}</AppTag>
                <span class="num dg-stat"
                  >达成 {{ fmt.pct(x.achieveRate, 0) }} · 跟进 {{ x.followups }} 次 · 赢单率
                  {{ fmt.pct(x.winRate, 0) }}</span
                >
              </div>
              <div class="dg-say">{{ x.advice }}</div>
              <div v-if="x.flags.length" style="margin-top: 4px">
                <template v-for="(f, i) in x.flags" :key="f">
                  {{ i ? ' ' : '' }}<AppTag tone="warn">{{ f }}</AppTag>
                </template>
              </div>
            </div>
          </div>
        </PanelCard>
      </div>

      <div class="grid">
        <PanelCard title="能力对比" sub="各项按全员最高值折算为 100" span="5">
          <template #extra>
            <select v-model="ra" class="sel">
              <option v-for="x in data.radar.reps" :key="x.repId" :value="x.repId">{{ x.repName }}</option>
            </select>
            <span style="color: var(--ink3)">对比</span>
            <select v-model="rb" class="sel">
              <option v-for="x in data.radar.reps" :key="x.repId" :value="x.repId">{{ x.repName }}</option>
            </select>
          </template>
          <EChart :option="radarOpt" :height="330" />
        </PanelCard>
        <PanelCard
          title="个人业绩的来源结构"
          :sub="`${period.short}成交额 · 万元。过度依赖单一来源的销售，抗风险能力弱`"
          span="7"
        >
          <EChart :option="mixOption" :height="mixHeight" />
        </PanelCard>
      </div>

      <RepProfileDrawer v-if="personId" :key="personId" :rep-id="personId" :params="params" @close="personId = null" />
    </template>
  </PageState>
</template>

<style scoped>
.team-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.team-head .amt {
  font-size: 26px;
  font-weight: 600;
}
.team-head .tg {
  color: var(--ink2);
}
.team-head .ach {
  margin-left: auto;
  font-size: 18px;
  font-weight: 600;
}
.team-prog {
  border: 0;
  padding: 0;
}
.team-prog .prog {
  height: 7px;
}
.diag {
  max-height: 380px;
  overflow: auto;
  margin: -4px -4px 0 0;
  padding-right: 4px;
}
.dg-item {
  padding: 9px 0;
  border-bottom: 1px dashed var(--line);
  cursor: pointer;
}
.dg-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.dg-stat {
  color: var(--ink2);
  font-size: 12px;
}
.dg-say {
  color: var(--ink2);
  font-size: 12.5px;
  margin-top: 3px;
}
</style>
