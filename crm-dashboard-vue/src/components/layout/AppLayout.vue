<script setup>
/* 页面框架：侧边导航 + 页头 + 全局筛选栏 + 页面内容。
 * 页头右侧的按钮由页面用 <Teleport to="#page-actions"> 放进来。 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { routes } from '@/router'
import { useFilterStore } from '@/stores/filter'
import { useMetaStore } from '@/stores/meta'
import { ALL_FILTERS } from '@/composables/useFilterParams'
import { USE_MOCK, resetMock } from '@/api/request'
import { fmt } from '@/utils/format'

const route = useRoute()
const filter = useFilterStore()
const meta = useMetaStore()

const groups = computed(() => {
  const out = []
  routes.forEach((r) => {
    let g = out.find((x) => x.name === r.meta.group)
    if (!g) out.push((g = { name: r.meta.group, items: [] }))
    g.items.push({ name: r.name, path: r.path.replace('/:id?', ''), title: r.meta.title, icon: r.meta.icon })
  })
  return out
})

const use = computed(() => route.meta.filters || ALL_FILTERS)
const rangeOptions = computed(() =>
  meta.ranges.filter((x) => !route.meta.ranges || route.meta.ranges.includes(x.key)).map((x) => [x.key, x.name]),
)
const sourceOptions = computed(() => [['', '全部']].concat(meta.sources.map((s) => [s.id, s.name])))
const repOptions = computed(() => meta.reps.filter((x) => !filter.teamId || x.teamId === filter.teamId))
const period = computed(() => meta.range(filter.range))

async function resetDemo() {
  await resetMock()
  location.reload()
}
</script>

<template>
  <div class="app">
    <aside class="side">
      <div class="brand">
        <b>营销销售数据看板</b>
        <span>CRM · 线索 / 商机 / 客户 / 跟进</span>
      </div>
      <nav class="nav">
        <template v-for="g in groups" :key="g.name">
          <div class="grp">{{ g.name }}</div>
          <router-link v-for="n in g.items" :key="n.name" :to="n.path" :class="{ on: route.name === n.name }">
            <SvgIcon :name="n.icon" />
            <span>{{ n.title }}</span>
            <span v-if="n.name === 'referral' && meta.referralHighRisk" class="badge" title="转介绍未成交高风险">
              {{ meta.referralHighRisk }}
            </span>
          </router-link>
        </template>
      </nav>
      <div class="foot">
        {{ USE_MOCK ? '演示数据' : '数据' }} · 截至 {{ fmt.ymd(meta.asOf) }} {{ (meta.asOf || '').slice(11, 16) }}
        <template v-if="USE_MOCK"><br /><a @click="resetDemo">重置演示操作</a></template>
      </div>
    </aside>

    <div class="main">
      <header class="top">
        <div>
          <h1>{{ route.meta.title }}</h1>
          <p>{{ route.meta.desc }}</p>
        </div>
        <div class="sp" />
        <div id="page-actions" class="asof" />
      </header>

      <div v-if="use.length" class="filters noprint">
        <div v-if="use.includes('range')" class="fl">
          <span>时间</span>
          <SegControl
            :model-value="filter.range"
            :options="rangeOptions"
            @update:model-value="filter.set({ range: $event })"
          />
        </div>
        <div v-if="use.includes('team')" class="fl">
          <span>团队</span>
          <select class="sel" :value="filter.teamId" @change="filter.setTeam($event.target.value)">
            <option value="">全部团队</option>
            <option v-for="t in meta.teams" :key="t.id" :value="t.id">{{ t.name }}</option>
          </select>
        </div>
        <div v-if="use.includes('rep')" class="fl">
          <span>销售</span>
          <select class="sel" :value="filter.repId" @change="filter.set({ repId: $event.target.value })">
            <option value="">全部销售</option>
            <option v-for="x in repOptions" :key="x.id" :value="x.id">{{ x.name }}</option>
          </select>
        </div>
        <div v-if="use.includes('source')" class="fl">
          <span>来源</span>
          <SegControl
            :model-value="filter.source"
            :options="sourceOptions"
            @update:model-value="filter.set({ source: $event })"
          />
        </div>
        <div class="cmp">
          <template v-if="use.includes('range') && period">{{ period.label }} · {{ period.compareLabel }}</template>
          <template v-else
            ><span class="snap">当前快照</span> 截至 {{ fmt.ymd(meta.asOf) }}
            {{ (meta.asOf || '').slice(11, 16) }}</template
          >
        </div>
      </div>

      <div class="view">
        <router-view />
      </div>
    </div>
  </div>
</template>
