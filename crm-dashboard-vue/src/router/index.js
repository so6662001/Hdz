import { createRouter, createWebHashHistory } from 'vue-router'
import { useFilterStore } from '@/stores/filter'
import { useDetailStore } from '@/stores/detail'

/* 路由 meta：
 * title / desc  页头标题与说明
 * icon          侧边栏图标（SvgIcon 的 name）
 * group         侧边栏分组
 * filters       本页支持的全局筛选项：range 时间 / team 团队 / rep 销售 / source 来源。不写表示全部支持，[] 表示不显示筛选栏
 * ranges        本页支持的时间范围，不写表示全部（m 本月 / pm 上月 / q 本季度 / d90 近 90 天 / y 今年） */
export const routes = [
  {
    path: '/',
    name: 'dashboard',
    component: () => import('@/views/DashboardView.vue'),
    meta: {
      title: '管理驾驶舱',
      desc: '一屏看清：目标达成、三类来源的贡献、管道是否健康、今天必须处理的事',
      icon: 'home',
      group: '总览',
    },
  },
  {
    path: '/source',
    name: 'source',
    component: () => import('@/views/SourceView.vue'),
    meta: {
      title: '来源分析',
      desc: '销售自开发、线上营销、客服转介绍：各自带来多少量、质量如何、最后成交了多少',
      icon: 'src',
      group: '过程管理',
      filters: ['range', 'team', 'rep'],
    },
  },
  {
    path: '/referral',
    name: 'referral',
    component: () => import('@/views/ReferralView.vue'),
    meta: {
      title: '转介绍专项',
      desc: '客服转介绍是成交率最高的来源。这里盯住每一条还没成交的转介绍：在谁手里、卡在哪一步、多久没人跟',
      icon: 'ref',
      group: '过程管理',
      filters: ['range', 'team', 'rep'],
    },
  },
  {
    path: '/pipeline',
    name: 'pipeline',
    component: () => import('@/views/PipelineView.vue'),
    meta: {
      title: '商机推进',
      desc: '管道够不够、走得顺不顺、哪些商机卡住了需要主管介入',
      icon: 'pipe',
      group: '过程管理',
    },
  },
  {
    path: '/followup',
    name: 'followup',
    component: () => import('@/views/FollowupView.vue'),
    meta: {
      title: '客户跟进',
      desc: '跟得勤不勤、跟得有没有质量、哪些该跟的客户没人跟',
      icon: 'fu',
      group: '过程管理',
      filters: ['range', 'team', 'rep'],
    },
  },
  {
    path: '/deals',
    name: 'deals',
    component: () => import('@/views/DealsView.vue'),
    meta: {
      title: '成交分析',
      desc: '钱从哪里来：什么客户、什么产品、什么来源、花了多久成交',
      icon: 'deal',
      group: '结果与团队',
    },
  },
  {
    path: '/team',
    name: 'team',
    component: () => import('@/views/TeamView.vue'),
    meta: {
      title: '团队与个人',
      desc: '谁在贡献业绩、谁在努力但没结果、谁需要辅导——既看结果，也看过程',
      icon: 'team',
      group: '结果与团队',
      filters: ['range', 'team'],
    },
  },
  {
    path: '/review',
    name: 'review',
    component: () => import('@/views/ReviewView.vue'),
    meta: {
      title: '复盘报告',
      desc: '选好时间和团队，系统按固定结构生成复盘底稿：达成 → 归因 → 过程 → 转介绍 → 流失 → 行动项',
      icon: 'rev',
      group: '复盘与报表',
      filters: ['range', 'team'],
      ranges: ['m', 'pm', 'q'],
    },
  },
  {
    path: '/reports/:id?',
    name: 'reports',
    component: () => import('@/views/ReportsView.vue'),
    meta: {
      title: '报表中心',
      desc: '固定格式的标准报表：可预览、可导出、可订阅定时推送。看板用来发现问题，报表用来落到人、落到单',
      icon: 'rep',
      group: '复盘与报表',
    },
  },
  {
    path: '/metrics',
    name: 'metrics',
    component: () => import('@/views/MetricsView.vue'),
    meta: {
      title: '指标口径',
      desc: '每个数怎么算、按什么时间归属、什么情况会预警、CRM 需要补哪些字段——看板和报表共用这一套定义',
      icon: 'book',
      group: '复盘与报表',
      filters: [],
    },
  },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

const QUERY_KEYS = ['range', 'teamId', 'repId', 'source']

router.beforeEach((to) => {
  const filter = useFilterStore()
  // 支持用地址栏参数指定筛选，例如 #/referral?range=q&teamId=T3
  const patch = {}
  QUERY_KEYS.forEach((k) => {
    if (typeof to.query[k] === 'string') patch[k] = to.query[k]
  })
  // 当前时间范围在目标页面不可用时，换成该页面的第一个可用范围
  const ranges = to.meta.ranges
  const range = patch.range || filter.range
  if (ranges && !ranges.includes(range)) patch.range = ranges[0]
  if (Object.keys(patch).length) filter.set(patch)
})

// 换页面时关掉全局的明细抽屉和改派弹窗（浏览器前进 / 后退时它们不会自己关）
router.afterEach((to, from) => {
  if (to.name === from.name) return
  const detail = useDetailStore()
  detail.close()
  detail.closeAssign()
})

export default router
