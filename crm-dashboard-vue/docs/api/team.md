# 团队与个人 `/team`

页面：`src/views/TeamView.vue`（个人画像抽屉：`src/views/team/RepProfileDrawer.vue`），接口定义：`src/api/team.js`，模拟实现：`src/mock/handlers/team.js`。

支持的全局筛选：`range`、`teamId`。本页不按销售、来源筛选。通用约定见 [README](./README.md)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/team/summary` | 页面汇总 |
| GET | `/team/reps/:id` | 个人画像 |

## 口径

**进度判断用的时间进度** `timeProgress`：未结束的区间取实际时间进度；已结束的区间和滚动区间（近 90 天）按 1 计。

**团队进度** `pace`：

| 编码 | 名称 | 判定 |
| --- | --- | --- |
| `AHEAD` | 领先进度 | 达成率 ≥ 时间进度 |
| `ON_TRACK` | 基本同步 | 达成率 ≥ 时间进度 − 15 个百分点 |
| `BEHIND` | 落后进度 | 其余 |

**个人画像** `profile`：活动量（本期跟进次数，对比当前范围内销售的中位数）× 产出（达成率对比时间进度）。

| 编码 | 名称 | 判定（自上而下，先命中先用） |
| --- | --- | --- |
| `NEW_HIRE` | 新人 | 入职不满半年（183 天） |
| `STAR` | 明星 | 达成率 ≥ 时间进度，且跟进次数 ≥ 中位数 |
| `EFFICIENT` | 高效 | 达成率 ≥ 时间进度，跟进次数低于中位数 |
| `BUSY_LOW` | 勤奋低效 | 达成率 < 时间进度 − 15 个百分点，且跟进次数 ≥ 中位数 |
| `BOTH_LOW` | 双低 | 达成率 < 时间进度 − 15 个百分点，跟进次数低于中位数 |
| `NORMAL` | 正常 | 其余（含没有目标的情况） |

每种画像对应一段固定的辅导建议 `advice`，由后端返回。

**风险标签** `flags`（字符串数组，可同时命中多个）：

| 标签 | 判定 |
| --- | --- |
| 转介绍响应慢 | 本期转介绍到期应首联 ≥ 3 条，且 24 小时首联达标率 < 60% |
| 停滞商机多 | 在手停滞商机 ≥ 4 个 |
| 自开发不足 | 本期自开发线索数 < 范围内中位数的一半（新人除外） |
| 转介绍高风险多 | 名下高风险转介绍 ≥ 3 条 |
| 赢单率偏低 | 本期结案 ≥ 4 单，且赢单率 < 范围整体赢单率的 60% |
| 业绩依赖某来源 | 本期成交 ≥ 3 单，且某一来源的成交额占比 > 75%。文字为「业绩依赖」+ 来源名称 |

## GET `/team/summary`

入参：`range`、`teamId`。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `period` | object | 统计区间，见通用约定 |
| `scopeName` | string | 当前数据范围名称 |
| `timeProgress` | number | 进度判断用的时间进度（0–1） |
| `teams` | array | 团队卡片，见下。选了团队时只返回该团队 |
| `reps` | array | 销售排行榜，每人一行，见下 |
| `diagnoses` | array | 个人诊断清单，见下 |
| `quadrant` | object | 活动量 × 产出散点，见下 |
| `radar` | object | 能力雷达，见下 |
| `sourceMix` | object | 个人业绩的来源结构，见下 |

`teams[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `teamId` / `teamName` / `leader` | string | 团队、负责人 |
| `headcount` | number | 销售人数 |
| `wonAmount` | number | 本期成交额（万元） |
| `target` | number | 本期目标（万元） |
| `achieveRate` | number | 达成率 |
| `pace` / `paceName` | string | 进度 |
| `winRate` | number | 赢单率 |
| `wonAmountPerRep` | number | 人均成交额 |
| `followupsPerRep` | number | 人均跟进次数 |
| `openAmount` | number | 在手商机金额（快照） |
| `stalledCount` | number | 停滞商机数（快照） |
| `referralSlaRate` | number | 本期转介绍 24 小时首联达标率 |

`reps[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `repId` / `repName` / `teamId` / `teamName` | string | 销售及所属团队 |
| `level` | string | 职级 |
| `joinedAt` | string | 入职时间；数据起始日之前入职的为 `null` |
| `isNew` | boolean | 是否新人（入职不满半年） |
| `profile` / `profileName` | string | 画像 |
| `advice` | string | 辅导建议 |
| `flags` | string[] | 风险标签 |
| `wonAmount` | number | 本期成交额 |
| `target` | number | 本期目标 |
| `achieveRate` | number | 达成率；没有目标时为 `null` |
| `wonCount` / `lostCount` | number | 本期赢单数、输单数 |
| `winRate` | number | 赢单率 |
| `avgAmount` | number | 客单价 |
| `leads` | number | 本期新增线索数 |
| `selfLeads` | number | 其中销售自开发的线索数 |
| `convRate` | number | 线索转商机率（同期群） |
| `newOpps` | number | 本期新增商机数 |
| `followups` | number | 本期跟进次数 |
| `slaRate` | number | 首响达标率：线上营销（`rules.mktSlaH` 小时）与客服转介绍（`rules.csSlaH` 小时）线索合并计算 |
| `referralSlaRate` | number | 转介绍 24 小时首联达标率 |
| `openAmount` / `openCount` | number | 在手商机金额、数量（快照） |
| `stalledCount` | number | 停滞商机数（快照） |
| `openReferrals` | number | 未成交转介绍条数（快照） |
| `highRiskReferrals` | number | 其中高风险条数 |

`diagnoses[]`：`{ repId, repName, profile, profileName, achieveRate, followups, winRate, advice, flags }`。排序：双低 → 勤奋低效 → 新人 → 正常 → 高效 → 明星，同类按达成率升序（最需要辅导的在前）。

`quadrant`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `medianFollowups` | number | 范围内销售跟进次数的中位数（纵向分界线） |
| `medianWonAmount` | number | 范围内销售成交额的中位数（横向分界线） |
| `maxOpenAmount` | number | 范围内销售在手金额的最大值（至少为 1），用于气泡大小 |
| `teams` | array | 按团队分组：`{ teamId, teamName, points }`；`points[]` 为 `{ repId, repName, profileName, followups, wonAmount, achieveRate, winRate, openAmount }` |

`radar`（全公司口径，不受团队筛选影响）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `dims` | string[] | 维度名称：自拓线索、首响达标、线索转商机、赢单率、客单价、跟进量 |
| `reps` | array | 每位销售：`{ repId, repName, scores }`，`scores` 与 `dims` 一一对应，取值 0–100：该销售本期的原始值 ÷ 全员最高值 × 100 |
| `average` | number[] | 全员平均值折算后的得分 |
| `defaultRepIds` | string[] | 页面默认选中对比的销售 |

`sourceMix`：`repNames` 为销售姓名（按成交额降序）；`series[]` 为 `{ source, sourceName, data }`，`data` 是各销售在该来源的成交额，与 `repNames` 一一对应。

## GET `/team/reps/:id`

入参：`range`、`teamId`（与汇总接口相同，画像和风险标签的基准是当前范围）。销售不存在或不在当前团队范围内时返回 404。

返回 `period` 和 `reps[]` 一行的全部字段，另加：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `openOpps` | array | 在手商机，停滞的排在前面，其次按金额降序，最多 6 条：`{ id, company, stageId, stageName, amount, lastFollowAt, health }`，`health` 结构同 [detail.md](./detail.md) |
| `referrals` | array | 未成交转介绍，按风险等级、金额降序，最多 5 条：`{ id, company, status, statusName, risk, riskName, reason, amount }`，`reason` 为首要风险原因，风险正常时为 `null`；状态编码见 [referral.md](./referral.md) |
