# 报表清单

> 本文件由 `npm run api:examples` 按模拟后端里的报表定义（`src/mock/handlers/report/`）生成，请不要手工修改。

报表接口见 [report.md](./report.md)。每张报表的 `list[]` 行里，字段名就是下面各列的 `key`；列的类型见 report.md「列类型」。

## 线索

### L1 线索来源转化报表

按来源和渠道看线索的量、质量和最终成交，用来决定下一期把资源投到哪个渠道。

- 口径：期间 · 同期群。按全局时间范围 `range` 取数
- 使用者：营销负责人、销售总监；建议频率：每周一
- 行与默认顺序：每个来源下的每个渠道一行，期间内没有线索的渠道不出现
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `sourceName` | 来源 | text |  |
| `sub` | 渠道 / 子来源 | text |  |
| `leads` | 线索数 | int |  |
| `contacted` | 已联系 | int |  |
| `validLeads` | 有效线索 | int |  |
| `validRate` | 有效率 | rate（0 位小数） | 有效线索 ÷ 已完成有效性判定的线索 |
| `converted` | 转商机 | int |  |
| `convRate` | 转商机率 | rate（0 位小数） | 转为商机的线索 ÷ 线索数（同期群） |
| `wonCount` | 赢单 | int |  |
| `wonAmount` | 成交额（万元） | amount（1 位小数） | 这批线索截至今天带来的赢单金额 |
| `wonRate` | 线索→成交率 | rate（1 位小数） |  |

### L2 线索响应时效报表

谁接线索接得快、谁拖。营销线索要求 2 小时首响，客服转介绍要求 24 小时首联。

- 口径：期间。按全局时间范围 `range` 取数
- 使用者：销售主管；建议频率：每日
- 行与默认顺序：每位销售一行，按销售编号排列
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `repName` | 销售 | text |  |
| `teamName` | 团队 | text |  |
| `mktLeads` | 营销线索 | int |  |
| `mktSlaRate` | 2h 达标率 | rate（0 位小数） | 2 小时内首响 ÷（已首响 + 已超时未首响） |
| `mktMedianRespHours` | 营销中位首响 | duration |  |
| `csLeads` | 转介绍 | int |  |
| `csSlaRate` | 24h 达标率 | rate（0 位小数） |  |
| `csMedianRespHours` | 转介绍中位首响 | duration |  |
| `lateLeads` | 当前超时未首联 | int | 快照：已分配、未联系且已超过时限的线索数 |

### L3 线索明细表

期间内新增线索的逐条明细，用于核对和二次分析。

- 口径：期间。按全局时间范围 `range` 取数
- 使用者：销售运营；建议频率：按需导出
- 行与默认顺序：最新创建的在前
- 行明细：`detailType` 为 `lead`，行的 `id` 是线索编号

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `id` | 线索编号 | text |  |
| `createdAt` | 创建时间 | datetime |  |
| `company` | 客户 | text |  |
| `sourceName` | 来源 | text |  |
| `sub` | 子来源 | text |  |
| `referrerName` | 转介绍人 | text |  |
| `ownerName` | 销售 | text |  |
| `statusName` | 状态 | text |  |
| `respHours` | 首响时长 | duration |  |
| `validName` | 是否有效 | text |  |
| `closeReason` | 关闭原因 | text |  |
| `oppId` | 商机编号 | text |  |

## 商机

### O1 商机阶段推进报表

管道在各阶段的分布和健康度：每个阶段有多少、停了多久、多少已经超期或停滞。

- 口径：当前快照。不随时间范围 `range` 变化（返回的 `period` 为 `null`）
- 使用者：销售总监、销售主管；建议频率：每周一
- 行与默认顺序：每个阶段一行。超期不含已计入停滞的商机
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `stageName` | 阶段 | text |  |
| `winProb` | 阶段赢率 | rate（0 位小数） |  |
| `openCount` | 在手个数 | int |  |
| `openAmount` | 在手金额（万元） | amount（1 位小数） |  |
| `weightedAmount` | 加权金额（万元） | amount（1 位小数） | 在手金额 × 阶段赢率 |
| `avgDwellDays` | 平均停留（天） | int |  |
| `stdDays` | 标准时长（天） | int |  |
| `overCount` | 超期 | int | 停留超过标准时长 |
| `stallCount` | 停滞 | int | 停留超过标准 2 倍，或 14 天无跟进 |
| `stallAmount` | 停滞金额（万元） | amount（1 位小数） |  |

### O2 商机停滞与超期明细

需要主管介入的商机清单。周会上逐单过：推进、降级还是关闭。

