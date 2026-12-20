# 商机推进 `/pipeline`

页面：`src/views/PipelineView.vue`，接口定义：`src/api/pipeline.js`，模拟实现：`src/mock/handlers/pipeline.js`。

支持的全局筛选：`range`、`teamId`、`repId`、`source`。通用约定见 [README](./README.md)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/pipeline/summary` | 页面汇总 |
| GET | `/pipeline/opportunities` | 在手商机清单（分页） |
| GET | `/pipeline/opportunities/export` | 导出在手商机清单 |

商机健康度（全站统一口径，阈值来自 `/meta` 的 `rules` 和 `stages[].stdDays`）：

| `level` | 名称 | 判定 |
| --- | --- | --- |
| `stall` | 停滞 | 当前阶段停留天数 > 阶段标准天数 × `rules.stallX`，或距最近一次跟进超过 `rules.oppNoFollowD` 天 |
| `over` | 超期 | 当前阶段停留天数 > 阶段标准天数，且未达到停滞 |
| `ok` | 正常 | 其余 |

## GET `/pipeline/summary`

入参：`range`、`teamId`、`repId`、`source`。

`open`、`repStage` 是当前快照，不随 `range` 变化；`flow`、`stagePass`、`lost` 按 `range` 统计；`coverage`、`forecast` 用本期目标和当前在手计算。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `period` | object | 统计区间，见通用约定 |
| `scopeName` | string | 当前数据范围名称 |
| `open` | object | 在手商机快照，见下 |
| `coverage` | object | 管道覆盖率，见下 |
| `forecast` | object | 期末预测，见下 |
| `flow` | object | 本期管道流量（期初 + 新增 − 赢单 − 输单 = 期末），见下 |
| `stagePass` | object | 阶段通过率与停留时长，见下 |
| `lost` | object | 输单复盘，见下 |
| `repStage` | object | 销售 × 阶段的在手金额，见下 |

`open`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `count` / `amount` | number | 在手商机数、金额（万元） |
| `avgAmount` | number | 平均单笔金额（万元） |
| `weightedAmount` | number | 加权预测金额 = Σ 金额 × 所在阶段赢率 |
| `weightedRate` | number | 加权金额 ÷ 在手金额 |
| `stallCount` / `stallAmount` | number | 停滞商机数、金额 |
| `stallRate` | number | 停滞金额 ÷ 在手金额 |
| `overCount` / `overAmount` | number | 超期（未停滞）商机数、金额 |
| `stages` | array | 各阶段：`{ stageId, stageName, winProb, stdDays, count, amount, avgDwellDays, overCount, stallCount }`，`avgDwellDays` 为该阶段在手商机的平均停留天数 |
| `tags` | array | 清单快捷筛选及各自数量：`{ key, name, count }`，`key` 用作 `/pipeline/opportunities` 的 `tag` 参数 |

`coverage`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `live` | boolean | 区间是否尚未结束且有期末（本月 / 本季度 / 今年为 `true`；上月、近 90 天为 `false`）。`false` 时页面不展示剩余目标 |
| `target` | number | 本期目标（万元）；选了来源筛选时为 `null` |
| `remainTarget` | number | 剩余目标 = max(0, 目标 − 本期成交额)；没有目标时为 `null` |
| `rate` | number | 管道覆盖率 = 在手金额 ÷ 剩余目标（倍数）；剩余目标为 0 或没有目标时为 `null` |

`forecast`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `available` | boolean | 是否给出预测。区间已结束、滚动区间或没有目标时为 `false`，此时下面的金额类字段均为 `null` |
| `reason` | string | 不给出预测的原因（直接展示）；可预测时为 `null` |
| `commitStageName` / `commitProb` | string / number | 「承诺」口径对应的阶段（最后一个阶段）及其赢率 |
| `pushStageName` / `pushProb` | string / number | 「冲刺」口径对应的阶段（倒数第二个阶段）及其赢率 |
| `target` | number | 本期目标 |
| `wonAmount` | number | 本期已成交 |
| `commitAmount` | number | 承诺 = 承诺阶段未停滞商机金额 × 赢率 |
| `pushAmount` | number | 冲刺 = 冲刺阶段未停滞商机金额 × 赢率 |
| `conservativeAmount` / `conservativeRate` | number | 保守预测 = 已成交 + 承诺；及其占目标的比例 |
| `optimisticAmount` / `optimisticRate` | number | 乐观预测 = 保守预测 + 冲刺；及其占目标的比例 |
| `reached` | boolean | 保守预测是否已达到目标 |
| `gapAmount` | number | 保守预测距目标的缺口；已达到时为 `null` |
| `advice` | string | 建议文案（直接展示） |

`flow`（`xxxPrev` 为上一期的值）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `beginAmount` | number | 期初在手金额：区间开始时刻尚未结案的商机金额 |
| `newCount` / `newCountPrev` | number | 本期新增商机数 |
| `newAmount` | number | 本期新增商机金额 |
| `wonCount` / `wonAmount` / `wonAmountPrev` | number | 本期赢单数、金额 |
| `lostCount` / `lostAmount` / `lostAmountPrev` | number | 本期输单数、金额 |
| `winRate` | number | 本期赢单率 |
| `endAmount` | number | 期末在手金额：区间已结束时取区间结束时刻的在手，否则取当前在手 |

`stagePass`（统计对象：本期结案的商机）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `closedCount` | number | 本期结案商机数（赢单 + 输单） |
| `stages` | array | 每个阶段一项，字段见下 |

`stagePass.stages[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `stageId` / `stageName` | string | 阶段 |
| `nextName` | string | 下一步的名称；最后一个阶段为「赢单」 |
| `stdDays` | number | 阶段标准停留天数 |
| `reachCount` | number | 到达过该阶段的商机数 |
| `passCount` | number | 其中进入下一阶段的数量；最后一个阶段为赢单数 |
| `passRate` | number | 通过率 = `passCount` ÷ `reachCount` |
| `avgDwellDays` | number | 平均停留天数，只统计走出该阶段（进入下一阶段或赢单）的商机 |

`lost`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `count` / `amount` | number | 本期输单数、金额 |
| `reasons` | array | 按输单原因：`{ name, count, amount, avoidable }`，按数量降序；`avoidable` 表示属于可避免损失（原因是「跟进不及时」） |
| `byStage` | object | 输单发生的阶段 × 来源：`stages` 为阶段名称；`series[]` 为 `{ source, sourceName, data }`，`data` 与 `stages` 一一对应 |
| `topStage` | object | 输单最集中的阶段：`{ stageId, stageName, count, rate }`，`rate` 为占全部输单的比例；没有输单时为 `null` |
| `avoidableCount` / `avoidableAmount` | number | 可避免损失的输单数、金额 |
| `top` | array | 金额最大的 6 笔输单：`{ id, company, ownerId, ownerName, lostStageId, lostStageName, lostReason, avoidable, amount }` |

`repStage`：`stages` 为阶段名称；`reps[]` 为 `{ repId, repName, openCount, amounts }`，`amounts` 是该销售在各阶段的在手金额，与 `stages` 一一对应。

## GET `/pipeline/opportunities`

在手商机清单，当前快照，后端分页。

| 参数 | 说明 |
| --- | --- |
| `teamId` / `repId` / `source` | 全局筛选 |
| `tag` | 快捷筛选：`all` 全部在手、`stall` 停滞、`over` 阶段超期、`nofu` 超 `rules.oppNoFollowD` 天无跟进、`plan` 无跟进计划 / 计划逾期、`big` 大单 ≥ 30 万、`s4` 合同审批中 |
| `keyword` | 搜索客户名称、销售姓名 |
| `page` / `size` | 分页 |
| `sortBy` | `amount`（默认，降序）、`health`（停滞 > 超期 > 正常）、`company`、`source`、`ownerName`、`stage`（阶段顺序）、`dwell`（停留天数 ÷ 标准天数）、`lastFollow`（最近跟进时间）、`nextPlan`（下次计划时间，未约定的视为最早）、`createdAt` |
| `order` | `asc` / `desc` |

`list[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 商机编号。页面点击行时用它打开商机明细（`GET /opportunities/:id`） |
| `company` | string | 客户名称 |
| `product` | string | 产品 |
| `isOldCustomer` | boolean | 是否老客户 |
| `source` / `sourceName` | string | 来源 |
| `ownerId` / `ownerName` | string | 负责销售 |
| `stageId` / `stageName` | string | 当前阶段 |
| `amount` | number | 金额（万元） |
| `health` | object | 健康度，结构同 [detail.md](./detail.md) 的 `health`：`{ level, levelName, dwellDays, stdDays, noFollowDays, planLate, reasons }` |
| `lastFollowAt` | string | 最近跟进时间 |
| `nextPlanAt` | string | 下次跟进计划时间；未约定为 `null` |
| `nextPlanLate` | boolean | 计划时间是否已过 |
| `createdAt` | string | 商机创建时间 |

## GET `/pipeline/opportunities/export`

入参同 `/pipeline/opportunities`（不含分页），返回文件流。
