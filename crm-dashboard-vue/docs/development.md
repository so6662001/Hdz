# 页面开发约定

每个页面由四个文件组成，职责固定：

| 文件 | 职责 |
| --- | --- |
| `src/views/<Page>View.vue` | 页面。只做展示和交互，不做业务计算 |
| `src/api/<page>.js` | 接口定义。每个接口一个函数，只写路径和参数 |
| `src/mock/handlers/<page>.js` | 模拟后端。按接口约定返回数据，所有指标在这里算好 |
| `docs/api/<page>.md` | 接口文档。后端照此实现 |

参考实现：转介绍专项（`ReferralView.vue`、`api/referral.js`、`mock/handlers/referral.js`、`docs/api/referral.md`）。

## 一条总原则

**页面只渲染接口返回的数据。** 求和、占比、分组、排名、环比基数、结论文案，都由后端（现在是模拟后端）给出。页面上允许做的只有：

- 格式化：`fmt.wan(v)`、`fmt.pct(v)`、`fmt.ago(t)` 等（`src/utils/format.js`）
- 环比箭头：`delta(cur, prev)`，接口同时返回本期值和上期值
- 把接口数据转成图表配置、表格列
- 纯展示逻辑：颜色、阈值着色（阈值取自 `/meta` 的 `rules`）

判断标准：换成真实后端后，页面不改一行代码就能显示正确的数。

## 接口设计

通用约定（响应结构、筛选参数、字段格式、分页、导出）见 [api/README.md](./api/README.md)。补充几点：

- 一个页面一个汇总接口（`GET /<prefix>/summary`），一次返回首屏所需的全部数据；页面内的局部切换（如「按金额 / 按数量」）如果只是换一种展示，让汇总接口把两种数据都返回，不要再发请求。
- 数据量大或需要搜索、翻页的明细表单独做分页接口（`GET /<prefix>/<名词复数>`），用 `useRemoteTable`。行数有限的汇总表（按销售、按来源等）放在汇总接口里，由 `DataTable` 本地排序。
- 写操作用 `POST`（修改用 `PUT`，删除用 `DELETE`），返回操作结果，页面据此提示并刷新。
- 页面刷新或关闭时才发出的保存请求，在请求配置里加 `keepalive: true`，请求层会保证它在页面卸载后仍然送达（参考 `src/views/review/ReviewActions.vue`）。
- 字段命名用小驼峰，全站保持一致：

| 含义 | 命名 |
| --- | --- |
| 编号 / 名称 | `id`、`company`、`repId` + `repName`、`teamId` + `teamName`、`ownerId` + `ownerName`、`csId` + `csName` |
| 来源 | `source` + `sourceName`，细分来源 `sub` |
| 商机阶段 | `stageId` + `stageName` |
| 状态 | `status` + `statusName` |
| 数量 | `xxxCount` 或直接用名词（`leads`、`won`） |
| 金额（万元） | `amount`、`wonAmount`、`xxxAmount` |
| 比率（0–1） | `xxxRate` |
| 时长 | `xxxDays`、`xxxHours` |
| 时间 | `xxxAt` |
| 上期值 | `xxxPrev` |
| 目标 / 达成率 | `target`、`achieveRate` |

## 页面

```vue
<script setup>
import { computed } from 'vue'
import { getXxxSummary } from '@/api/xxx'
import { usePageData } from '@/composables/usePageData'

const { data, loading, error, reload, params } = usePageData(getXxxSummary)
</script>

<template>
  <PageState :loading="loading" :error="error" :ready="!!data" @retry="reload">
    <template v-if="data"> … </template>
  </PageState>
</template>
```

