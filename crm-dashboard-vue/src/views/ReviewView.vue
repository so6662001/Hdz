<script setup>
/* 复盘报告
 * 汇总：GET /review/summary（含行动项）；行动项的增删改与恢复系统建议见 review/ReviewActions.vue */
import { computed } from 'vue'
import { getReviewSummary } from '@/api/review'
import { USE_MOCK } from '@/api/request'
import { usePageData } from '@/composables/usePageData'
import { useDetailStore } from '@/stores/detail'
import { barOption, waterfallOption } from '@/charts/options'
import { fmt, delta } from '@/utils/format'
import ReviewSection from './review/ReviewSection.vue'
import ReviewActions from './review/ReviewActions.vue'

const detail = useDetailStore()

const { data, loading, error, reload, params } = usePageData(getReviewSummary)
const period = computed(() => data.value.period)
const goal = computed(() => data.value.goal)
const attr = computed(() => data.value.attribution)
const proc = computed(() => data.value.process)
const refl = computed(() => data.value.referral)
const lost = computed(() => data.value.lost)

const print = () => window.print()

const pct0 = (v) => fmt.pct(v, 0)
const signed = (v) => `${v >= 0 ? '+' : '−'}${fmt.wan(Math.abs(v))}`
const tone = (v) => ({ color: v >= 0 ? 'var(--ok)' : 'var(--bad)' })

const wonDelta = computed(() => delta(goal.value.wonAmount, goal.value.wonAmountPrev))

/* ---- 1 目标达成 ---- */
const PACE_COLOR = { ahead: '#1f8a4c', near: '#1b4f8a', behind: '#c92a2a' }
const achHeight = computed(() => Math.max(220, goal.value.reps.length * 22 + 40))
const achOption = computed(() =>
  barOption({
    cats: goal.value.reps.map((x) => x.repName),
    horiz: 1,
    legend: false,
    pct: 1,
    barW: 12,
    grid: { right: 50 },
    series: [
      {
        name: '达成率',
        label: (v) => Math.round(v * 100) + '%',
        data: goal.value.reps.map((x) => ({
          value: +(x.achieveRate || 0).toFixed(3),
          itemStyle: { color: PACE_COLOR[x.pace] },
        })),
        ext: {
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#1c2430', type: 'dashed' },
            label: {
              formatter: period.value.closed ? '目标' : '时间进度',
              color: '#56616f',
              fontSize: 11,
              position: 'start',
            },
            data: [{ xAxis: period.value.progress }],
          },
        },
      },
    ],
  }),
)

/* ---- 2 成交额变化归因 ---- */
const FACTOR_CHANGE = {
  closedCount: (f) => `${f.valuePrev} → ${f.value} 个`,
  winRate: (f) => `${pct0(f.valuePrev)} → ${pct0(f.value)}`,
  avgAmount: (f) => `${fmt.wan(f.valuePrev)} → ${fmt.wan(f.value)} 万元`,
}
const factorChange = (f) => (FACTOR_CHANGE[f.key] ? FACTOR_CHANGE[f.key](f) : `${f.valuePrev} → ${f.value}`)

const wfOption = computed(() =>
  waterfallOption({
    unit: '万元',
    items: [
      { name: '上期成交', value: +attr.value.wonAmountPrev.toFixed(1), total: 1 },
      ...attr.value.factors.map((f) => ({ name: f.name, value: +f.effectAmount.toFixed(1), note: factorChange(f) })),
      { name: '本期成交', value: +attr.value.wonAmount.toFixed(1), total: 1 },
    ],
  }),
)

