<script setup>
/* 报表中心
 * 目录：GET /reports；某张报表的定义与数据：GET /reports/:id（后端分页、排序）
 * 导出：GET /reports/:id/export；订阅：POST / DELETE /reports/:id/subscription
 * 报表的列由接口返回，页面按列定义通用渲染，后端新增报表时这里不需要改。 */
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getReports, getReport, exportReport, unsubscribeReport } from '@/api/report'
import { useFilterParams } from '@/composables/useFilterParams'
import { useDetailStore } from '@/stores/detail'
import { toast } from '@/composables/useToast'
import { fmt } from '@/utils/format'
import { saveExport } from '@/utils/csv'
import ReportCell from './reports/ReportCell.vue'
import SubscribeModal from './reports/SubscribeModal.vue'

const PAGE_SIZE = 15

const route = useRoute()
const detail = useDetailStore()
const params = useFilterParams()

const catalog = shallowRef(null)
const report = shallowRef(null)
const loading = ref(false)
const error = ref(null)
const page = ref(1)
const sort = ref(null)
const subscribing = ref(false)

/* 地址里没有报表编号，或编号不在目录里（写错、报表已下线）时，显示默认报表 */
const reportId = computed(() => {
  if (!catalog.value) return null
  const id = route.params.id
  return id && catalog.value.groups.some((g) => g.reports.some((x) => x.id === id)) ? id : catalog.value.defaultId
})
const sortQuery = () => ({
  sortBy: sort.value ? sort.value.key : undefined,
  order: sort.value ? sort.value.order : undefined,
})

async function loadCatalog() {
  catalog.value = await getReports()
}

let seq = 0
async function loadReport() {
  if (!reportId.value) return
  const id = ++seq
  loading.value = true
  error.value = null
  try {
    const res = await getReport(reportId.value, { ...params.value, page: page.value, size: PAGE_SIZE, ...sortQuery() })
    if (id === seq) report.value = res
  } catch (e) {
    if (id === seq) error.value = e
  } finally {
    if (id === seq) loading.value = false
  }
}

async function init() {
  error.value = null
  try {
    if (!catalog.value) await loadCatalog()
  } catch (e) {
    error.value = e
  }
}

// 换报表时回到该报表的默认顺序；换筛选条件时保留排序，只回到第一页
watch(
  () => [reportId.value, JSON.stringify(params.value)],
  (now, old) => {
    if (!old || now[0] !== old[0]) sort.value = null
    page.value = 1
    loadReport()
  },
  { immediate: true },
)
init()

function onTableChange({ page: p, sort: s }) {
  page.value = p
  sort.value = s
  loadReport()
}

// 抽屉里催办、改派后，清单类报表的内容会变
watch(() => detail.version, loadReport)

const columns = computed(() =>
  report.value.columns.map((c) => ({ key: c.key, title: c.title, align: c.align, asc: c.align !== 'right' })),
)
const described = computed(() => report.value.columns.filter((c) => c.description))

function openRow(row) {
  if (report.value.detailType) detail.open(report.value.detailType, row.id)
}

async function exportCsv() {
  const rp = report.value
  saveExport(await exportReport(rp.id, { ...params.value, ...sortQuery() }), rp.name, rp.total)
}

function refresh() {
  loadCatalog()
  loadReport()
}

async function unsubscribe() {
  await unsubscribeReport(report.value.id)
  toast('已取消订阅')
  refresh()
}

function retry() {
  init()
  loadReport()
}
</script>

<template>
  <PageState :loading="loading" :error="error" :ready="!!(catalog && report)" @retry="retry">
    <div v-if="catalog && report" class="rp">
      <div class="list">
        <template v-for="g in catalog.groups" :key="g.name">
          <div class="g">{{ g.name }}</div>
          <router-link
            v-for="x in g.reports"
            :key="x.id"
            replace
            :to="{ name: 'reports', params: { id: x.id } }"
            :class="{ on: x.id === report.id }"
          >
            {{ x.name }}
            <span v-if="x.subscribed" class="tag ok" style="float: right">已订阅</span>
            <small>{{ x.scope }} · {{ x.frequency }}</small>
          </router-link>
        </template>
      </div>

      <div>
        <div class="card" style="margin-bottom: 14px">
          <div class="hd">
            <h3 style="font-size: 16px">{{ report.name }}</h3>
            <AppTag tone="line">{{ report.id }}</AppTag>
            <div class="ex">
              <button class="btn" @click="subscribing = true">
                <SvgIcon name="bell" />{{ report.subscription ? '修改订阅' : '订阅推送' }}
              </button>
              <button class="btn pri" @click="exportCsv"><SvgIcon name="dl" />导出 CSV</button>
            </div>
          </div>
          <div class="bd">
            <p style="color: var(--ink2)">{{ report.description }}</p>
            <div class="kv k4" style="margin-top: 12px">
              <div>
                <span>数据口径</span>
                <b>{{ report.scope }}{{ report.period ? `（${report.period.short}）` : '' }}</b>
              </div>
              <div>
                <span>主要使用者</span>
                <b>{{ report.audience }}</b>
              </div>
              <div>
                <span>建议推送频率</span>
                <b>{{ report.frequency }}</b>
              </div>
              <div>
                <span>当前行数</span>
                <b class="num">{{ fmt.n(report.total) }} 行 × {{ report.columns.length }} 列</b>
              </div>
            </div>
            <div v-if="report.subscription" class="note" style="margin-top: 12px">
              已订阅：{{ report.subscription.frequency }} {{ report.subscription.time }}，通过{{
                report.subscription.channel
              }}推送给 {{ report.subscription.recipients }}。<a style="cursor: pointer" @click="unsubscribe"
                >取消订阅</a
              >
            </div>
          </div>
        </div>

        <PanelCard
          title="数据预览"
          :sub="(report.detailType ? '点击一行可查看明细；' : '') + '点击表头排序，导出的是当前筛选下的全部行'"
          flush
          style="margin-bottom: 14px"
        >
          <div class="preview">
            <DataTable
              remote
              :clickable="!!report.detailType"
              :columns="columns"
              :rows="report.list"
              :total="report.total"
              :page="report.page"
              :page-size="PAGE_SIZE"
              :sort="sort"
              @change="onTableChange"
              @row-click="openRow"
            >
              <template v-for="c in report.columns" :key="c.key" #[`cell-${c.key}`]="{ value }">
                <ReportCell :column="c" :value="value" />
              </template>
            </DataTable>
          </div>
        </PanelCard>

        <PanelCard v-if="described.length" title="字段口径" sub="完整定义见「指标口径」页">
          <template #extra><router-link to="/metrics">指标口径 →</router-link></template>
          <table class="t">
            <tbody>
              <tr v-for="c in described" :key="c.key">
                <td class="nw" style="width: 180px">
                  <b>{{ c.title }}</b>
                </td>
                <td style="color: var(--ink2)">{{ c.description }}</td>
              </tr>
            </tbody>
          </table>
        </PanelCard>
      </div>

      <SubscribeModal
        v-if="subscribing"
        :report="report"
        :options="catalog.subscriptionOptions"
        @close="subscribing = false"
        @saved="refresh"
      />
    </div>
  </PageState>
</template>

<style scoped>
.rp > div {
  min-width: 0;
}
.preview :deep(td) {
  white-space: nowrap;
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.preview :deep(.tw) {
  max-width: 100%;
}
</style>
