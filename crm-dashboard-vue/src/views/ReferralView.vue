<script setup>
/* 转介绍专项
 * 汇总：GET /referrals/summary；未成交清单：GET /referrals/open（后端分页）
 * 操作：催办、改派、一键催办高风险、导出 */
import { computed, ref, watch } from 'vue'
import {
  getReferralSummary,
  getOpenReferrals,
  exportOpenReferrals,
  urgeReferrals,
  urgeHighRiskReferrals,
} from '@/api/referral'
import { usePageData } from '@/composables/usePageData'
import { useRemoteTable } from '@/composables/useRemoteTable'
import { useDetailStore } from '@/stores/detail'
import { useFilterStore } from '@/stores/filter'
import { useMetaStore } from '@/stores/meta'
import { toast } from '@/composables/useToast'
import { barOption } from '@/charts/options'
import { fmt, delta } from '@/utils/format'
import { exportCsv, saveExport } from '@/utils/csv'

const detail = useDetailStore()
const filter = useFilterStore()
const meta = useMetaStore()
const R = computed(() => meta.rules)

const { data, loading, error, reload, params, filterKey } = usePageData(getReferralSummary)
const open = computed(() => data.value.open)
const eff = computed(() => data.value.effect)
const period = computed(() => data.value.period)

/* ---- 未成交清单 ---- */
const tag = ref('all')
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
  tag: tag.value,
  keyword: keyword.value,
}))
const table = useRemoteTable(getOpenReferrals, listParams, { size: 12, sort: { key: 'risk', order: 'desc' } })

const openCols = [
  { key: 'risk', title: '风险', nowrap: true },
  { key: 'company', title: '客户', asc: true },
  { key: 'referrerName', title: '转介绍人', nowrap: true, asc: true },
  { key: 'createdAt', title: '提交日期', nowrap: true },
  { key: 'ageDays', title: '账龄', align: 'right' },
  { key: 'ownerName', title: '接收销售', nowrap: true, asc: true },
  { key: 'status', title: '状态 / 阶段', nowrap: true },
  { key: 'amount', title: '金额（万元）', align: 'right' },
  { key: 'lastFollowAt', title: '最近跟进', align: 'right', sortKey: 'lastFollow' },
  { key: 'reasons', title: '风险原因', sortable: false },
  { key: 'actions', title: '操作', nowrap: true, sortable: false },
]
const followColor = (c) =>
  c.noFollowDays > R.value.refFollowRiskD
    ? 'var(--bad)'
    : c.noFollowDays > R.value.refFollowWarnD
      ? 'var(--warn)'
      : 'inherit'

// 催办、改派成功后刷新汇总和清单
watch(
  () => detail.version,
  () => {
    reload()
    table.load()
  },
)

const urgeToast = (res) =>
  toast(
    `已向 ${res.repNames.slice(0, 3).join('、')}${res.repNames.length > 3 ? ' 等 ' + res.repNames.length + ' 人' : ''}发送催办（企业微信 + CRM 待办），并抄送其主管`,
  )

async function urge(row) {
  urgeToast(await urgeReferrals([row.id]))
  detail.touch()
}

async function urgeHighRisk() {
  urgeToast(await urgeHighRiskReferrals({ teamId: params.value.teamId, repId: params.value.repId }))
  detail.touch()
}

async function exportOpen() {
  saveExport(await exportOpenReferrals(table.query()), '转介绍未成交清单', table.total.value)
}

/* ---- 图表 ---- */
const ST_COLOR = { UNASSIGNED: '#c92a2a', UNCONTACTED: '#e8590c', LEAD_FOLLOWING: '#f0a36b', OPP_OPEN: '#1b4f8a' }

const ageOption = computed(() =>
  barOption({
    cats: open.value.ageMatrix.ages,
    barW: 34,
    series: open.value.ageMatrix.series.map((s) => ({
      name: s.statusName,
      stack: 'a',
      color: ST_COLOR[s.status],
      label: 1,
      data: s.data,
    })),
  }),
)

const whyOption = computed(() =>
  barOption({
    cats: open.value.reasons.map((x) => x.name),
    horiz: 1,
    legend: false,
    barW: 14,
    grid: { right: 40 },
    series: [
      {
        name: '条数',
        label: 1,
        data: open.value.reasons.map((x) => ({
          value: x.count,
          itemStyle: { color: x.level >= 3 ? '#c92a2a' : '#d99000' },
        })),
      },
    ],
  }),
)