/* ---- 3 过程指标 ---- */
const PP = { pp: 1 }
const procRows = computed(() => {
  const p = proc.value
  return [
    {
      name: '新增线索（条）',
      cur: p.leads,
      prev: p.leadsPrev,
      note: p.leadsBySource.map((s) => `${s.sourceName} ${s.count}`).join(' · '),
    },
    { name: '线索有效率', cur: p.validRate, prev: p.validRatePrev, f: pct0, dl: PP },
    { name: '新增商机（个）', cur: p.newOpps, prev: p.newOppsPrev, note: `金额 ${fmt.wan(p.newOppAmount)} 万元` },
    {
      name: '商机 ÷ 线索',
      cur: p.oppLeadRate,
      prev: p.oppLeadRatePrev,
      f: pct0,
      dl: PP,
      note: '期间口径：当期新增商机数 ÷ 当期新增线索数',
    },
    {
      name: '赢单率',
      cur: p.winRate,
      prev: p.winRatePrev,
      f: pct0,
      dl: PP,
      note: `赢 ${p.wonCount} / 输 ${p.lostCount}`,
    },
    { name: '客单价（万元）', cur: p.avgAmount, prev: p.avgAmountPrev, f: fmt.wan },
    {
      name: '成交周期（天）',
      cur: p.cycleDays,
      prev: p.cycleDaysPrev,
      f: (v) => (v == null ? '—' : v.toFixed(0)),
      dl: { abs: 1, unit: ' 天', d: 0, inv: 1 },
    },
    {
      name: '跟进次数',
      cur: p.followups,
      prev: p.followupsPrev,
      note: `人均 ${p.followupsPerRep.toFixed(0)} 次`,
    },
    { name: '面访占比', cur: p.visitRate, prev: p.visitRatePrev, f: pct0, dl: PP },
    {
      name: '营销线索 2h 首响达标',
      cur: p.mktRespRate,
      prev: p.mktRespRatePrev,
      f: pct0,
      dl: PP,
      note: `中位首响 ${fmt.dur(p.mktMedianRespHours)}`,
    },
    {
      name: '转介绍 24h 首联达标',
      cur: p.firstContactRate,
      prev: p.firstContactRatePrev,
      f: pct0,
      dl: PP,
      note: `中位首响 ${fmt.dur(p.medianRespHours)}`,
    },
  ]
})

/* ---- 4 亮点与问题 ---- */
const highlights = computed(() =>
  data.value.highlights.length ? data.value.highlights : [{ level: '', text: '本期没有明显亮点。', link: null }],
)
const problems = computed(() =>
  data.value.problems.length ? data.value.problems : [{ level: '', text: '本期没有明显问题。', link: null }],
)

/* ---- 6 输单复盘 ---- */
const lostOption = computed(() => {
  const rs = lost.value.reasons
  return barOption({
    cats: rs.map((x) => x.reason),
    horiz: 1,
    legend: false,
    barW: 14,
    grid: { right: 96 },
    series: [
      {
        name: '输单金额',
        unit: ' 万元',
        data: rs.map((x) => ({
          value: +x.amount.toFixed(1),
          itemStyle: { color: x.avoidable ? '#c92a2a' : '#7a8aa0' },
        })),
        label: (v, i) => `${fmt.wan(v)} 万 / ${rs[i].count} 单`,
      },
    ],
  })
})
</script>

