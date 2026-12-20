# CRM 营销销售数据看板（Vue 3）

[高保真原型](../prototypes/crm-dashboard/README.md)的 Vue 实现，10 个页面与原型一一对应。

数据目前来自本地模拟后端，但页面是按真实接口写的：每个页面通过 `src/api` 里定义的接口取数，模拟后端按同样的路径、入参、出参返回数据。后端照 [`docs/api`](./docs/api/README.md) 把接口实现出来后，改一个环境变量即可切换，页面和接口定义都不用动。

## 运行

需要 Node.js 20.19 以上。

```bash
cd crm-dashboard-vue
npm install
npm run dev          # http://localhost:5173 ，使用模拟后端
```

| 命令 | 数据来源 | 说明 |
| --- | --- | --- |
| `npm run dev` | 模拟后端 | 本地开发 |
| `npm run dev:api` | 真实后端 | 本地联调，`/api` 代理到 `.env.api` 里的 `VITE_API_PROXY` |
| `npm run build` | 真实后端 | 生产构建，模拟后端的代码不会被打包 |
| `npm run build:mock` | 模拟后端 | 演示构建，产物可以直接静态部署 |
| `npm run mock:server` | — | 把模拟后端起成 HTTP 服务（默认 `http://localhost:8080/api`），配合 `npm run dev:api` 演练联调 |
| `npm run lint` / `npm run format` | — | ESLint / Prettier |
| `npm run api:examples` | — | 重新生成接口返回示例和报表列清单，并核对接口文档有没有漏写字段 |

## 页面

| 页面 | 路由 | 页面文件 | 接口文档 |
| --- | --- | --- | --- |
| 管理驾驶舱 | `/` | `src/views/DashboardView.vue` | [dashboard.md](./docs/api/dashboard.md) |
| 来源分析 | `/source` | `src/views/SourceView.vue` | [source.md](./docs/api/source.md) |
| 转介绍专项 | `/referral` | `src/views/ReferralView.vue` | [referral.md](./docs/api/referral.md) |
| 商机推进 | `/pipeline` | `src/views/PipelineView.vue` | [pipeline.md](./docs/api/pipeline.md) |
| 客户跟进 | `/followup` | `src/views/FollowupView.vue` | [followup.md](./docs/api/followup.md) |
| 成交分析 | `/deals` | `src/views/DealsView.vue` | [deal.md](./docs/api/deal.md) |
| 团队与个人 | `/team` | `src/views/TeamView.vue` | [team.md](./docs/api/team.md) |
| 复盘报告 | `/review` | `src/views/ReviewView.vue` | [review.md](./docs/api/review.md) |
| 报表中心 | `/reports/:id?` | `src/views/ReportsView.vue` | [report.md](./docs/api/report.md)、[report-catalog.md](./docs/api/report-catalog.md) |
| 指标口径 | `/metrics` | `src/views/MetricsView.vue` | [meta.md](./docs/api/meta.md) |

线索、商机、客户的明细抽屉是全站公用的，接口见 [detail.md](./docs/api/detail.md)。

## 模拟数据与真实接口

```
页面 (src/views)  →  接口定义 (src/api/*.js)  →  请求层 (src/api/request.js)
                                                  ├─ VITE_USE_MOCK=true   模拟后端 (src/mock)
                                                  └─ VITE_USE_MOCK=false  真实后端 (HTTP)
```

- **页面只渲染接口返回的数据。** 求和、占比、排名、环比、风险判定、结论文案都由后端给出，页面只做格式化和画图。
- **模拟后端就是一个写在前端的后端。** `src/mock/db` 是模拟数据库，`src/mock/engine.js` 是指标计算，`src/mock/handlers/*.js` 是接口实现，一个接口前缀一个文件。它返回的结构就是接口文档里的结构，外层同样是 `{ code, message, data }`。催办、改派、派回访任务、行动项、订阅这些写操作也都有接口，模拟后端把结果记在浏览器的 localStorage 里。
- **模拟后端可以当后端的参考实现。** 每个指标怎么算、每段文案怎么生成、每个校验返回什么错误，都在对应的 handler 里。