- 口径：当前快照。不随时间范围 `range` 变化（返回的 `period` 为 `null`）
- 使用者：销售主管；建议频率：每周一、周四
- 行与默认顺序：在手商机里停留超过标准时长的全部商机；停滞在前，其次金额从高到低
- 行明细：`detailType` 为 `opp`，行的 `id` 是商机编号

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `healthName` | 健康度 | text |  |
| `id` | 商机编号 | text |  |
| `company` | 客户 | text |  |
| `sourceName` | 来源 | text |  |
| `ownerName` | 销售 | text |  |
| `teamName` | 团队 | text |  |
| `stageName` | 阶段 | text |  |
| `amount` | 金额（万元） | amount（1 位小数） |  |
| `dwellDays` | 阶段停留（天） | int |  |
| `stdDays` | 标准（天） | int |  |
| `noFollowDays` | 无跟进（天） | int |  |
| `nextPlanAt` | 下次计划 | date |  |
| `problem` | 问题 | text |  |

### O3 销售漏斗周报

每周的量：进来多少线索、产生多少商机、成交多少。看趋势而不是看单周。

- 口径：近 8 周（不受时间筛选）。不随时间范围 `range` 变化（返回的 `period` 为 `null`）
- 使用者：管理层；建议频率：每周一
- 行与默认顺序：最近 8 个自然周（周一起算，含本周），最近的在前
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `weekStart` | 周（周一） | date |  |
| `leads` | 新增线索 | int |  |
| `validLeads` | 有效线索 | int |  |
| `newOpps` | 新增商机 | int |  |
| `newOppAmount` | 商机金额（万元） | amount（1 位小数） |  |
| `wonCount` | 赢单 | int |  |
| `wonAmount` | 赢单金额（万元） | amount（1 位小数） |  |
| `lostCount` | 输单 | int |  |
| `winRate` | 赢单率 | rate（0 位小数） |  |
| `followups` | 跟进次数 | int |  |

### O4 输单原因分析报表

输在什么原因、哪个阶段、哪类来源。价格和竞品类原因反馈给产品与定价。

- 口径：期间。按全局时间范围 `range` 取数
- 使用者：销售总监、产品 / 定价负责人；建议频率：每月
- 行与默认顺序：期间内输单的商机按输单原因分组，输单数从多到少
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `lostReason` | 输单原因 | text |  |
| `lostCount` | 输单数 | int |  |
| `share` | 占比 | rate（0 位小数） |  |
| `lostAmount` | 输单金额（万元） | amount（1 位小数） |  |
| `topStageName` | 最常发生的阶段 | text |  |
| `selfCount` | 销售自开发 | int |  |
| `mktCount` | 线上营销 | int |  |
| `csCount` | 客服转介绍 | int |  |

## 客户与跟进

### F1 跟进记录明细表

期间内所有跟进记录，用于抽检记录质量。

- 口径：期间。按全局时间范围 `range` 取数
- 使用者：销售主管；建议频率：按需导出
- 行与默认顺序：最新的在前
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `at` | 时间 | datetime |  |
| `ownerName` | 销售 | text |  |
| `objectName` | 对象 | text |  |
| `company` | 客户 | text |  |
| `type` | 方式 | text |  |
| `note` | 跟进内容 | text |  |
| `nextAt` | 下次计划 | date |  |

### F2 逾期未回访客户清单

成交客户按等级要求定期触达：A 级 7 天、B 级 14 天、C 级 30 天。超过即进入本清单。

- 口径：当前快照。不随时间范围 `range` 变化（返回的 `period` 为 `null`）
- 使用者：销售主管、客户成功；建议频率：每周一
- 行与默认顺序：距最近一次触达超过等级要求的成交客户；按等级 A → C，同级按逾期天数从多到少
- 行明细：`detailType` 为 `customer`，行的 `id` 是客户编号

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `tier` | 等级 | text |  |
| `company` | 客户 | text |  |
| `industry` | 行业 | text |  |
| `ownerName` | 负责人 | text |  |
| `teamName` | 团队 | text |  |
| `wonAmount` | 累计成交（万元） | amount（1 位小数） |  |
| `lastTouchAt` | 最近触达 | date |  |
| `gapDays` | 距今（天） | int |  |
| `limitDays` | 要求（天） | int |  |
| `overdueDays` | 逾期（天） | int |  |

### F3 销售活动量报表

每个人的跟进量和方式结构。活动量是结果的先行指标。