- `usePageData(fetcher, extra)`：按当前全局筛选请求汇总接口，筛选变化时自动重新请求。`params` 是当前筛选参数；`filterKey` 是筛选条件的指纹，本地排序的表格写 `:key="filterKey"`，筛选一变就回到默认排序和第一页。
- `useRemoteTable(fetcher, params, { size, sort })`：后端分页表格，配合 `<DataTable remote …>`。
- 全局筛选：`useFilterStore()`；字典与规则参数：`useMetaStore()`（`teams`、`reps`、`sources`、`stages`、`rules`、`ranges`）。
- 明细抽屉：`useDetailStore().open('opp' | 'lead' | 'customer' | 'referral', id)`。抽屉里的催办、改派成功后 `detail.version` 会加 1，需要联动刷新的页面监听它。
- 提示：`toast('…')`（`@/composables/useToast`）。
- 页头右侧的按钮用 `<Teleport defer to="#page-actions">`。
- 导出：行数有限的汇总表用 `exportCsv(name, columns, rows)`（`@/utils/csv`）；分页明细走后端导出接口，用 `saveExport(blob, name)`。
- 样式沿用 `src/styles/base.css` 里的类名（`.grid`、`.kpis`、`.card`、`table.t` 等），页面专属样式写在该页面的 `<style scoped>` 里。
- 基础组件已全局注册（`src/components/base`），每个组件文件顶部有用法说明：`KpiCard`、`PanelCard`、`DataTable`、`EChart`、`FunnelBars`、`InsightList`、`RichText`、`ProgressBar`、`HeatCell`、`SegControl`、`ChipGroup`、`AppTag`、`SourceTag`、`StageTag`、`RiskTag`、`StageTrack`、`FollowupTimeline`、`AppDrawer`、`AppModal`、`SvgIcon`、`TipIcon`、`DeltaBadge`、`PageState`。
- 图表：`@/charts/options` 里的 `barOption`、`pieOption`、`heatOption`、`radarOption`、`waterfallOption` 返回 ECharts 配置，交给 `<EChart :option :height />`。
- 页面内部拆出来的子组件放在 `src/views/<page>/` 目录下。

## 模拟后端

```js
// src/mock/handlers/xxx.js
import { db } from '../db'
import { M, Period, createScope } from '../engine'
import { r, ts, periodDto } from '../dto'

export default {
  'GET /xxx/summary': ({ query }) => {
    const Q = createScope(query) // 按 teamId / repId / source 限定数据范围
    const P = Period.of(query.range) // 统计区间，P.prev 为对比期
    const won = Q.won(P)
    return { period: periodDto(P), scopeName: Q.scopeName, wonAmount: r(M.amt(won), 2) }
  },
  'POST /xxx/:id/do': ({ params, body }) => ({ id: params.id }),
}
```

- 文件导出路由表，键为 `'方法 路径'`，路径参数写作 `:id`。处理函数入参 `{ query, body, params }`，返回值就是响应的 `data`。query 的值都是字符串。
- 业务错误：`throw new MockError(404, '商机不存在')`（`import { MockError } from '../index'`）。
- `src/mock/db`：模拟数据库（`db`）和写操作状态（`state`，改完调用 `saveState()`，会存进 localStorage）。
- `src/mock/engine.js`：指标引擎。`createScope(query)` 返回限定范围后的查询对象（`leads(p)`、`oppsNew(p)`、`won(p)`、`lost(p)`、`open()`、`fus(p)`、`reps()`、`target(p)`、`refCases()`、`custs()` 等），`M` 是聚合函数（`sum`、`avg`、`median`、`rate`、`group`、`amt`、`deal`、`cycle`、`funnel`、`resp`），`Period` 是统计区间。
- `src/mock/dto.js`：出参转换。时间一律用 `ts()` 转成字符串，小数用 `r(v, 位数)` 收口，分页用 `paginate()`，导出用 `csvBlob()`。
- `src/mock/text.js`：生成文案用的格式化（入参是毫秒时间戳，仅后端使用）。
- 新增接口前缀时，在 `src/mock/index.js` 的 `loaders` 里登记。

调试：

```bash
node scripts/call-mock.mjs GET /xxx/summary range=q teamId=T3   # 查看接口返回
npm run api:examples   # 重新生成返回示例，并核对 docs/api 里有没有漏写字段（新接口要在脚本的 CASES 里登记）
npm run lint
```

## 代码风格

- Vue 3 `<script setup>` + JavaScript；Prettier（无分号、单引号、行宽 120）；提交前 `npm run format` 并通过 `npm run lint`。
- 注释只写代码本身表达不了的内容：口径、约束、取舍。
- 不使用 `v-html` 渲染接口返回的内容；需要加粗的文案用 `<RichText>`。