演示数据的「今天」固定在 2026-12-20，所以任何时候打开看到的数都一样。

### 切换到真实后端

1. 后端按 [`docs/api`](./docs/api/README.md) 实现接口。每个接口的完整返回示例在 [`docs/api/examples`](./docs/api/examples)。
2. 本地联调：把 `.env.api` 里的 `VITE_API_PROXY` 改成后端地址，运行 `npm run dev:api`。
3. 上线：`npm run build`（`.env.production` 里 `VITE_USE_MOCK=false`）。接口前缀默认 `/api`，通过 `VITE_API_BASE` 调整。
4. 登录态：`src/api/request.js` 的请求拦截器里默认从 localStorage 取 token 放进 `Authorization` 请求头，按实际鉴权方式调整。

### 后端分批交付

后端不必一次做完。在模拟模式下用 `VITE_REAL_API` 列出已经完成的接口前缀，这些前缀走真实后端，其余仍由模拟后端提供：

```bash
# .env.development.local
VITE_REAL_API=/referrals,/dashboard
VITE_API_PROXY=http://localhost:8080
```

两边的数据是各自独立的，混用只适合逐页联调，不适合对数。

### 调试

```bash
# 不启动页面，直接查看任意接口的返回
node scripts/call-mock.mjs GET /referrals/summary range=q teamId=T3

# 把模拟后端起成 HTTP 服务，前端按真实后端的方式请求它
npm run mock:server        # 终端 1
npm run dev:api            # 终端 2
```

## 目录

```
crm-dashboard-vue
├─ docs
│  ├─ api/               接口文档（README 为通用约定，每个模块一份，examples/ 为返回示例）
│  └─ development.md     页面开发约定：新增页面、接口、模拟实现的写法
├─ scripts/              在命令行里调用模拟后端、生成接口示例
└─ src
   ├─ api/               接口定义；request.js 是请求层，模拟 / 真实后端在这里切换
   ├─ mock/              模拟后端：db 数据、engine 指标计算、handlers 接口实现
   ├─ views/             页面，每个页面的子组件在同名目录下
   ├─ components/        base 基础组件、layout 布局、detail 明细抽屉
   ├─ charts/            ECharts 按需引入与图表配置
   ├─ composables/       usePageData、useRemoteTable 等
   ├─ stores/            全局筛选、字典与规则参数、明细抽屉
   ├─ router/            路由；每页支持哪些筛选项写在路由 meta 里
   ├─ styles/base.css    全站样式，沿用原型的类名
   └─ utils/             格式化、CSV 导出
```

技术栈：Vue 3（`<script setup>`，JavaScript）、Vite、Vue Router（hash 模式）、Pinia、axios、ECharts。没有引入 UI 组件库，样式沿用原型。

## 与原型的差异

页面内容、数值、交互与原型一致。有意做的调整：

- 每个页面只把自己显示出来的筛选项传给接口。原型里在别的页面选了销售，再进入「团队与个人」这类不显示销售筛选的页面时，数据仍会被那个看不见的筛选限定。
- 报表中心的时长列按实际时长排序。原型是按显示出来的文字排的，小时和天混在一起时顺序不对。
- 报表中心订阅、取消订阅后停在原来的排序和页码，原型会回到第一页。
- 复盘报告的行动项在输入停顿后自动保存（原型每敲一个字保存一次），刷新或关闭页面时会把还没保存的内容发出去。
- 个别合计数的最后一位与原型相差 1（例如 762 万与 763 万）。原型在浏览器里逐笔累加浮点数后取整，恰好落在 .5 上的数会被舍掉；这里由后端先把金额收口到两位小数再返回。
