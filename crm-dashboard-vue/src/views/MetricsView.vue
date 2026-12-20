<script setup>
/* 指标口径（静态说明页）
 * 没有自己的接口：说明文字在 ./metrics/definitions.js，其中的规则参数取自 /meta（useMetaStore） */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useMetaStore } from '@/stores/meta'
import {
  GROUPS,
  QUESTIONS,
  REFERRAL_OPEN_STATES,
  ROLES,
  ROLLOUT,
  buildAlertRules,
  buildCrmFields,
  buildDictionary,
  buildReferralEndStates,
} from './metrics/definitions'

const meta = useMetaStore()
const router = useRouter()
const pageTitle = (to) => router.resolve(to).meta.title

const dictionary = computed(() => buildDictionary(meta))
const alertRules = computed(() => buildAlertRules(meta))
const endStates = computed(() => buildReferralEndStates(meta))
const crmFields = computed(() => buildCrmFields(meta))

/* ---- 指标字典：按分类筛选 + 搜索指标名称和定义 ---- */
const group = ref('')
const keyword = ref('')
const groupOptions = [{ key: '', name: '全部' }].concat(GROUPS.map((g) => ({ key: g.name, name: g.name })))
const dictRows = computed(() => {
  const kw = keyword.value.trim()
  return dictionary.value.filter(
    (d) => (!group.value || d.group === group.value) && (!kw || (d.name + d.definition).includes(kw)),
  )
})
const dictCols = [
  { key: 'group', title: '分类', sortKey: 'groupOrder', asc: true, width: 80 },
  { key: 'name', title: '指标', nowrap: true, asc: true },
  { key: 'definition', title: '定义 / 公式', sortable: false },
  { key: 'timing', title: '时间口径', sortable: false },
  { key: 'pages', title: '出现页面', sortable: false },
]
</script>