<template>
  <Teleport defer to="#page-actions">
    <button class="btn noprint" @click="print"><SvgIcon name="print" />打印 / 存为 PDF</button>
  </Teleport>
  <PageState :loading="loading" :error="error" :ready="!!data" @retry="reload">
    <div v-if="data" class="rv">
      <div class="card">
        <div class="bd" style="padding: 18px 20px">
          <div style="display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap">
            <h2 style="font-size: 20px">{{ data.scopeName }} · {{ period.short }}营销销售复盘</h2>
            <span style="color: var(--ink3)">
              {{ period.label }} · {{ period.compareLabel }} · 生成于 {{ fmt.ymd(data.generatedAt) }}
              {{ data.generatedAt.slice(11, 16) }}
            </span>
          </div>
          <p class="lead" style="margin-top: 12px">
            {{ period.short }}{{ period.closed ? '' : '截至今天' }}成交 <b>{{ fmt.wan(goal.wonAmount) }}</b> 万元、<b>{{
              goal.wonCount
            }}</b>
            单，目标达成 <b>{{ pct0(goal.achieveRate) }}</b>{{
              period.closed ? '' : `（时间进度 ${pct0(period.progress)}）`
            }}，{{ data.conclusion.compareText }} <DeltaBadge v-if="wonDelta" :value="wonDelta" /><template v-else
              >持平</template
            >。
            <RichText :text="data.conclusion.cause" />
            <template v-if="data.conclusion.topIssue">
              {{ ' ' }}最需要解决的问题：{{ data.conclusion.topIssue }}
            </template>
          </p>
        </div>
      </div>

      <ReviewSection :no="1" title="目标达成" sub="达成率对比时间进度">
        <div class="cols2">
          <div>
            <table class="t">
              <thead>
                <tr>
                  <th>团队</th>
                  <th class="r">成交 / 目标（万元）</th>
                  <th>达成</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="x in goal.teams" :key="x.teamId">
                  <td>
                    {{ x.teamName }} <span class="m">{{ x.leader }}</span>
                  </td>
                  <td class="r">{{ fmt.wan(x.wonAmount) }} / {{ fmt.wan(x.target) }}</td>
                  <td class="nw"><ProgressBar ach :value="x.achieveRate" /></td>
                </tr>
                <tr class="sum">
                  <td>合计</td>
                  <td class="r">{{ fmt.wan(goal.wonAmount) }} / {{ fmt.wan(goal.target) }}</td>
                  <td class="nw"><ProgressBar ach :value="goal.achieveRate" /></td>
                </tr>
              </tbody>
            </table>
            <div class="note" style="margin-top: 10px">
              <template v-if="period.closed">
                期末结果：{{
                  goal.achieveRate >= 1 ? '完成目标' : `未完成目标，缺口 ${fmt.wan(goal.gapAmount)} 万元`
                }}。
              </template>
              <template v-else>
                时间进度 {{ pct0(period.progress) }}。在手「{{ goal.finalStageName }}」阶段
                {{ fmt.wan(goal.finalStageAmount) }} 万元，是期末前最确定的增量。
              </template>
            </div>
          </div>
          <div><EChart :option="achOption" :height="achHeight" /></div>
        </div>
      </ReviewSection>

      <ReviewSection :no="2" title="成交额变化归因" sub="成交额 = 结案商机数 × 赢单率 × 客单价">
        <div class="cols2">
          <div><EChart :option="wfOption" :height="260" /></div>
          <div>
            <table class="t">
              <thead>
                <tr>
                  <th>因素</th>
                  <th>变化</th>
                  <th class="r">对成交额的影响（万元）</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="f in attr.factors" :key="f.key">
                  <td>{{ f.name }}</td>
                  <td>{{ factorChange(f) }}</td>
                  <td class="r">
                    <b :style="tone(f.effectAmount)">{{ signed(f.effectAmount) }}</b>
                  </td>
                </tr>
                <tr class="sum">
                  <td>合计</td>
                  <td>{{ fmt.wan(attr.wonAmountPrev) }} → {{ fmt.wan(attr.wonAmount) }} 万元</td>
                  <td class="r">{{ signed(attr.changeAmount) }}</td>
                </tr>
              </tbody>
            </table>
            <table class="t" style="margin-top: 12px">
              <thead>
                <tr>
                  <th>来源</th>
                  <th class="r">上期</th>
                  <th class="r">本期</th>
                  <th class="r">变化（万元）</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="x in attr.sources" :key="x.source">
                  <td><SourceTag :source="x.source" /></td>
                  <td class="r">{{ fmt.wan(x.wonAmountPrev) }}</td>
                  <td class="r">{{ fmt.wan(x.wonAmount) }}</td>
                  <td class="r" :style="tone(x.changeAmount)">{{ signed(x.changeAmount) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="note" style="margin-top: 10px">
          读法：结案数多少说明管道的量和推进速度，赢单率说明打单能力，客单价说明客户和产品结构。{{ attr.diagnosis }}
        </div>
      </ReviewSection>

      <ReviewSection :no="3" title="过程指标" :sub="`本期 vs 上期（${period.compareLabel}）`" flush>
        <table class="t">
          <thead>
            <tr>
              <th>指标</th>
              <th class="r">本期</th>
              <th class="r">上期</th>
              <th class="r">变化</th>
              <th>说明</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="x in procRows" :key="x.name">
              <td>{{ x.name }}</td>
              <td class="r">
                <b>{{ (x.f || fmt.n)(x.cur) }}</b>
              </td>
              <td class="r">{{ (x.f || fmt.n)(x.prev) }}</td>
              <td class="r"><DeltaBadge :value="delta(x.cur, x.prev, x.dl)" /></td>
              <td style="color: var(--ink2)">{{ x.note }}</td>
            </tr>
          </tbody>
        </table>
      </ReviewSection>

      <ReviewSection :no="4" title="亮点与问题">
        <div class="cols2">
          <div>
            <div style="font-weight: 600; color: var(--ok); margin-bottom: 4px">做得好的</div>
            <InsightList :items="highlights" />
          </div>
          <div>
            <div style="font-weight: 600; color: var(--bad); margin-bottom: 4px">需要解决的</div>
            <InsightList :items="problems" />
          </div>
        </div>
      </ReviewSection>

      <ReviewSection :no="5" title="转介绍专项" sub="客服转介绍 · 未成交盯办" style="border-left: 3px solid var(--acc)">
        <div class="mini m5">
          <div>
            <span>本期转介绍</span><b>{{ refl.leads }}</b>
          </div>
          <div>
            <span>24h 首联达标</span
            ><b
              :style="{
                color: refl.firstContactRate != null && refl.firstContactRate < 0.8 ? 'var(--bad)' : 'inherit',
              }"
              >{{ pct0(refl.firstContactRate) }}</b
            >
          </div>
          <div>
            <span>本期成交（万元）</span><b>{{ fmt.wan(refl.wonAmount) }}</b>
          </div>
          <div>
            <span>未成交在跟</span><b>{{ refl.open }}</b>
          </div>
          <div>
            <span>高风险</span><b style="color: var(--bad)">{{ refl.highRisk }}</b>
          </div>
        </div>
        <div class="cols2" style="margin-top: 12px">
          <div>
            <table class="t">
              <thead>
                <tr>
                  <th>高风险最多的销售</th>
                  <th class="r">高风险</th>
                  <th class="r">未成交在手</th>
                  <th class="r">预估金额（万元）</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="x in refl.byRep" :key="x.repId">
                  <td>
                    {{ x.repName }} <span class="m">{{ x.teamName }}</span>
                  </td>
                  <td class="r">
                    <b style="color: var(--bad)">{{ x.highRisk }}</b>
                  </td>
                  <td class="r">{{ x.open }}</td>
                  <td class="r">{{ fmt.wan(x.highRiskAmount) }}</td>
                </tr>
                <tr v-if="!refl.byRep.length">
                  <td colspan="4"><div class="empty">没有高风险转介绍</div></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div><InsightList :items="refl.insights" /></div>
        </div>
      </ReviewSection>

      <ReviewSection :no="6" title="输单复盘" :sub="`本期输单 ${lost.count} 个、${fmt.wan(lost.amount)} 万元`">
        <div class="cols2">
          <div><EChart :option="lostOption" :height="230" /></div>
          <div>
            <table class="t">
              <thead>
                <tr>
                  <th>金额最大的输单</th>
                  <th>阶段 / 原因</th>
                  <th class="r">万元</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="o in lost.top" :key="o.id" class="click" @click="detail.open('opp', o.id)">
                  <td>
                    {{ o.company }}
                    <div class="m">{{ o.ownerName }} · {{ o.sourceName }}</div>
                  </td>
                  <td>
                    {{ o.lostStageName }}
                    <div class="m">{{ o.lostReason }}</div>
                  </td>
                  <td class="r">{{ fmt.wan(o.amount) }}</td>
                </tr>
                <tr v-if="!lost.top.length">
                  <td colspan="3"><div class="empty">本期没有输单</div></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="note" style="margin-top: 10px">
          复盘会建议每个部门挑 1–2 个输单做案例：当时的判断、哪个节点可以做得不同、下次怎么办。只谈动作，不追究个人。
        </div>
      </ReviewSection>

      <ReviewSection
        :no="7"
        title="下期行动项"
        :sub="`可直接编辑，自动保存${USE_MOCK ? '在本机' : ''}；首次打开时按上面的问题自动建议`"
        flush
      >
        <ReviewActions :actions="data.actions" :scope="params" />
      </ReviewSection>

      <ReviewSection :no="8" title="复盘会怎么开" sub="建议 90 分钟">
        <table class="t">
          <thead>
            <tr>
              <th style="width: 110px">环节</th>
              <th style="width: 80px">时长</th>
              <th>内容</th>
              <th>用哪一页</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>会前</td>
              <td>—</td>
              <td>提前一天把本报告发给参会人，各部门负责人补充行动项草稿</td>
              <td>本页（打印 / PDF）</td>
            </tr>
            <tr>
              <td>① 看结果</td>
              <td>15 分钟</td>
              <td>目标达成、归因、来源结构。只陈述事实，不展开讨论</td>
              <td><router-link to="/">管理驾驶舱</router-link>、本页 1–2 节</td>
            </tr>
            <tr>
              <td>② 看过程</td>
              <td>20 分钟</td>
              <td>过程指标环比，定位是量、转化还是客单的问题</td>
              <td>
                <router-link to="/source">来源分析</router-link>、<router-link to="/followup">客户跟进</router-link>
              </td>
            </tr>
            <tr>
              <td>③ 过清单</td>
              <td>30 分钟</td>
              <td>逐条过转介绍高风险、停滞商机 Top 10、大单输单案例</td>
              <td>
                <router-link to="/referral">转介绍专项</router-link>、<router-link to="/pipeline">商机推进</router-link>
              </td>
            </tr>
            <tr>
              <td>④ 谈人</td>
              <td>10 分钟</td>
              <td>明星的做法、需辅导人员的改进计划（细节放到一对一）</td>
              <td><router-link to="/team">团队与个人</router-link></td>
            </tr>
            <tr>
              <td>⑤ 定行动</td>
              <td>15 分钟</td>
              <td>每项行动有负责人和截止日期；下次复盘先检查上次行动项</td>
              <td>本页第 7 节</td>
            </tr>
          </tbody>
        </table>
      </ReviewSection>
    </div>
  </PageState>
</template>
