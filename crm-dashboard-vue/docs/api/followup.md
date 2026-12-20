# 客户跟进 `/followups`

页面：`src/views/FollowupView.vue`，接口定义：`src/api/followup.js`，模拟实现：`src/mock/handlers/followup.js`。

支持的全局筛选：`range`、`teamId`、`repId`。通用约定见 [README](./README.md)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/followups/summary` | 页面汇总 |
| GET | `/followups/overdue-customers` | 逾期未回访的成交客户（分页） |
| GET | `/followups/overdue-customers/export` | 导出逾期未回访客户清单 |
| GET | `/followups/recent` | 跟进记录抽检 |
| POST | `/followups/visit-tasks` | 派回访任务 |

本页用到的口径：

- 面访 = 跟进方式为「拜访」或「会议」的跟进记录。
- 跟进对象 `targetType`：`LEAD` 线索、`OPP` 商机、`CUSTOMER` 成交客户。
- 成交客户回访要求：A / B / C 级客户分别要求每 `rules.custTouch.A` / `B` / `C` 天至少触达一次（任何跟进记录都算触达，包括该客户名下商机的跟进）。间隔 = 今天 − 最近一次触达时间；成交后从未触达的，从首次成交时间起算。间隔超过要求即为逾期。
- 工作日：周一至周五，不扣除法定节假日。

## GET `/followups/summary`

入参：`range`、`teamId`、`repId`。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `period` | object | 统计区间，见通用约定 |
| `scopeName` | string | 当前数据范围名称 |
| `kpi` | object | 指标卡，见下 |
| `trend` | object | 近 12 周跟进量趋势，见下 |
| `typeDist` | array | 本期各跟进方式的次数：`{ type, count }` |
| `heat` | object | 销售 × 周的跟进次数（近 8 周），见下 |
| `outcome` | object | 本期赢单与输单商机的跟进强度对比，见下 |
| `tiers` | array | 成交客户分层回访达标情况（快照），见下 |
| `overdue` | object | 逾期未回访客户（快照）：`total` 户数；`tags[]` 为清单快捷筛选及数量 `{ key, name, count }` |
| `byRep` | array | 按销售，见下 |

`kpi`（`xxxPrev` 为上一期的值）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `followups` / `followupsPrev` | number | 本期跟进次数 |
| `workdays` | number | 本期已过的工作日天数（至少为 1） |
| `perRepWorkday` | number | 人均每工作日跟进次数 = 跟进次数 ÷ 工作日 ÷ 销售人数 |
| `visitRate` / `visitRatePrev` | number | 面访占比 = 面访次数 ÷ 跟进次数 |
| `nextPlanRate` / `nextPlanRatePrev` | number | 约定下次跟进的比例 |
| `openOpps` | number | 在手商机数（快照） |
| `oppCoverRate` | number | 在手商机 7 天跟进覆盖率 = 近 7 天有跟进的在手商机 ÷ 在手商机（快照） |
| `oppUncovered` | number | 近 7 天没有跟进的在手商机数 |
| `customers` | number | 成交客户数（快照） |
| `customerOnTimeRate` | number | 成交客户回访达标率 = 未逾期客户 ÷ 成交客户 |
| `overdueCustomers` | number | 逾期未回访客户数 |
| `mktRespRate` / `mktRespRatePrev` | number | 线上营销线索首响达标率（时限 `rules.mktSlaH` 小时）。分母 = 已首联 + 已超时仍未首联 |
| `mktMedianRespHours` | number | 线上营销线索中位首响时长（小时） |
| `csRespRate` / `csRespRatePrev` | number | 客服转介绍首联达标率（时限 `rules.csSlaH` 小时） |
| `csMedianRespHours` | number | 客服转介绍中位首响时长（小时） |

`trend`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `weeks` | array | 近 12 周：`{ label, current }`，`label` 为周一日期，`current` 表示本周（未结束） |
| `byTarget` | array | 按跟进对象：`{ targetType, name, data }`，`data` 为各周跟进次数 |
| `byType` | array | 按跟进方式：`{ type, data }` |

`heat`：`weeks` 为近 8 周（结构同上）；`reps[]` 为 `{ repId, repName, data }`，`data` 为该销售各周的跟进次数；`max` 为全部格子里的最大值（至少为 1），用于着色。

`outcome`：`won`（本期赢单的商机）和 `lost`（本期输单的商机）各一组：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `count` | number | 商机数 |
| `avgFollowups` | number | 平均每单跟进次数 |
| `avgVisits` | number | 平均每单面访次数 |
| `avgGapDays` | number | 平均跟进间隔（天）= 商机存续天数 ÷ 跟进次数，没有跟进记录的商机不参与 |
| `medianRespHours` | number | 对应线索的中位首响时长（小时），销售自开发线索不参与 |

`tiers[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `tier` | string | 客户等级：`A` / `B` / `C` |
| `touchLimitDays` | number | 回访间隔要求（天） |
| `customers` | number | 该等级成交客户数 |
| `onTime` | number | 其中未逾期的户数 |
| `onTimeRate` | number | 达标率 |

`byRep[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `repId` / `repName` / `teamId` / `teamName` | string | 销售及所属团队 |
| `followups` | number | 本期跟进次数 |
| `perWorkday` | number | 每工作日跟进次数 |
| `perWorkdayLow` | boolean | 是否明显偏低：低于本范围销售平均值的 70% |
| `visitRate` | number | 面访占比 |
| `nextPlanRate` | number | 约定下次跟进的比例 |
| `leadFollowups` / `oppFollowups` / `customerFollowups` | number | 跟进对象分别为线索、商机、成交客户的次数 |
| `oppCoverRate` | number | 该销售在手商机的 7 天跟进覆盖率（快照） |
| `overdueCustomers` | number | 名下逾期未回访客户数（快照） |
| `overdueA` | number | 其中 A 级客户数 |

## GET `/followups/overdue-customers`

逾期未回访的成交客户，当前快照，后端分页。

| 参数 | 说明 |
| --- | --- |
| `teamId` / `repId` | 全局筛选 |
| `tag` | 快捷筛选：`all` 全部逾期、`A` / `B` / `C` 对应等级、`x2` 间隔超过要求 2 倍、`never` 成交后从未回访 |
| `page` / `size` | 分页 |
| `sortBy` | 不传时按等级 A → C、同级按逾期天数降序。可选：`tier`、`company`、`ownerName`、`wonAmount`、`lastTouch`（最近触达时间；从未触达视为最久）、`gapRatio`（间隔 ÷ 要求）、`overdueDays` |
| `order` | `asc` / `desc` |

`list[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 客户编号。页面点击行时用它打开客户明细（`GET /customers/:id`） |
| `company` | string | 客户名称 |
| `tier` | string | 客户等级 |
| `industry` / `region` | string | 行业、区域 |
| `ownerId` / `ownerName` | string | 负责销售 |
| `wonAmount` / `wonCount` | number | 累计成交额（万元）、成交单数 |
| `lastTouchAt` | string | 最近触达时间；成交后从未触达为 `null` |
| `gapDays` | number | 距最近触达的天数（取整） |
| `touchLimitDays` | number | 该等级的回访间隔要求（天） |
| `overdueDays` | number | 已逾期天数 = 间隔 − 要求（取整） |
| `severe` | boolean | 间隔是否超过要求的 2 倍 |
| `visitTaskAt` | string | 最近一次派回访任务的时间；没有派过为 `null` |

## GET `/followups/overdue-customers/export`

入参同 `/followups/overdue-customers`（不含分页），返回文件流。

## GET `/followups/recent`

跟进记录抽检：统计区间内最近的若干条跟进记录，从新到旧。

| 参数 | 说明 |
| --- | --- |
| `range` / `teamId` / `repId` | 全局筛选 |
| `onlyNoNext` | `true` 时只返回没有约定下次跟进的记录 |
| `limit` | 条数，默认 60，最大 200 |

返回 `{ limit, list }`，`list[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 跟进记录编号 |
| `at` | string | 跟进时间 |
| `ownerId` / `ownerName` | string | 跟进人 |
| `targetType` / `targetTypeName` | string | 跟进对象类型及名称 |
| `targetId` | string | 跟进对象的编号（线索 / 商机 / 客户编号），页面点击行时打开对应明细 |
| `company` | string | 客户名称 |
| `type` | string | 跟进方式 |
| `note` | string | 跟进内容 |
| `hasNext` | boolean | 是否约定了下次跟进 |
| `nextAt` | string | 下次跟进计划时间 |

## POST `/followups/visit-tasks`

请求体：`{ "customerId": "C0628" }`

返回 `{ customerId, company, ownerId, ownerName, dueDays, createdAt }`：`dueDays` 为要求完成回访的天数，`createdAt` 为派单时间。

业务规则：给客户负责人生成一条 CRM 回访待办并通过企业微信提醒，要求 `dueDays` 天内完成；同一客户重复派单时以最近一次为准（清单里的 `visitTaskAt` 随之更新）。客户不存在返回 404；客户尚未成交返回 400「该客户尚未成交，不需要回访」。
