# 复盘报告 `/review`

页面：`src/views/ReviewView.vue`（各节：`src/views/review/`），接口定义：`src/api/review.js`，模拟实现：`src/mock/handlers/review.js`。

支持的全局筛选：`range`、`teamId`。复盘只按自然月 / 季度做，`range` 只支持 `m` 本月、`pm` 上月、`q` 本季度，传其他值返回 400「复盘报告只支持本月、上月、本季度」；不传按本月。通用约定见 [README](./README.md)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/review/summary` | 复盘报告全文 |
| GET | `/review/actions` | 某个复盘范围的行动项 |
| POST | `/review/actions` | 新增行动项 |
| PUT | `/review/actions/:id` | 修改行动项 |
| DELETE | `/review/actions/:id` | 删除行动项 |
| POST | `/review/actions/reset` | 恢复系统建议 |

报告里的结论、亮点、问题、建议都是后端按规则生成的文字，前端只负责展示。规则列在本文末尾，后端实现时可按业务需要调整文案和阈值，只要返回结构不变。

## GET `/review/summary`

入参：`range`、`teamId`。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `period` | object | 统计区间，见通用约定 |
| `scopeName` | string | 当前数据范围名称 |
| `generatedAt` | string | 报告生成时间 |
| `conclusion` | object | 一句话结论，见下 |
| `goal` | object | 一、目标达成，见下 |
| `attribution` | object | 二、成交额变化归因，见下 |
| `process` | object | 三、过程指标，见下 |
| `highlights` | array | 四、亮点。每条 `{ level, text, link }`，`level` 固定为 `good` |
| `problems` | array | 四、问题。每条 `{ level, text, link }`，`level` 固定为 `bad` |
| `referral` | object | 五、转介绍专项，见下 |
| `lost` | object | 六、输单复盘，见下 |
| `actions` | object | 七、行动项，结构同 `GET /review/actions` 的返回 |

`conclusion`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `compareText` | string | 对比对象的说法，如「较上月同期」 |
| `cause` | string | 成交额变化的主要原因（可含 `**加粗**`） |
| `topIssue` | string | 最需要解决的问题（纯文本）；没有问题时为 `null` |

`goal`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `wonAmount` / `wonAmountPrev` | number | 本期、上期成交额（万元） |
| `wonCount` | number | 本期成交单数 |
| `target` | number | 本期目标 |
| `achieveRate` | number | 达成率 |
| `gapAmount` | number | 目标缺口 = 目标 − 成交额；超额时为负数 |
| `finalStageName` | string | 最后一个销售阶段的名称 |
| `finalStageAmount` | number | 当前处于最后一个阶段的在手商机金额（最可能补上缺口的部分） |
| `teams` | array | 各团队：`{ teamId, teamName, leader, wonAmount, target, achieveRate }` |
| `reps` | array | 各销售，按达成率降序：`{ repId, repName, teamId, wonAmount, target, achieveRate, pace }` |

`pace`：`AHEAD` 达成率 ≥ 时间进度；`NEAR` 落后时间进度不到 20 个百分点；`BEHIND` 落后 20 个百分点及以上。已结束的区间时间进度按 1 计。

`attribution`：把成交额拆成 结案商机数 × 赢单率 × 客单价，依次替换，得到每个因素对成交额变化的贡献。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `wonAmount` / `wonAmountPrev` | number | 本期、上期成交额 |
| `changeAmount` | number | 变化额 = 本期 − 上期 |
| `factors` | array | 三个因素，见下 |
| `mainFactor` | string | 贡献绝对值最大的因素的 `key` |
| `diagnosis` | string | 针对主因素的解读 |
| `sources` | array | 各来源的成交额变化：`{ source, sourceName, wonAmount, wonAmountPrev, changeAmount }` |

`factors[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `key` | string | `closedCount` 结案商机数（赢单 + 输单）、`winRate` 赢单率、`avgAmount` 客单价 |
| `name` | string | 因素名称 |
| `value` / `valuePrev` | number | 本期、上期的值 |
| `effectAmount` | number | 对成交额变化的贡献（万元，可正可负），三项之和等于 `changeAmount` |

贡献的算法（下标 0 为上期、1 为本期；N 结案数，W 赢单率，A 客单价）：结案数 `(N1 − N0) × W0 × A0`；赢单率 `N1 × (W1 − W0) × A0`；客单价 `N1 × W1 × (A1 − A0)`。

`process`（`xxxPrev` 为上期的值）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `leads` / `leadsPrev` | number | 新增线索数 |
| `leadsBySource` | array | 各来源的线索数：`{ source, sourceName, count }` |
| `validRate` / `validRatePrev` | number | 线索有效率（同期群） |
| `newOpps` / `newOppsPrev` | number | 新增商机数 |
| `newOppAmount` | number | 新增商机金额 |
| `oppLeadRate` / `oppLeadRatePrev` | number | 新增商机数 ÷ 新增线索数 |
| `winRate` / `winRatePrev` | number | 赢单率 |
| `wonCount` / `lostCount` | number | 赢单数、输单数 |
| `avgAmount` / `avgAmountPrev` | number | 客单价 |
| `cycleDays` / `cycleDaysPrev` | number | 平均成交周期（天） |
| `followups` / `followupsPrev` | number | 跟进次数 |
| `followupsPerRep` | number | 人均跟进次数 |
| `visitRate` / `visitRatePrev` | number | 面访占比 |
| `mktRespRate` / `mktRespRatePrev` | number | 线上营销线索首响达标率 |
| `mktMedianRespHours` | number | 线上营销线索中位首响时长（小时） |
| `firstContactRate` / `firstContactRatePrev` | number | 转介绍 24 小时首联达标率 |
| `medianRespHours` | number | 转介绍中位首响时长（小时） |

`referral`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `leads` | number | 本期新增转介绍条数 |
| `firstContactRate` | number | 24 小时首联达标率 |
| `wonAmount` | number | 本期转介绍来源的成交额 |
| `open` | number | 未成交转介绍条数（快照） |
| `highRisk` | number | 其中高风险条数 |
| `byRep` | array | 高风险最多的销售，最多 5 人：`{ repId, repName, teamName, highRisk, open, highRiskAmount }` |
| `insights` | array | 结论，见通用约定里的 insight 结构 |

`lost`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `count` / `amount` | number | 本期输单数、金额 |
| `reasons` | array | 输单原因，按金额降序：`{ reason, count, amount, avoidable }`，`avoidable` 表示属于可避免的流失（原因是「跟进不及时」） |
| `top` | array | 金额最大的 5 个输单：`{ id, company, ownerId, ownerName, source, sourceName, lostStageId, lostStageName, lostReason, amount }`，`id` 为商机编号 |

## 行动项

行动项按「复盘范围」保存，一个范围 = 一个账期 + 一个团队（不选团队为全公司）。某个范围还没有人编辑过时，返回系统按本期问题生成的建议（`suggested: true`）；第一次新增、修改或删除时，后端把当时的系统建议整体保存下来（编号不变）再执行操作，此后该范围的行动项不再随数据变化。

模拟后端直接用 `range` 编码做账期的键，真实后端需要换算成实际账期（如 `2026-12`、`2026Q4`），否则跨月后「本月」会读到上个月的行动项。

行动项结构：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 编号。系统建议为 `S-{range}-{teamId 或 all}-{序号}`，人工新增为 `A{序号}` |
| `content` | string | 内容；未填为 `null` |
| `assignee` | string | 负责人（自由文本）；未填为 `null` |
| `dueDate` | string | 截止日期 `YYYY-MM-DD`；未填为 `null` |
| `status` / `statusName` | string | `TODO` 未开始、`DOING` 进行中、`DONE` 已完成、`CANCELLED` 已取消 |

### GET `/review/actions`

入参：`range`、`teamId`。

返回：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `suggested` | boolean | `true` 表示列表是系统建议，尚未保存过 |
| `list` | array | 行动项 |
| `statuses` | array | 可选状态：`{ key, name }` |

### POST `/review/actions`

请求体：`{ range, teamId, content, assignee, dueDate, status }`，后四项可省略（默认内容和负责人为空、截止日期为 7 天后、状态 `TODO`）。返回新增的行动项。

### PUT `/review/actions/:id`

请求体：`{ content, assignee, dueDate, status }` 中需要修改的字段，没有出现的字段不改。返回修改后的行动项。

校验：`dueDate` 不是 `YYYY-MM-DD` 返回 400「截止日期格式应为 YYYY-MM-DD」；`status` 不在可选状态里返回 400「行动项状态不正确」；编号不存在返回 404「行动项不存在」。新增接口同样校验。

### DELETE `/review/actions/:id`

返回 `{ id }`。编号不存在返回 404。

### POST `/review/actions/reset`

请求体：`{ range, teamId }`。丢弃该范围已保存的行动项，返回结构同 `GET /review/actions`（此时 `suggested` 为 `true`）。

## 文字生成规则

**亮点与问题**（同一条规则按结果进入亮点或问题）：

| 规则 | 亮点 | 问题 |
| --- | --- | --- |
| 目标达成 | 达成率 ≥ 时间进度 | 达成率 < 时间进度 |
| 来源成交额变化 | 增加最多的来源（增量 > 0） | 减少最多的来源（减少 > 0） |
| 赢单率 | 提升 ≥ 2 个百分点 | 下降 ≥ 2 个百分点，并带出金额最大的输单原因 |
| 个人进度 | 达成率高出时间进度 10 个百分点以上的销售（最多 4 人） | 达成率低于时间进度 20 个百分点以上的销售（最多 5 人，新人不计） |
| 新增商机 | 比上期增加超过 8% | 比上期减少超过 8% |
| 新增线索 | — | 比上期减少超过 10% |
| 成交周期 | 比上期缩短超过 3 天 | — |
| 转介绍 24 小时首联达标率 | ≥ 80% | < 80% |
| 营销线索首响达标率 | — | < 70% |
| 高风险转介绍 | — | 存在高风险转介绍，并带出名下最多的销售 |
| 停滞商机 | — | 停滞金额占在手金额超过 15% |
| 可避免流失的转介绍 | — | 本期结束且未成交的转介绍里，有超期回收或因「跟进不及时」输单的 |

`conclusion.topIssue`：问题里第一条提到转介绍的；没有时取目标达成之外的第一条问题。

**系统建议的行动项**：

| 触发条件 | 内容 | 负责人 | 截止 |
| --- | --- | --- | --- |
| 存在高风险转介绍 | 处理高风险转介绍，名下最多的销售优先 | 该销售所在团队的负责人 | 3 天后 |
| 存在停滞商机 | 逐单过停滞商机，明确推进动作或关闭 | 各部门负责人 | 7 天后 |
| 营销线索首响达标率 < 80% | 超时自动提醒销售并抄送主管 | 销售运营 | 14 天后 |
| 有待分配的转介绍，或首联达标率 < 80% | 周末值班分配，首联达标率纳入周会通报 | 销售运营 + 客服主管 | 7 天后 |
| 有明显落后的销售 | 与落后最多的 3 人一对一复盘 | 这些销售所在团队的负责人 | 5 天后 |
| 有 A 级客户逾期未回访 | 本周内全部完成回访 | 客户负责人 | 5 天后 |
