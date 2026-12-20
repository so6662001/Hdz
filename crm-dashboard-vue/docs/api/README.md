# 接口文档

前端页面只依赖本目录描述的接口。演示模式下这些接口由 `src/mock` 里的模拟后端提供；真实后端按同样的路径、入参、出参实现后，把环境变量 `VITE_USE_MOCK` 改为 `false` 即可切换，页面代码和 `src/api` 下的接口定义都不需要改。

## 模块

| 页面 | 接口前缀 | 文档 | 前端接口定义 | 模拟实现 |
| --- | --- | --- | --- | --- |
| 公共（字典、角标） | `/meta` | [meta.md](./meta.md) | `src/api/meta.js` | `src/mock/handlers/meta.js` |
| 明细抽屉（线索 / 商机 / 客户） | `/leads` `/opportunities` `/customers` | [detail.md](./detail.md) | `src/api/detail.js` | `src/mock/handlers/detail.js` |
| 管理驾驶舱 | `/dashboard` | [dashboard.md](./dashboard.md) | `src/api/dashboard.js` | `src/mock/handlers/dashboard.js` |
| 来源分析 | `/sources` | [source.md](./source.md) | `src/api/source.js` | `src/mock/handlers/source.js` |
| 转介绍专项 | `/referrals` | [referral.md](./referral.md) | `src/api/referral.js` | `src/mock/handlers/referral.js` |
| 商机推进 | `/pipeline` | [pipeline.md](./pipeline.md) | `src/api/pipeline.js` | `src/mock/handlers/pipeline.js` |
| 客户跟进 | `/followups` | [followup.md](./followup.md) | `src/api/followup.js` | `src/mock/handlers/followup.js` |
| 成交分析 | `/deals` | [deal.md](./deal.md) | `src/api/deal.js` | `src/mock/handlers/deal.js` |
| 团队与个人 | `/team` | [team.md](./team.md) | `src/api/team.js` | `src/mock/handlers/team.js` |
| 复盘报告 | `/review` | [review.md](./review.md) | `src/api/review.js` | `src/mock/handlers/review.js` |
| 报表中心 | `/reports` | [report.md](./report.md)、[report-catalog.md](./report-catalog.md)（18 张报表的列清单） | `src/api/report.js` | `src/mock/handlers/report.js` |

「指标口径」页面是静态说明，只用到 `/meta` 里的规则参数。

每个接口的完整返回示例见 [`examples/`](./examples)（由 `npm run api:examples` 从模拟后端实际返回生成，数组只保留前 2 项；同一命令还会核对各模块文档是否漏写了返回里的字段）。也可以在命令行里直接调用任意接口查看返回：

```bash
node scripts/call-mock.mjs GET /referrals/summary range=q teamId=T3
node scripts/call-mock.mjs POST /referrals/urge ids=L06408,L05437
```

## 通用约定

### 地址与响应

- 基础路径由 `VITE_API_BASE` 决定，默认 `/api`。下文的路径都省略了这个前缀。
- 所有接口（导出除外）返回统一的外层结构，HTTP 状态码为 200：

```json
{ "code": 0, "message": "ok", "data": {} }
```

- `code === 0` 表示成功，前端只取 `data`；其他值表示业务错误，前端把 `message` 直接提示给用户。
- 未登录返回 HTTP 401。登录态通过请求头 `Authorization: Bearer <token>` 传递（`src/api/request.js`，可按实际鉴权方式调整）。

### 全局筛选参数

页面顶部的筛选条会作为 query 参数带到该页面的汇总接口和列表接口上；没有选择的项不传。每个页面支持哪些筛选项见各模块文档。

| 参数 | 说明 | 取值 |
| --- | --- | --- |
| `range` | 统计区间 | `m` 本月、`pm` 上月、`q` 本季度、`d90` 近 90 天、`y` 今年 |
| `teamId` | 团队 | `/meta` 返回的 `teams[].id` |
| `repId` | 销售 | `/meta` 返回的 `reps[].id` |
| `source` | 来源 | `SELF` 销售自开发、`MKT` 线上营销、`CS` 客服转介绍 |

数据权限由后端按登录人判断：例如销售主管只能看到本团队的数据，此时即使不传 `teamId` 也只返回其权限范围内的数据。

带统计区间的接口会在返回里带上 `period`，页面直接用它展示区间文字：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `key` | string | 区间编码，同 `range` |
| `label` | string | 完整名称，如「本月（12 月 1 日 – 20 日）」 |
| `short` | string | 简称，如「12 月」 |
| `compareLabel` | string | 对比口径说明，如「对比上月同期」 |
| `start` / `end` | string | 区间起止时间 |
| `progress` | number | 时间进度（0–1），已结束的区间为 1 |
| `closed` | boolean | 区间是否已结束 |
| `hasPrev` | boolean | 是否有可对比的上一期 |

### 字段格式

| 类型 | 约定 |
| --- | --- |
| 时间 | 字符串 `YYYY-MM-DD HH:mm:ss`（东八区），没有则为 `null` |
| 金额 | 单位万元，数字 |
| 比率 | 0–1 的小数（如 `0.3125` 表示 31.25%），分母为 0 时返回 `null` |
| 时长 | 数字，单位写在字段名里：`xxxDays` 天、`xxxHours` 小时 |
| 环比 | 同时返回本期值和上期值（`xxx` 与 `xxxPrev`），升降由前端计算；没有上期时 `xxxPrev` 为 `null` |
| 枚举 | 返回编码，并同时返回中文名（`status` + `statusName`），前端不维护字典 |
| 空值 | 统一返回 `null`，不要省略字段，也不要返回空字符串 |
| 富文本 | 后端生成的结论、提示类文案里，用 `**文字**` 标记需要加粗的部分，前端不解析其他标记 |

### 分页与排序

列表接口的入参：

| 参数 | 说明 |
| --- | --- |
| `page` | 页码，从 1 开始，默认 1 |
| `size` | 每页条数，默认 20，最大 200 |
| `sortBy` | 排序字段，可选值见各接口；不传使用接口的默认排序 |
| `order` | `asc` 或 `desc` |

返回：

```json
{ "list": [], "total": 160, "page": 1, "size": 12 }
```

排序时空值始终排在最后。

### 导出

导出接口的路径以 `/export` 结尾，入参与对应的列表接口相同（不含分页），直接返回文件流（`text/csv` 或 xlsx 均可），前端按 Blob 保存。

### 洞察与提示

页面上的「关键发现」「预警」由后端生成，统一结构：

```json
{ "level": "bad", "text": "转介绍 24 小时首联达标率 **59%**，低于 80% 的要求", "link": { "to": "/referral", "label": "查看明细" } }
```

`level` 取值：`bad` 问题、`warn` 关注、`good` 正向、`acc` 重点提示、空字符串为一般说明。`link` 可为 `null`；`link.to` 是前端路由路径。

### 公共编码

| 名称 | 取值 |
| --- | --- |
| 来源 `source` | `SELF` 销售自开发、`MKT` 线上营销、`CS` 客服转介绍 |
| 商机阶段 `stageId` | `S1` 需求确认、`S2` 方案报价、`S3` 商务谈判、`S4` 合同审批（以 `/meta` 的 `stages` 为准） |
| 商机状态 `status` | `OPEN` 在手、`WON` 已赢单、`LOST` 已输单 |
| 风险等级 `risk` | `1` 正常、`2` 需关注、`3` 高风险 |
| 商机健康度 `health.level` | `ok` 正常、`over` 超期、`stall` 停滞 |
