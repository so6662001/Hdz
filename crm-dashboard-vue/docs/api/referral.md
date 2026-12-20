# 转介绍专项 `/referrals`

页面：`src/views/ReferralView.vue`，接口定义：`src/api/referral.js`，模拟实现：`src/mock/handlers/referral.js`。

支持的全局筛选：`range`、`teamId`、`repId`。通用约定见 [README](./README.md)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/referrals/summary` | 页面汇总 |
| GET | `/referrals/open` | 未成交清单（分页） |
| GET | `/referrals/open/export` | 导出未成交清单 |
| GET | `/referrals/badge` | 侧边栏角标 |
| GET | `/referrals/:id` | 单条转介绍的闭环明细 |
| GET | `/referrals/:id/assignees` | 改派 / 分配的候选销售 |
| POST | `/referrals/:id/assign` | 改派 / 分配 |
| POST | `/referrals/urge` | 催办 |
| POST | `/referrals/urge-high-risk` | 一键催办高风险 |

转介绍状态 `status`：

| 编码 | 名称 | 说明 |
| --- | --- | --- |
| `UNASSIGNED` | 待分配 | 客服已提交，尚未分配销售 |
| `UNCONTACTED` | 待首联 | 已分配，销售尚未首次联系 |
| `LEAD_FOLLOWING` | 线索跟进中 | 已首联，尚未转商机 |
| `OPP_OPEN` | 商机推进中 | 已转商机，商机在手 |
| `WON` | 已成交 | |
| `LOST` | 已输单 | 商机阶段流失 |
| `UNCONVERTED` | 未转化关闭 | 有效线索但未形成商机 |
| `INVALID` | 无效关闭 | |
| `RECYCLED` | 超期回收 | 超过回收时限无人联系 |

前四种为「未成交在跟」。

## GET `/referrals/summary`

入参：`range`、`teamId`、`repId`。

`open` 是当前快照，不随 `range` 变化；`effect`、`flow`、`byRep`、`byCs`、`lost` 按 `range` 统计；`respEffect`、`trend` 为固定窗口。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `period` | object | 统计区间，见通用约定 |
| `scopeName` | string | 当前数据范围名称，如「全公司」「销售三部」 |
| `open` | object | 未成交快照，见下 |
| `effect` | object | 本期转化效果，见下 |
| `flow` | object | 本期提交的转介绍的当前去向，见下 |
| `respEffect` | object | 首联时效与成交率的关系，见下 |
| `trend` | array | 近 12 个月趋势，见下 |
| `byRep` | array | 按接收销售，见下 |
| `byCs` | array | 按客服转介绍人，见下 |
| `lost` | object | 本期流失，见下 |

`open`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `total` | number | 未成交在跟条数 |
| `amount` | number | 预估金额（万元）：已转商机取商机金额，未转商机取线索预估金额 |
| `highRisk` / `highRiskAmount` | number | 高风险条数、金额 |
| `attention` | number | 需关注条数 |
| `timeout` | number | 超时未分配 + 超时未首联 |
| `unassigned` / `uncontacted` | number | 待分配、待首联条数 |
| `noFollow7` / `noFollow14` | number | 超 7 天、超 14 天无跟进条数 |
| `aged30` / `aged30Rate` | number | 账龄超 30 天条数、占未成交的比例 |
| `urged` | number | 已催办、等待复查的条数 |
| `tags` | array | 清单快捷筛选及各自条数：`{ key, name, count }`，`key` 用作 `/referrals/open` 的 `tag` 参数 |
| `ageMatrix` | object | 账龄 × 状态：`ages` 为账龄分段名称；`series[]` 为 `{ status, statusName, data }`，`data` 与 `ages` 一一对应 |
| `reasons` | array | 风险原因分布：`{ name, level, count }`，`level` 为 3 高风险 / 2 需关注 |

`effect`（`xxxPrev` 为上一期的值）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `leads` / `leadsPrev` | number | 转介绍线索数 |
| `validRate` | number | 有效率 |
| `assignOnTimeRate` | number | 4 小时分配达标率 |
| `firstContactRate` / `firstContactRatePrev` | number | 24 小时首联达标率。分母 = 已首联 + 已超时仍未首联 |
| `medianRespHours` | number | 中位首次响应时长（小时） |
| `wonAmount` / `wonAmountPrev` | number | 转介绍成交额（万元） |
| `wonCount` | number | 成交单数 |
| `wonShare` | number | 占全部成交额的比例 |
| `winRate` / `winRatePrev` | number | 转介绍赢单率 |
| `otherWinRate` | number | 其他来源赢单率 |
| `feedbackRate` | number | 销售回执率：首联后向客服反馈进展的比例 |

`flow`（同期群：本期提交的转介绍现在各有多少条）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `submitted` | number | 本期提交总数 |
| `waiting` | number | 待分配 + 待首联 |
| `leadFollowing` | number | 线索跟进中 |
| `oppOpen` / `oppOpenAmount` | number | 商机推进中条数、金额 |
| `won` / `wonAmount` / `wonRate` | number | 已成交条数、金额、成交率 |
| `lost` / `unconverted` / `invalid` / `recycled` | number | 已输单、未转化关闭、无效关闭、超期回收 |

`respEffect`（近 12 个月、提交已满 60 天的转介绍）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `buckets` | array | 按首联时长分组：`{ name, count, convRate, wonRate }` |
| `within24WonRate` | number | 24 小时内首联的成交率 |
| `over24WonRate` | number | 超过 24 小时首联的成交率 |

`trend[]`：`{ label, current, leads, wonCount, firstContactRate }`，`current` 表示是否为当前未结束的月份。

`byRep[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `repId` / `repName` / `teamId` / `teamName` | string | 销售及所属团队 |
| `received` | number | 本期接收条数 |
| `firstContactRate` | number | 24 小时首联达标率 |
| `medianRespHours` | number | 中位首响（小时） |
| `convRate` | number | 转商机率 |
| `wonCount` / `wonAmount` | number | 成交单数、金额 |
| `feedbackRate` | number | 回执率 |
| `recycled` | number | 超期回收条数 |
| `open` / `highRisk` | number | 当前未成交在手、其中高风险（快照） |

`byCs[]`：`{ csId, csName, referred, validRate, convRate, wonCount, wonAmount, feedbackRate, open, highRisk }`，含义同上，`referred` 为本期转介绍条数。

`lost`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `total` | number | 本期结束且未成交的条数 |
| `avoidable` / `avoidableAmount` | number | 可避免流失（超期回收 + 输单原因为跟进不及时）条数、金额 |
| `kinds` | array | `{ key, name, count, amount }`，`key`：`RECYCLED`、`LOST_SLOW`、`LOST_OTHER`、`UNCONVERTED`、`INVALID` |

## GET `/referrals/open`

未成交清单，后端分页。

| 参数 | 说明 |
| --- | --- |
| `teamId` / `repId` | 全局筛选 |
| `tag` | 快捷筛选：`all` 全部、`hi` 高风险、`mid` 需关注、`wait` 待分配 / 待首联、`nofu` 超 7 天无跟进、`stall` 商机停滞 / 超期、`old` 账龄超 30 天、`big` 金额 ≥ 30 万、`urged` 已催办 |
| `keyword` | 搜索客户名称、接收销售、客服转介绍人 |
| `page` / `size` | 分页 |
| `sortBy` | `risk`（默认，降序）、`company`、`referrerName`、`createdAt`、`ageDays`、`ownerName`、`status`、`amount`、`lastFollow` |
| `order` | `asc` / `desc` |

`list[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 转介绍（线索）编号 |
| `company` | string | 客户名称 |
| `sub` | string | 转介绍场景，如「售后服务发现增购」 |
| `isOldCustomer` | boolean | 是否老客户 |
| `referrerId` / `referrerName` | string | 客服转介绍人 |
| `createdAt` | string | 提交时间 |
| `ageDays` | number | 账龄（天，取整） |
| `ownerId` / `ownerName` | string | 接收销售，未分配为 `null` |
| `status` / `statusName` | string | 转介绍状态 |
| `oppId` | string | 已转商机时的商机编号 |
| `stageId` / `stageName` | string | 商机当前阶段 |
| `amount` | number | 金额（万元） |
| `amountEstimated` | boolean | `true` 表示尚未转商机，金额为线索预估值 |
| `lastFollowAt` | string | 最近跟进时间 |
| `noFollowDays` | number | 距最近跟进的天数；从未跟进时从分配或提交时间起算 |
| `risk` / `riskName` | number / string | 风险等级 |
| `reasons` | string[] | 风险原因（面向用户的文字） |
| `urgedAt` | string | 最近一次催办时间 |

## GET `/referrals/open/export`

入参同 `/referrals/open`（不含分页），返回文件流。

## GET `/referrals/badge`

返回 `{ highRisk }`：当前登录人权限范围内的高风险转介绍条数，用于侧边栏角标。

## GET `/referrals/:id`

在清单行字段的基础上增加：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `open` | boolean | 是否仍未成交在跟（决定是否显示催办、改派按钮） |
| `teamName` | string | 接收销售所在团队 |
| `contact` / `industry` / `region` | string | 联系人、行业、区域 |
| `nextPlanAt` | string | 下次跟进计划时间 |
| `nextPlanLate` | boolean | 跟进计划是否已逾期 |
| `opp` | object | 已转商机时：`{ id, status, product, track }`，`track` 为阶段轨迹（见 [detail.md](./detail.md)） |
| `timeline` | array | 闭环时间线：`{ type, at, title, desc }`。`type`：`key` 关键节点、`bad` 异常、`warn` 提醒、空字符串为普通节点；`title` 支持 `**加粗**` |
| `followupTotal` | number | 跟进记录总数 |
| `followups` | array | 最近的跟进记录：`{ id, at, ownerId, ownerName, type, note, hasNext, nextAt }` |

## GET `/referrals/:id/assignees`

返回 `{ id, company, ownerId, ownerName, candidates, reasons }`。

- `candidates[]`：`{ repId, repName, teamName, firstContactRate, openReferrals }`，按近 90 天转介绍 24 小时首联达标率降序，不含当前负责人
- `reasons`：可选的改派原因（字符串数组）

## POST `/referrals/:id/assign`

请求体：`{ "repId": "U05", "reason": "原负责人超时未首联" }`

返回 `{ id, ownerId, ownerName, slaRestarted }`。`slaRestarted` 为 `true` 表示该转介绍尚未首联，首联时限从现在重新计时。

业务规则：线索换负责人；已转商机的同步更换商机负责人；历史跟进记录保留。

## POST `/referrals/urge`

请求体：`{ "ids": ["L06408", "L05437"] }`

返回 `{ count, repNames, urgedAt }`：实际催办条数（未分配的不催办）、被催办的销售姓名（去重）、催办时间。

业务规则：向负责销售发送企业微信和 CRM 待办，并抄送其主管；24 小时后复查，仍无跟进则升级。

## POST `/referrals/urge-high-risk`

请求体：`{ "teamId": "T3", "repId": null }`（当前页面的团队、销售筛选）

对范围内全部高风险且已分配的转介绍执行催办，返回结构同 `/referrals/urge`。