<template>
  <div class="grid">
    <PanelCard title="看板要回答的问题" span="7" flush>
      <table class="t">
        <thead>
          <tr>
            <th>管理者的问题</th>
            <th>看哪一页</th>
            <th>核心指标</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="q in QUESTIONS" :key="q.to">
            <td>{{ q.question }}</td>
            <td>
              <router-link :to="q.to">{{ pageTitle(q.to) }}</router-link>
            </td>
            <td>{{ q.metrics }}</td>
          </tr>
        </tbody>
      </table>
    </PanelCard>
    <PanelCard title="三种时间口径" span="5">
      <div class="doc">
        <p>
          <b>期间口径</b
          >：事件发生在所选时间内就计入。成交按赢单日期、线索按创建日期、跟进按跟进时间。用于看「这段时间发生了什么」，各页
          KPI 与环比都是这个口径。
        </p>
        <p>
          <b>同期群口径</b
          >：以「这段时间新增的线索」为固定分母，看它们截至今天走到了哪一步。用于看转化率，避免把上个月的线索在这个月成交算成这个月的转化。近期的同期群还在转化中，数值会继续上升，页面上会提示「仍在推进
          N 条」。
        </p>
        <p>
          <b>快照口径</b>：不看时间范围，只看此刻的状态，页面上标有
          <span class="snap">快照</span
          >。在手商机、停滞商机、转介绍未成交清单、逾期未回访客户都是快照——它们回答的是「现在要处理什么」。
        </p>
        <p style="margin-bottom: 0">
          <b>环比的比法</b>：未结束的期间与上一期的「同期」比（例如 12 月 1–20 日对比 11 月 1–20
          日），而不是与上一整期比，避免把时间没走完误读成下滑。
        </p>
      </div>
    </PanelCard>
  </div>

  <PanelCard title="指标字典" :sub="`共 ${dictionary.length} 个指标`" flush style="margin-bottom: 14px">
    <template #extra>
      <ChipGroup v-model="group" :options="groupOptions" />
      <input v-model="keyword" class="inp" placeholder="搜索指标" style="width: 150px" />
    </template>
    <DataTable row-key="name" :columns="dictCols" :rows="dictRows" empty-text="没有匹配的指标">
      <template #cell-group="{ row }">
        <AppTag :tone="row.tone">{{ row.group }}</AppTag>
      </template>
      <template #cell-name="{ row }">
        <b>{{ row.name }}</b>
      </template>
      <template #cell-timing="{ row }">
        <span style="color: var(--ink2)">{{ row.timing }}</span>
      </template>
      <template #cell-pages="{ row }">
        <span style="color: var(--ink2)">{{ row.pages }}</span>
      </template>
    </DataTable>
  </PanelCard>

  <div class="grid">
    <PanelCard title="预警规则" span="7" flush>
      <table class="t">
        <thead>
          <tr>
            <th>规则</th>
            <th>触发条件</th>
            <th>通知谁</th>
            <th>在哪里看到</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="x in alertRules" :key="x[0]">
            <td v-for="(cell, i) in x" :key="i">{{ cell }}</td>
          </tr>
        </tbody>
      </table>
      <div class="note" style="margin: 12px 16px 14px">
        阈值都是起步建议值，上线后按实际分布调整：先看 1–2 个月的数据，把阈值定在「约 10%–20%
        的对象会触发」的位置，预警才有人看。
      </div>
    </PanelCard>
    <PanelCard title="转介绍状态与关闭方式" span="5">
      <div class="flow" style="margin-bottom: 10px">
        <template v-for="(s, i) in REFERRAL_OPEN_STATES" :key="s.name">
          <div v-if="i" class="arw"><SvgIcon name="arr" /></div>
          <div class="nd open">
            <div class="l">
              <b>{{ s.name }}</b>
            </div>
            <div class="s">{{ s.desc }}</div>
          </div>
        </template>
      </div>
      <table class="t">
        <thead>
          <tr>
            <th>结束状态</th>
            <th>含义</th>
            <th>是否可避免</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in endStates" :key="s.name">
            <td>
              <AppTag :tone="s.tone">{{ s.name }}</AppTag>
            </td>
            <td>{{ s.meaning }}</td>
            <td><RichText :text="s.avoidable" /></td>
          </tr>
        </tbody>
      </table>
      <div class="note" style="margin-top: 10px">
        「未成交」= 前四个进行中状态。只要没到结束状态，就一直留在未成交清单里，直到有人把它推进或关闭。
      </div>
    </PanelCard>
  </div>

  <div class="sec">
    <h2>CRM 需要具备的字段</h2>
    <span>看板能不能算准，取决于这些字段是否必填、是否由系统自动记录</span>
  </div>
  <div class="card" style="margin-bottom: 14px">
    <table class="t">
      <thead>
        <tr>
          <th style="width: 90px">对象</th>
          <th style="width: 170px">字段</th>
          <th>要求</th>
          <th>支撑的指标</th>
        </tr>
      </thead>
      <tbody>
        <template v-for="g in crmFields" :key="g.object">
          <tr v-for="(f, i) in g.fields" :key="f[0]">
            <td v-if="!i" :rowspan="g.fields.length">
              <b>{{ g.object }}</b>
            </td>
            <td>{{ f[0] }}</td>
            <td><RichText :text="f[1]" /></td>
            <td>{{ f[2] }}</td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>

  <div class="grid">
    <PanelCard title="谁能看什么" sub="页面相同，数据范围随角色收窄" span="7" flush>
      <table class="t">
        <thead>
          <tr>
            <th>角色</th>
            <th>数据范围</th>
            <th>默认首页</th>
            <th>重点</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="x in ROLES" :key="x[0]">
            <td v-for="(cell, i) in x" :key="i">{{ cell }}</td>
          </tr>
        </tbody>
      </table>
    </PanelCard>
    <PanelCard title="建议的上线顺序" sub="按依赖关系排，不是按页面顺序" span="5">
      <InsightList :items="ROLLOUT" />
    </PanelCard>
  </div>
</template>