const respOption = computed(() => {
  const bk = data.value.respEffect.buckets
  return barOption({
    cats: bk.map((b) => `${b.name}\n${b.count} 条`),
    pct: 1,
    barW: 30,
    series: [
      { name: '转商机率', color: '#8fb1d6', label: 1, data: bk.map((b) => b.convRate) },
      { name: '成交率', color: '#e8590c', label: 1, data: bk.map((b) => b.wonRate) },
    ],
  })
})

const trendOption = computed(() => {
  const t = data.value.trend
  return barOption({
    cats: t.map((m) => m.label + (m.current ? '*' : '')),
    y2: { pct: 1, max: 1 },
    barW: 14,
    series: [
      { name: '转介绍线索数', color: '#f0a36b', data: t.map((m) => m.leads) },
      { name: '成交单数', color: '#1b4f8a', data: t.map((m) => m.wonCount) },
      { name: '24 小时首联达标率', line: 1, y2: 1, color: '#1c2430', data: t.map((m) => m.firstContactRate) },
    ],
  })
})

const LOST_COLOR = {
  RECYCLED: '#c92a2a',
  LOST_SLOW: '#e8590c',
  LOST_OTHER: '#7a8aa0',
  UNCONVERTED: '#a9b4c2',
  INVALID: '#cfd6df',
}
const lostOption = computed(() => {
  const kinds = data.value.lost.kinds
  return barOption({
    cats: kinds.map((k) => k.name),
    horiz: 1,
    legend: false,
    barW: 18,
    grid: { right: 110 },
    series: [
      {
        name: '条数',
        data: kinds.map((k) => ({ value: k.count, itemStyle: { color: LOST_COLOR[k.key] } })),
        label: (v, i) => `${v} 条 / ${fmt.wan(kinds[i].amount)} 万`,
      },
    ],
  })
})

/* ---- 同期群流转 ---- */
const flow = computed(() => {
  const f = data.value.flow
  return [
    { n: f.submitted, l: '客服提交', s: '转介绍线索', next: 'arw' },
    {
      cls: 'open',
      n: f.waiting,
      l: '待分配 / 待首联',
      s: `分配 ${R.value.csAssignH} 小时 · 首联 ${R.value.csSlaH} 小时`,
      next: 'split',
    },
    { cls: 'open', n: f.leadFollowing, l: '线索跟进中', s: '已首联，尚未转商机', next: 'split' },
    { cls: 'open', n: f.oppOpen, l: '商机推进中', s: `${fmt.wan(f.oppOpenAmount)} 万元`, next: 'arw' },
    {
      cls: 'won',
      n: f.won,
      l: '已成交',
      s: `${fmt.wan(f.wonAmount)} 万元 · 成交率 ${fmt.pct(f.wonRate, 0)}`,
      next: 'split',
    },
    { cls: 'lost', n: f.lost, l: '已输单', s: '商机阶段流失', next: 'split' },
    { cls: 'lost', n: f.unconverted, l: '未转化关闭', s: '有效但未形成商机', next: 'split' },
    { cls: 'lost', n: f.invalid, l: '无效关闭', s: '需求不真实等', next: 'split' },
    { cls: 'lost', n: f.recycled, l: '超期回收', s: `${R.value.leadRecycleD} 天没人联系` },
  ]
})