- 口径：期间。按全局时间范围 `range` 取数
- 使用者：销售主管；建议频率：每周一
- 行与默认顺序：每位销售一行，跟进次数从多到少
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `repName` | 销售 | text |  |
| `teamName` | 团队 | text |  |
| `followups` | 跟进次数 | int |  |
| `phoneCount` | 电话 | int |  |
| `wechatCount` | 微信 | int |  |
| `visitCount` | 拜访 | int |  |
| `meetingCount` | 会议 | int |  |
| `emailCount` | 邮件 | int |  |
| `visitRate` | 面访占比 | rate（0 位小数） | （拜访 + 会议）÷ 跟进次数 |
| `nextPlanRate` | 约定下次占比 | rate（0 位小数） |  |
| `leadFollowups` | 线索跟进 | int |  |
| `oppFollowups` | 商机跟进 | int |  |
| `customerFollowups` | 客户回访 | int |  |

## 成交

### D1 成交明细表

期间内赢单商机逐条明细，含来源和成交周期。

- 口径：期间。按全局时间范围 `range` 取数
- 使用者：财务、销售运营；建议频率：每月
- 行与默认顺序：最近成交的在前
- 行明细：`detailType` 为 `opp`，行的 `id` 是商机编号

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `closedAt` | 成交日期 | date |  |
| `id` | 商机编号 | text |  |
| `company` | 客户 | text |  |
| `customerType` | 客户类型 | text |  |
| `industry` | 行业 | text |  |
| `region` | 区域 | text |  |
| `sourceName` | 来源 | text |  |
| `sub` | 子来源 | text |  |
| `product` | 产品 | text |  |
| `ownerName` | 销售 | text |  |
| `teamName` | 团队 | text |  |
| `amount` | 金额（万元） | amount（1 位小数） |  |
| `cycleDays` | 成交周期（天） | int | 线索创建 → 赢单 |
| `followups` | 跟进次数 | int |  |

### D2 营销渠道投入产出报表

每个线上渠道花了多少钱、买来多少有效线索、最后成交多少。

- 口径：期间（建议选季度 / 年）。按全局时间范围 `range` 取数
- 使用者：营销负责人；建议频率：每月
- 行与默认顺序：每个线上营销渠道一行。线索按创建时间、成交按赢单时间归属到期间
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `channel` | 渠道 | text |  |
| `spend` | 投放（万元） | amount（1 位小数） |  |
| `leads` | 线索数 | int |  |
| `validLeads` | 有效线索 | int |  |
| `leadCost` | 线索成本（元） | int | 投放额 ÷ 线索数 |
| `validLeadCost` | 有效线索成本（元） | int |  |
| `newOpps` | 新增商机 | int |  |
| `wonCount` | 成交单数 | int |  |
| `wonAmount` | 成交额（万元） | amount（1 位小数） | 期间内该渠道来源的赢单金额 |
| `roi` | 投入产出 | ratio | 成交额 ÷ 投放额 |

## 转介绍

### R1 转介绍未成交清单

所有已提交、还没成交也没关闭的客服转介绍，带风险等级和原因。这是转介绍管理最核心的一张表。

- 口径：当前快照。不随时间范围 `range` 变化（返回的 `period` 为 `null`）
- 使用者：销售总监、销售主管、客服主管；建议频率：每日
- 行与默认顺序：风险从高到低，其次金额从高到低
- 行明细：`detailType` 为 `referral`，行的 `id` 是转介绍编号

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `riskName` | 风险 | text |  |
| `id` | 线索编号 | text |  |
| `company` | 客户 | text |  |
| `sub` | 转介绍类型 | text |  |
| `referrerName` | 转介绍人 | text |  |
| `createdAt` | 提交日期 | date |  |
| `ageDays` | 账龄（天） | int | 今天 − 提交日期 |
| `ownerName` | 接收销售 | text |  |
| `teamName` | 团队 | text |  |
| `statusName` | 状态 | text |  |
| `stageName` | 商机阶段 | text |  |
| `amount` | 金额（万元） | amount（1 位小数） | 已转商机取商机金额，否则取线索预估金额 |
| `lastFollowAt` | 最近跟进 | date |  |
| `noFollowDays` | 无跟进（天） | int |  |
| `riskReason` | 风险原因 | text |  |

### R2 转介绍全流程跟踪表

期间内提交的每一条转介绍从提交到结果的全过程：分配用时、首联用时、是否回执、最终结果。客服可据此答复客户。

- 口径：期间 · 同期群。按全局时间范围 `range` 取数
- 使用者：客服主管、销售运营；建议频率：每周一
- 行与默认顺序：最新提交的在前
- 行明细：`detailType` 为 `referral`，行的 `id` 是转介绍编号

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `id` | 线索编号 | text |  |
| `createdAt` | 提交时间 | date |  |
| `referrerName` | 转介绍人 | text |  |
| `company` | 客户 | text |  |
| `sub` | 类型 | text |  |
| `ownerName` | 接收销售 | text |  |
| `assignHours` | 分配用时 | duration |  |
| `respHours` | 首联用时 | duration |  |
| `slaMet` | 24h 达标 | bool |  |
| `feedbackSent` | 已回执 | bool |  |
| `statusName` | 当前状态 | text |  |
| `amount` | 金额（万元） | amount（1 位小数） |  |
| `endAt` | 结束日期 | date |  |
| `closeReason` | 关闭 / 输单原因 | text |  |

