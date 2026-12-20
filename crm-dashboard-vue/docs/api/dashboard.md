# 管理驾驶舱 `/dashboard`

页面：`src/views/DashboardView.vue`，接口定义：`src/api/dashboard.js`，模拟实现：`src/mock/handlers/dashboard.js`。

支持的全局筛选：`range`、`teamId`、`repId`、`source`。通用约定见 [README](./README.md)，各指标的口径见页面「指标口径」。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/dashboard/summary` | 页面汇总 |

## GET `/dashboard/summary`

入参：`range`、`teamId`、`repId`、`source`。

`kpi`、`funnel`、`bySource`、`ranking` 按 `range` 统计；`pipeline`、`referral`、`lateLeads`、`overdueCustomers` 是当前快照，不随 `range` 变化；`monthly`、`activity` 是固定窗口。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `period` | object | 统计区间，见通用约定 |
| `scopeName` | string | 当前数据范围名称，如「全公司」「销售三部」 |
| `kpi` | object | 本期核心指标，见下 |
| `pipeline` | object | 在手商机快照，见下 |
| `referral` | object | 未成交转介绍快照，见下 |
| `lateLeads` | object | 超时未首联的线索（快照）：`total` 合计、`mkt` 线上营销、`cs` 客服转介绍 |
| `overdueCustomers` | object | 逾期未回访的成交客户（快照）：`total` 合计、`tierA` / `tierB` / `tierC` 各分层户数 |
| `monthly` | object | 近 12 个月成交额趋势，见下 |
| `goal` | object | 目标达成与期末预测，见下 |
| `funnel` | object | 本期新增线索的转化漏斗（同期群），见下 |
| `bySource` | object | 三类来源对比，见下 |
| `ranking` | array | 销售成交额排行（前 8 名），见下 |
| `insights` | array | 系统结论，结构见通用约定「洞察与提示」 |
| `activity` | object | 近 10 周跟进活动量，见下 |

`kpi`（`xxxPrev` 为上一期的值，没有上一期时为 `null`）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `wonAmount` / `wonAmountPrev` | number | 成交额（万元）：本期内赢单的商机金额合计，按赢单时间归属 |
| `target` | number | 本期销售目标（万元），按月目标折算到统计区间。选了来源筛选时目标不可拆分，返回 `null` |
| `achieveRate` | number | 目标达成率 = 成交额 ÷ 目标；没有目标时为 `null` |
| `wonCount` / `wonCountPrev` | number | 赢单数 |
| `lostCount` | number | 输单数（本期内输单） |
| `closedCount` | number | 结案数 = 赢单数 + 输单数 |
| `winRate` / `winRatePrev` | number | 赢单率 = 赢单数 ÷ 结案数 |
| `avgAmount` / `avgAmountPrev` | number | 客单价（万元）= 成交额 ÷ 赢单数 |
| `leads` / `leadsPrev` | number | 新增线索数，按线索创建时间归属 |
| `validRate` | number | 线索有效率 = 有效线索 ÷ 已判定是否有效的线索 |
| `newOpps` / `newOppsPrev` | number | 新增商机数，按商机创建时间归属 |
| `newOppAmount` | number | 新增商机金额（万元） |
| `cycleDays` / `cycleDaysPrev` | number | 平均成交周期（天）= 赢单时间 − 线索创建时间 的平均值 |

`pipeline`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `openCount` / `openAmount` | number | 在手（未结案）商机数、金额 |
| `weightedAmount` | number | 加权预测金额 = Σ 商机金额 × 所在阶段赢率（赢率见 `/meta` 的 `stages[].winProb`） |
| `stalledCount` / `stalledAmount` | number | 停滞商机数、金额。停滞：当前阶段停留超过标准天数的 `rules.stallX` 倍，或超过 `rules.oppNoFollowD` 天没有跟进 |
| `stalledAmountRate` | number | 停滞金额占在手金额的比例 |
| `overdueCount` | number | 超期商机数：当前阶段停留超过标准天数但尚未达到停滞 |
| `unhealthyRate` | number | （停滞数 + 超期数）÷ 在手商机数 |
| `approvalCount` / `approvalAmount` | number | 处于最后一个阶段（合同审批）的商机数、金额 |
| `stages` | array | 各阶段在手：`{ stageId, stageName, count, amount }` |

`referral`（状态定义见 [referral.md](./referral.md)）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `total` / `amount` | number | 未成交在跟的转介绍条数、预估金额 |
| `highRisk` | number | 其中高风险条数 |
| `waiting` | number | 待分配 + 待首联 |
| `leadFollowing` | number | 线索跟进中 |
| `oppOpen` | number | 商机推进中 |
| `top` | array | 金额最大的 5 条高风险转介绍：`{ id, company, ownerId, ownerName, amount, reasons }`，`reasons` 为风险原因文字 |

`monthly`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `months` | array | 近 12 个月：`{ label, current }`，`current` 表示当前未结束的月份 |
| `series` | array | 每个来源一条：`{ source, sourceName, data }`，`data` 为各月成交额（万元），与 `months` 一一对应。选了来源筛选时只返回该来源 |
| `targets` | number[] | 各月目标（万元）；选了来源筛选时为 `null` |

`goal`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `teams` | array | 各团队达成：`{ teamId, teamName, leader, wonAmount, target, achieveRate }`；没有目标时为空数组 |
| `gapAmount` | number | 距目标还差（万元），已达成时为 0；没有目标时为 `null` |
| `commitRate` | number | 可落地承诺的折算比例 |
| `commitAmount` | number | 本期可落地承诺（万元）= 合同审批阶段未停滞商机金额 × `commitRate` |
| `forecastRate` | number | 预计期末达成率 =（成交额 + `commitAmount`）÷ 目标。区间已结束、滚动区间（近 90 天）或没有目标时为 `null` |

`funnel`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `steps` | array | 漏斗各步：`{ key, name, value, rateName, rate }`。`key`：`LEADS` 新增线索、`CONTACTED` 已联系、`VALID` 有效线索、`CONVERTED` 转为商机、`WON` 赢单；`rate` 为相对上一步的转化率，`rateName` 是它的名称，第一步两者为 `null` |
| `wonAmount` | number | 这批线索已赢单的金额（万元） |
| `pending` | number | 这批线索里仍在推进、尚无结果的条数 |

`bySource`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `rows` | array | 每个来源一行，字段见下。选了来源筛选时只返回该来源 |
| `total` | object | 合计行，字段同 `rows`（不含 `source`、`sourceName`、`wonShare`）；选了来源筛选时为 `null` |

`bySource.rows[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `source` / `sourceName` | string | 来源 |
| `leads` | number | 本期新增线索数 |
| `validRate` | number | 线索有效率（同期群） |
| `convRate` | number | 线索转商机率 = 已转商机 ÷ 新增线索（同期群） |
| `winRate` | number | 赢单率（本期结案口径） |
| `wonAmount` | number | 成交额（万元） |
| `wonShare` | number | 占全部成交额的比例 |
| `avgAmount` | number | 客单价（万元） |
| `cycleDays` | number | 平均成交周期（天） |

`ranking[]`：`{ rank, repId, repName, teamId, teamName, wonAmount, achieveRate }`，按成交额降序取前 8 名；选了来源筛选时 `achieveRate` 为 `null`。

`activity`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `weeks` | array | 近 10 周：`{ label, current }`，`label` 为周一日期 |
| `series` | array | 每种跟进方式一条：`{ type, data }`，`data` 为各周跟进次数 |

### 系统结论的生成规则

`insights` 由后端按下面的规则生成，命中才输出，顺序固定：

| 条件 | `level` | 内容 | 链接 |
| --- | --- | --- | --- |
| 有目标 | `good` / `bad` | 目标达成率与时间进度的差距、缺口金额、在手加权能否覆盖；区间已结束时只说达成与超额 / 缺口 | 无 |
| 未选来源 | `acc` | 客服转介绍的线索量占比、成交额占比、赢单率 | 无 |
| 未选来源 | `warn` | 线上营销的线索量占比、有效率、成交额占比 | `/source` |
| 有高风险转介绍 | `bad` | 高风险条数，以及最集中的 3 位销售 | `/referral` |
| 有停滞商机 | `warn` | 停滞数量、金额，以及金额最大的一笔 | `/pipeline` |
| 区间未结束，且有销售的达成率低于时间进度 25 个百分点以上 | `bad` | 明显落后的销售（最多 5 人） | `/team` |
| 线上营销线索到期应首响数大于 10 且首响达标率低于 75% | `warn` | 首响达标率、中位首响时长 | 无 |