/* ---- 按接收销售 / 按客服 ---- */
const repCols = [
  { key: 'repName', title: '销售', nowrap: true, asc: true },
  { key: 'received', title: '接收', align: 'right' },
  {
    key: 'firstContactRate',
    title: '24h 首联达标',
    align: 'right',
    tip: '底色越红代表达标率越低。',
    csv: (x) => fmt.pct(x.firstContactRate, 0),
  },
  {
    key: 'medianRespHours',
    title: '中位首响',
    align: 'right',
    format: (v) => fmt.dur(v),
    csv: (x) => fmt.dur(x.medianRespHours),
  },
  {
    key: 'convRate',
    title: '转商机率',
    align: 'right',
    format: (v) => fmt.pct(v, 0),
    csv: (x) => fmt.pct(x.convRate, 0),
  },
  { key: 'wonCount', title: '成交', align: 'right' },
  {
    key: 'feedbackRate',
    title: '回执率',
    align: 'right',
    format: (v) => fmt.pct(v, 0),
    csv: (x) => fmt.pct(x.feedbackRate, 0),
  },
  { key: 'recycled', title: '超期回收', align: 'right' },
  { key: 'open', title: '未成交在手', align: 'right' },
  { key: 'highRisk', title: '高风险', align: 'right' },
]
const csCols = [
  { key: 'csName', title: '客服', nowrap: true, asc: true },
  { key: 'referred', title: '转介绍', align: 'right' },
  {
    key: 'validRate',
    title: '有效率',
    align: 'right',
    format: (v) => fmt.pct(v, 0),
    csv: (x) => fmt.pct(x.validRate, 0),
  },
  {
    key: 'convRate',
    title: '转商机率',
    align: 'right',
    format: (v) => fmt.pct(v, 0),
    csv: (x) => fmt.pct(x.convRate, 0),
  },
  { key: 'wonAmount', title: '成交', align: 'right', csv: (x) => x.wonAmount.toFixed(1) },
  {
    key: 'feedbackRate',
    title: '收到回执',
    align: 'right',
    format: (v) => fmt.pct(v, 0),
    csv: (x) => fmt.pct(x.feedbackRate, 0),
  },
  { key: 'open', title: '未成交', align: 'right' },
  { key: 'highRisk', title: '高风险', align: 'right' },
]
const repTable = ref(null)
const csTable = ref(null)

function onlyRep(row) {
  filter.set({ repId: row.repId, teamId: row.teamId })
  window.scrollTo(0, 0)
  toast(`已切换为只看 ${row.repName}`)
}

const respNote = computed(() => {
  const { within24WonRate: a, over24WonRate: b } = data.value.respEffect
  return a && b ? { a, b, x: (a / b).toFixed(1) } : null
})
</script>