### R3 客服转介绍人贡献报表

每位客服转介绍了多少、质量如何、带来多少成交。用于转介绍激励核算。

- 口径：期间 · 同期群。按全局时间范围 `range` 取数
- 使用者：客服主管、人力；建议频率：每月
- 行与默认顺序：每位客服一行，成交额从高到低
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `csName` | 客服 | text |  |
| `referred` | 转介绍数 | int |  |
| `validLeads` | 有效线索 | int |  |
| `validRate` | 有效率 | rate（0 位小数） |  |
| `converted` | 转商机 | int |  |
| `convRate` | 转商机率 | rate（0 位小数） |  |
| `wonCount` | 成交单数 | int |  |
| `wonAmount` | 成交额（万元） | amount（1 位小数） |  |
| `pending` | 仍在推进 | int |  |
| `feedbackRate` | 收到回执率 | rate（0 位小数） | 销售首联后向该客服回执的比例 |

### R4 销售承接转介绍报表

每位销售接了多少转介绍、接得及不及时、转化如何、手里还压着多少。用于调整分配和考核。

- 口径：期间 + 当前快照。按全局时间范围 `range` 取数
- 使用者：销售总监；建议频率：每周一
- 行与默认顺序：每位销售一行，当前高风险条数从多到少
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `repName` | 销售 | text |  |
| `teamName` | 团队 | text |  |
| `received` | 接收数 | int |  |
| `firstContactRate` | 24h 首联达标率 | rate（0 位小数） |  |
| `medianRespHours` | 中位首响 | duration |  |
| `feedbackRate` | 回执率 | rate（0 位小数） |  |
| `convRate` | 转商机率 | rate（0 位小数） |  |
| `wonCount` | 成交单数 | int |  |
| `wonAmount` | 成交额（万元） | amount（1 位小数） |  |
| `recycled` | 超期回收 | int | 分配后 30 天无人联系被回收 |
| `open` | 未成交在手 | int | 快照 |
| `highRisk` | 高风险 | int | 快照 |

## 团队

### T1 销售个人业绩报表

个人维度的结果与过程指标，用于绩效核算和一对一面谈。

- 口径：期间。按全局时间范围 `range` 取数
- 使用者：销售总监、人力；建议频率：每月
- 行与默认顺序：每位销售一行，成交额从高到低
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `repName` | 销售 | text |  |
| `teamName` | 团队 | text |  |
| `target` | 目标（万元） | amount（1 位小数） |  |
| `wonAmount` | 成交额（万元） | amount（1 位小数） |  |
| `achieveRate` | 达成率 | rate（0 位小数） |  |
| `wonCount` | 成交单数 | int |  |
| `lostCount` | 输单数 | int |  |
| `winRate` | 赢单率 | rate（0 位小数） |  |
| `avgAmount` | 客单价（万元） | amount（1 位小数） |  |
| `leads` | 新增线索 | int |  |
| `selfLeads` | 其中自开发 | int |  |
| `newOpps` | 新增商机 | int |  |
| `followups` | 跟进次数 | int |  |
| `openAmount` | 在手金额（万元） | amount（1 位小数） | 快照 |

### T2 团队月度目标达成表

各团队逐月的目标、成交与达成率，看趋势和稳定性。

- 口径：近 6 个月（不受时间筛选）。不随时间范围 `range` 变化（返回的 `period` 为 `null`）
- 使用者：管理层；建议频率：每月
- 行与默认顺序：近 6 个自然月 × 团队，最近的月份在前。只受团队筛选约束：团队成员取当月已入职的销售，成交与输单按结案时间归属到月，不区分来源
- 行明细：无（汇总行，不能打开明细）

| 列 `key` | 表头 | 类型 | 说明 |
| --- | --- | --- | --- |
| `month` | 月份 | text |  |
| `teamName` | 团队 | text |  |
| `leaderName` | 负责人 | text |  |
| `target` | 目标（万元） | amount（1 位小数） |  |
| `wonAmount` | 成交额（万元） | amount（1 位小数） |  |
| `achieveRate` | 达成率 | rate（0 位小数） |  |
| `wonCount` | 成交单数 | int |  |
| `winRate` | 赢单率 | rate（0 位小数） |  |
| `avgWonAmount` | 人均成交（万元） | amount（1 位小数） |  |