<template>
  <PageState :loading="loading" :error="error" :ready="!!data" @retry="reload">
    <template v-if="data">
      <div class="sec acc" style="margin-top: 0">
        <h2>未成交盯办</h2>
        <span><span class="snap">当前快照</span> 不随时间筛选变化 · {{ data.scopeName }}</span>
      </div>
      <div class="kpis n6">
        <KpiCard
          tone="acc"
          label="未成交在跟"
          tip="已提交、尚未成交也未关闭的转介绍：待分配 + 待首联 + 线索跟进中 + 商机推进中。"
          :value="open.total"
          unit="条"
        >
          <template #foot
            >预估金额 <b>{{ fmt.wan(open.amount) }}</b> 万元</template
          >
        </KpiCard>
        <KpiCard
          tone="bad"
          label="高风险"
          tip="超时未分配 / 超 24 小时未首联 / 超 14 天无跟进 / 商机阶段停留超过标准 2 倍。"
          :value="open.highRisk"
          unit="条"
          :foot="`${fmt.wan(open.highRiskAmount)} 万元 · 另有需关注 ${open.attention} 条`"
        />
        <KpiCard
          :tone="open.timeout ? 'warn' : ''"
          label="超时未分配 / 未首联"
          :tip="`分配时限 ${R.csAssignH} 小时，首联时限 ${R.csSlaH} 小时。`"
          :value="open.timeout"
          unit="条"
          :foot="`待分配 ${open.unassigned} · 待首联 ${open.uncontacted}`"
        />
        <KpiCard label="超 7 天无跟进" :value="open.noFollow7" unit="条">
          <template #foot
            >其中超 14 天 <b style="color: var(--bad)">{{ open.noFollow14 }}</b> 条</template
          >
        </KpiCard>
        <KpiCard
          label="账龄超 30 天"
          tip="账龄 = 今天 − 客服提交转介绍的日期。"
          :value="open.aged30"
          unit="条"
          :foot="`占未成交 ${fmt.pct(open.aged30Rate, 0)}`"
        />
        <KpiCard label="已催办待复查" :value="open.urged" unit="条" foot="催办 24 小时后自动复查" />
      </div>

      <div class="grid">
        <PanelCard title="未成交账龄 × 当前状态" sub="条" span="6">
          <EChart :option="ageOption" :height="250" />
        </PanelCard>
        <PanelCard title="风险原因分布" sub="一条转介绍可同时命中多个原因" span="6">
          <EChart :option="whyOption" :height="250" />
        </PanelCard>
      </div>

      <div class="card" style="margin-bottom: 14px">
        <div class="hd">
          <h3>未成交清单</h3>
          <span class="sub">点击一行查看完整闭环时间线</span>
          <div class="ex">
            <input v-model="keywordInput" class="inp" placeholder="搜索客户 / 销售 / 客服" style="width: 190px" />
            <button class="btn acc" @click="urgeHighRisk"><SvgIcon name="bell" />一键催办高风险</button>
            <button class="btn" @click="exportOpen"><SvgIcon name="dl" />导出</button>
          </div>
        </div>
        <div class="bd" style="padding-bottom: 10px">
          <ChipGroup v-model="tag" :options="open.tags" />
        </div>
        <DataTable
          remote
          clickable
          :columns="openCols"
          :rows="table.rows.value"
          :total="table.total.value"
          :page="table.page.value"
          :page-size="table.size"
          :sort="table.sort.value"
          empty-text="没有符合条件的转介绍"
          @change="table.onChange"
          @row-click="detail.open('referral', $event.id)"
        >
          <template #cell-risk="{ row }"><RiskTag :level="row.risk" /></template>
          <template #cell-company="{ row }">
            {{ row.company }}
            <div class="m">{{ row.sub }}{{ row.isOldCustomer ? ' · 老客户' : '' }}</div>
          </template>
          <template #cell-createdAt="{ row }"
            ><span class="num">{{ fmt.ymd(row.createdAt) }}</span></template
          >
          <template #cell-ageDays="{ row }">{{ row.ageDays }} 天</template>
          <template #cell-ownerName="{ row }">
            <template v-if="row.ownerId">{{ row.ownerName }}</template>
            <AppTag v-else tone="bad">未分配</AppTag>
          </template>
          <template #cell-status="{ row }">
            <AppTag v-if="row.stageName" tone="pri">{{ row.stageName }}</AppTag>
            <AppTag v-else :tone="row.status === 'LEAD_FOLLOWING' ? '' : 'acc'">{{ row.statusName }}</AppTag>
          </template>
          <template #cell-amount="{ row }">
            {{ fmt.wan(row.amount) }}<span v-if="row.amountEstimated" class="m"> 估</span>
          </template>
          <template #cell-lastFollowAt="{ row }">
            <span v-if="row.lastFollowAt" :style="{ color: followColor(row) }">{{ fmt.ago(row.lastFollowAt) }}</span>
            <span v-else style="color: var(--bad)">无</span>
          </template>
          <template #cell-reasons="{ row }">
            <template v-if="row.risk > 1">
              <div
                v-for="x in row.reasons.slice(0, 2)"
                :key="x"
                class="m"
                :style="{ color: row.risk >= 3 ? 'var(--bad)' : 'var(--warn)' }"
              >
                {{ x }}
              </div>
            </template>
            <span v-else class="m">推进正常</span>
            <div v-if="row.urgedAt" class="m">已催办 {{ fmt.dt(row.urgedAt) }}</div>
          </template>
          <template #cell-actions="{ row }">
            <button v-if="row.ownerId" class="btn sm" @click="urge(row)">{{ row.urgedAt ? '再催' : '催办' }}</button>
            {{ ' ' }}
            <button class="btn sm" @click="detail.openAssign(row.id)">{{ row.ownerId ? '改派' : '分配' }}</button>
          </template>
        </DataTable>
      </div>

      <div class="sec acc">
        <h2>转介绍转化效果</h2>
        <span>{{ period.label }} · {{ period.compareLabel }}</span>
      </div>
      <div class="kpis n6">
        <KpiCard
          label="转介绍线索数"
          :value="eff.leads"
          unit="条"
          :delta="delta(eff.leads, eff.leadsPrev)"
          :foot="`有效率 ${fmt.pct(eff.validRate, 0)}`"
        />
        <KpiCard label="4 小时分配达标率" :value="fmt.pct(eff.assignOnTimeRate, 0)" foot="提交 → 分配到销售" />
        <KpiCard
          :tone="eff.firstContactRate != null && eff.firstContactRate < 0.8 ? 'warn' : ''"
          label="24 小时首联达标率"
          tip="分母 = 已首联 + 已超时仍未首联；分子 = 24 小时内首联。"
          :value="fmt.pct(eff.firstContactRate, 0)"
          :delta="delta(eff.firstContactRate, eff.firstContactRatePrev, { pp: 1 })"
          :foot="`中位首响 ${fmt.dur(eff.medianRespHours)}`"
        />
        <KpiCard
          label="转介绍成交额"
          :value="fmt.wan(eff.wonAmount)"
          unit="万元"
          :delta="delta(eff.wonAmount, eff.wonAmountPrev)"
          :foot="`${eff.wonCount} 单 · 占全部成交 ${fmt.pct(eff.wonShare, 0)}`"
        />
        <KpiCard
          label="转介绍赢单率"
          :value="fmt.pct(eff.winRate, 0)"
          :delta="delta(eff.winRate, eff.winRatePrev, { pp: 1 })"
          :foot="`其他来源 ${fmt.pct(eff.otherWinRate, 0)}`"
        />
        <KpiCard
          :tone="eff.feedbackRate != null && eff.feedbackRate < 0.6 ? 'warn' : ''"
          label="销售回执率"
          tip="销售首联后在 CRM 向客服反馈进展的比例。没有回执，客服就无法答复客户，也不愿意再转介绍。"
          :value="fmt.pct(eff.feedbackRate, 0)"
          foot="首联后向客服反馈"
        />
      </div>

      <PanelCard
        title="本期提交的转介绍现在走到哪了"
        :sub="`同期群：${period.short}提交的 ${data.flow.submitted} 条`"
        style="margin-bottom: 14px"
      >
        <div class="flow">
          <template v-for="(x, i) in flow" :key="i">
            <div class="nd" :class="x.cls">
              <div class="n">{{ x.n }}</div>
              <div class="l">{{ x.l }}</div>
              <div class="s">{{ x.s }}</div>
            </div>
            <div v-if="x.next === 'arw'" class="arw"><SvgIcon name="arr" /></div>
            <div v-else-if="x.next === 'split'" class="split" />
          </template>
        </div>
      </PanelCard>

      <div class="grid">
        <PanelCard
          title="首联快慢决定成交率"
          sub="近 12 个月、已满 60 天的转介绍"
          tip="只统计提交已满 60 天的转介绍，保证它们有足够时间走完流程，各组可比。"
          span="6"
        >
          <EChart :option="respOption" :height="250" />
          <div class="note">
            <template v-if="respNote">
              24 小时内首联的转介绍成交率 <b>{{ fmt.pct(respNote.a) }}</b>，超过 24 小时的只有
              <b>{{ fmt.pct(respNote.b) }}</b>，相差
              <b>{{ respNote.x }} 倍</b>。首联时效是转介绍管理里最值得考核的一个数。
            </template>
            <template v-else>样本不足，暂无结论。</template>
          </div>
        </PanelCard>
        <PanelCard title="月度趋势" sub="转介绍数、成交单数与 24 小时首联达标率" span="6">
          <EChart :option="trendOption" :height="290" />
        </PanelCard>
      </div>

      <div class="sec acc">
        <h2>谁在接、接得怎么样</h2>
        <span>转化指标为{{ period.short }}提交的同期群；「未成交 / 高风险」为当前快照</span>
      </div>
      <div class="grid">
        <PanelCard title="按接收销售" span="7" flush>
          <template #extra>
            <button class="btn sm" @click="exportCsv('转介绍_按接收销售', repCols, repTable.sortedRows())">
              <SvgIcon name="dl" />导出
            </button>
          </template>
          <DataTable
            ref="repTable"
            :key="filterKey"
            clickable
            row-key="repId"
            :columns="repCols"
            :rows="data.byRep"
            :default-sort="{ key: 'highRisk', order: 'desc' }"
            @row-click="onlyRep"
          >
            <template #cell-repName="{ row }">
              {{ row.repName }}
              <div class="m">{{ row.teamName }}</div>
            </template>
            <template #cell-firstContactRate="{ row }">
              <HeatCell
                :value="row.firstContactRate == null ? null : 1 - row.firstContactRate"
                :max="0.7"
                :text="fmt.pct(row.firstContactRate, 0)"
                inv
              />
            </template>
            <template #cell-wonCount="{ row }">{{ row.wonCount }} 单 / {{ fmt.wan(row.wonAmount) }} 万</template>
            <template #cell-recycled="{ row }">
              <b v-if="row.recycled" style="color: var(--bad)">{{ row.recycled }}</b>
              <template v-else>0</template>
            </template>
            <template #cell-highRisk="{ row }">
              <b v-if="row.highRisk" style="color: var(--bad)">{{ row.highRisk }}</b>
              <template v-else>0</template>
            </template>
          </DataTable>
        </PanelCard>
        <PanelCard title="按客服转介绍人" sub="用于客服激励与反馈" span="5" flush>
          <template #extra>
            <button class="btn sm" @click="exportCsv('转介绍_按客服转介绍人', csCols, csTable.sortedRows())">
              <SvgIcon name="dl" />导出
            </button>
          </template>
          <DataTable
            ref="csTable"
            :key="filterKey"
            row-key="csId"
            :columns="csCols"
            :rows="data.byCs"
            :default-sort="{ key: 'referred', order: 'desc' }"
          >
            <template #cell-wonAmount="{ row }">{{ row.wonCount }} 单 / {{ fmt.wan(row.wonAmount) }} 万</template>
            <template #cell-highRisk="{ row }">
              <b v-if="row.highRisk" style="color: var(--bad)">{{ row.highRisk }}</b>
              <template v-else>0</template>
            </template>
          </DataTable>
        </PanelCard>
      </div>

      <div class="sec acc">
        <h2>流失复盘与管理机制</h2>
        <span>{{ period.short }}结束且未成交的转介绍 {{ data.lost.total }} 条</span>
      </div>
      <div class="grid">
        <PanelCard title="流失去向与原因" span="6">
          <EChart :option="lostOption" :height="270" />
          <div class="note">
            <b>可避免流失 {{ data.lost.avoidable }} 条、预估 {{ fmt.wan(data.lost.avoidableAmount) }} 万元</b
            >：「超期回收」（{{ R.leadRecycleD }}
            天无人联系）与输单原因为「跟进不及时」的商机。这部分不是客户不要，而是我们没接住。
          </div>
        </PanelCard>
        <PanelCard title="转介绍闭环机制" span="6">
          <table class="t">
            <thead>
              <tr>
                <th>环节</th>
                <th>时限 / 规则</th>
                <th>超时后系统动作</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="nw">① 分配</td>
                <td>客服提交后 {{ R.csAssignH }} 小时内分配到人</td>
                <td>提醒销售主管；主管可直接分配</td>
              </tr>
              <tr>
                <td class="nw">② 首联</td>
                <td>分配后 {{ R.csSlaH }} 小时内首次联系客户</td>
                <td>进入高风险清单，抄送主管；可一键改派</td>
              </tr>
              <tr>
                <td class="nw">③ 回执</td>
                <td>首联后在 CRM 向客服回执结果</td>
                <td>计入销售「回执率」，客服端可见</td>
              </tr>
              <tr>
                <td class="nw">④ 持续跟进</td>
                <td>未成交期间跟进间隔不超过 {{ R.refFollowWarnD }} 天</td>
                <td>{{ R.refFollowWarnD }} 天提醒销售，{{ R.refFollowRiskD }} 天升级主管并列为高风险</td>
              </tr>
              <tr>
                <td class="nw">⑤ 结案</td>
                <td>输单 / 关闭必须填写原因</td>
                <td>同步给客服转介绍人，纳入月度复盘</td>
              </tr>
              <tr>
                <td class="nw">⑥ 回收</td>
                <td>{{ R.leadRecycleD }} 天无人联系自动回收</td>
                <td>回收量计入销售考核，线索重新分配</td>
              </tr>
            </tbody>
          </table>
          <div class="note" style="margin-top: 10px">
            建议考核：销售看「24 小时首联达标率 + 回执率 + 可避免流失数」，客服看「有效转介绍数 +
            成交额」，两边都能在本页看到自己的数。
          </div>
        </PanelCard>
      </div>
    </template>
  </PageState>
</template>
