# 来源分析 `/sources`

页面：`src/views/SourceView.vue`（漏斗子组件 `src/views/source/SourceFunnel.vue`），接口定义：`src/api/source.js`，模拟实现：`src/mock/handlers/source.js`。

支持的全局筛选：`range`、`teamId`、`repId`。本页不按来源筛选，前端不会传 `source`。通用约定见 [README](./README.md)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/sources/summary` | 页面汇总 |
| GET | `/sources/late-leads` | 超时未首联线索（分页） |
| POST | `/sources/late-leads/urge` | 催办超时未首联的线索 |

本页通用口径：

- 线索、商机都按负责销售归属到销售和团队；`teamId`、`repId` 据此限定范围。
- 线索按创建时间归属统计区间；新增商机按商机创建时间；赢单、输单按结案时间。
- 同期群：以「本期新增的线索」为分母，看这批线索截至数据截止时间走到了哪一步，与结果发生在哪一期无关。
- 有效率 = 有效线索数 ÷ 已判定是否有效的线索数；转商机率 = 已转商机的线索数 ÷ 线索数；赢单率 = 赢单数 ÷（赢单数 + 输单数）。
- 首响时长 = 首次联系时间 − 分配时间（小时）。首响时限：线上营销为 `/meta` 的 `rules.mktSlaH` 小时，客服转介绍为 `rules.csSlaH` 小时；销售自开发没有首响考核。
- 营销投放额按渠道、按自然月登记；统计区间不是整月时，按区间与该月重叠的时长占整月的比例折算。投放额不拆分到团队和销售：选了 `teamId` / `repId` 时，成交额是该范围的，投放额仍是全公司的。

## GET `/sources/summary`

入参：`range`、`teamId`、`repId`。

`sources`、`mix`、`channels`、`closeReasons` 按 `range` 统计；`trend`、`respEffect`、`repFit` 为固定时间窗口，不随 `range` 变化；`lateLeadCount` 和 `sources[].openAmount` 是当前快照。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `period` | object | 统计区间，见通用约定 |
| `scopeName` | string | 当前数据范围名称，如「全公司」「销售三部」 |
| `sources` | array | 三类来源的概览与漏斗，固定按 `SELF`、`MKT`、`CS` 的顺序各一项，见下 |
| `trend` | object | 近 12 个月各来源的月度趋势，见下 |
| `mix` | array | 量与质：各来源在线索、有效线索、新增商机、成交额里的占比，见下 |
| `channels` | array | 渠道 / 子来源明细，见下 |
| `respEffect` | object | 线上营销首响时长与转商机率的关系，见下 |
| `closeReasons` | object | 本期关闭的线索没有转成商机的原因，见下 |
| `lateLeadCount` | number | 当前超时未首联的线索条数，等于 `/sources/late-leads` 的 `total` |
| `repFit` | object | 每名销售在三类来源上的转商机率，见下 |

`sources[]`（`xxxPrev` 为上一期的值）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `source` / `sourceName` | string | 来源编码、名称 |
| `wonAmount` | number | 本期赢单金额（万元） |
| `wonCount` | number | 本期赢单数 |
| `wonShare` | number | 该来源赢单金额 ÷ 三类来源赢单金额合计；本期没有赢单时为 `null` |
| `leads` / `leadsPrev` | number | 本期、上一期新增线索数；没有可对比的上一期时 `leadsPrev` 为 `null` |
| `validRate` | number | 本期新增线索的有效率（同期群） |
| `convRate` | number | 本期新增线索的转商机率（同期群） |
| `winRate` | number | 本期赢单率 |
| `avgAmount` | number | 客单价（万元）= 本期赢单金额 ÷ 赢单数；没有赢单时为 `null` |
| `cycleDays` | number | 成交周期（天）：本期赢单的商机，从对应线索的创建时间到赢单时间的平均值；没有赢单时为 `null` |
| `customerReferralRate` | number | 老带新占比，仅销售自开发：本期新增线索中子来源为「客户推荐（老带新）」的比例；其他来源为 `null` |
| `firstContactRate` | number | 首响（首联）达标率，仅线上营销、客服转介绍。统计本期新增且已分配的线索：分母 = 已首次联系 + 尚未联系但已超过时限；分子 = 首响时长不超过时限。销售自开发为 `null` |
| `medianRespHours` | number | 中位首响时长（小时），仅线上营销、客服转介绍：本期新增且已首次联系的线索；销售自开发为 `null` |
| `openAmount` | number | 该来源当前在手商机金额（万元），快照 |
| `spendAmount` | number | 本期营销投放额（万元），全部营销渠道合计，仅线上营销；其他来源为 `null` |
| `roi` | number | 投入产出，仅线上营销：本期赢单金额 ÷ 本期投放额（如 `6.44` 表示 1 : 6.44）；投放额为 0 或其他来源为 `null` |
| `funnel` | object | 本期新增线索的漏斗（同期群），见下 |

`sources[].funnel`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `steps` | array | 漏斗的 5 步，顺序固定，见下 |
| `wonAmount` | number | 这批线索转成的商机里已赢单的金额（万元） |
| `wonRate` | number | 线索到成交的转化率 = 已赢单的线索数 ÷ 新增线索数 |
| `pending` | number | 仍在推进的线索数：尚未转商机且线索状态为待联系或跟进中，或已转商机且商机仍在手 |

`sources[].funnel.steps[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `key` | string | 步骤编码：`leads` 新增线索、`contacted` 已联系（有首次联系时间）、`valid` 有效线索、`converted` 转为商机、`won` 赢单（转成的商机已赢单） |
| `name` | string | 步骤名称 |
| `count` | number | 走到这一步的线索数 |
| `stepRate` | number | 相对上一步的转化率 = 本步数量 ÷ 上一步数量；第一步为 `null`。注意「有效线索」这一步的分母是已联系数，与 `validRate` 的分母（已判定数）不同 |

`trend`（最近 12 个自然月，含当月；CRM 启用之前的月份不返回）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `months` | array | 月份，从早到晚，见下 |
| `series` | array | 每个来源一项，见下 |

`trend.months[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `label` | string | 月份名称，如「26年1月」「2月」（第一个月和每年 1 月带年份） |
| `current` | boolean | 是否为当前尚未结束的月份 |

`trend.series[]`（三个数组都与 `months` 一一对应）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `source` / `sourceName` | string | 来源编码、名称 |
| `wonAmount` | number[] | 各月赢单金额（万元，保留 1 位小数） |
| `leads` | number[] | 各月新增线索数 |
| `newOpps` | number[] | 各月新增商机数 |

`mix[]`（每个来源一项。占比 = 该来源的数量 ÷ 三类来源合计，保留 3 位小数；合计为 0 时三项都是 `null`）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `source` / `sourceName` | string | 来源编码、名称 |
| `leadShare` | number | 本期新增线索数的占比 |
| `validLeadShare` | number | 本期新增线索中有效线索数的占比 |
| `newOppShare` | number | 本期新增商机数的占比 |
| `wonShare` | number | 本期赢单金额的占比 |

`channels[]`（`/meta` 的 `subSources` 里每个子来源一行，本期没有数据的也返回；顺序为来源、子来源的字典顺序）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `source` / `sourceName` | string | 来源编码、名称 |
| `sub` | string | 渠道 / 子来源名称 |
| `leads` | number | 本期新增线索数 |
| `validRate` | number | 本期新增线索的有效率（同期群） |
| `convRate` | number | 本期新增线索的转商机率（同期群） |
| `winRate` | number | 本期赢单率（该子来源的商机） |
| `wonCount` | number | 本期赢单数 |
| `wonAmount` | number | 本期赢单金额（万元） |
| `spendAmount` | number | 本期投放额（万元），仅营销渠道；其他为 `null` |
| `leadCost` | number | 线索成本（**元 / 条**）= 投放额 ÷ 新增线索数；没有投放或没有线索时为 `null` |
| `validLeadCost` | number | 有效线索成本（**元 / 条**）= 投放额 ÷ 有效线索数；没有投放或没有有效线索时为 `null` |
| `roi` | number | 投入产出 = 本期赢单金额 ÷ 本期投放额；没有投放时为 `null` |

`respEffect`（统计对象：近 365 天内创建、创建已满 45 天、已分配的线上营销线索；受 `teamId` / `repId` 限定）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `buckets` | array | 按首响时长分成 5 组，顺序固定，见下 |
| `neverCount` | number | 从未联系的线索数，等于最后一组的 `count` |
| `within2hConvRate` | number | 首响时长 ≤ 2 小时的线索的转商机率 |
| `over24hConvRate` | number | 首响时长 > 24 小时的线索的转商机率 |

`respEffect.buckets[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `name` | string | 分组名称：「30 分钟内」[0, 0.5) 小时、「30 分钟–2 小时」[0.5, 2)、「2–24 小时」[2, 24)、「24 小时以上」[24, ∞)、「从未联系」（没有首次联系时间） |
| `count` | number | 该组线索数 |
| `convRate` | number | 该组的转商机率；该组没有线索时为 `null` |

`closeReasons`（统计对象：关闭时间在本期、且填写了关闭原因的线索，包括判为无效和未转化关闭的）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `reasons` | string[] | 关闭原因，按条数从多到少 |
| `series` | array | 每个来源一项，见下 |

`closeReasons.series[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `source` / `sourceName` | string | 来源编码、名称 |
| `data` | number[] | 该来源各原因的线索条数，与 `reasons` 一一对应 |

`repFit`（统计对象：近 180 天内创建、且创建已满 14 天的线索）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `averages` | array | 各来源的全员平均转商机率，见下 |
| `reps` | array | 当前范围内的每名销售一项，见下 |

`repFit.averages[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `source` / `sourceName` | string | 来源编码、名称 |
| `convRate` | number | 全公司该来源线索的转商机率，不受 `teamId` / `repId` 影响 |

`repFit.reps[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `repId` / `repName` / `teamId` / `teamName` | string | 销售及所属团队 |
| `sources` | array | 该销售在每个来源上的表现，见下 |
| `bestSource` / `bestSourceName` | string | 相对优势最大的来源：各来源「本人转商机率 ÷ 全员均值」中最高的一个；三个来源样本都不足时为 `null` |
| `bestIndex` | number | `bestSource` 上的「本人转商机率 ÷ 全员均值」，如 `1.4` 表示是均值的 1.4 倍；页面按它给「相对优势」列排序 |
| `advantageRate` | number | 高于均值的幅度 = `bestIndex` − 1。只有 `bestIndex` ≥ 1.1 才算有明显优势，否则为 `null`（页面显示「无明显优势」） |

`repFit.reps[].sources[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `source` / `sourceName` | string | 来源编码、名称 |
| `leads` | number | 该销售名下该来源的线索数 |
| `convRate` | number | 转商机率；线索少于 8 条时样本不足，为 `null` |

## GET `/sources/late-leads`

超时未首联线索，后端分页。当前快照，不随 `range` 变化。

统计对象：来源为线上营销或客服转介绍、已分配销售、线索状态为待联系（尚未首次联系）、且距分配时间已超过该来源的首响时限。线索改派后如果仍未首联，分配时间更新为改派时间，首联重新计时。

| 参数 | 说明 |
| --- | --- |
| `teamId` / `repId` | 全局筛选 |
| `page` / `size` | 分页 |
| `sortBy` | `waitHours`（默认，降序）、`company`、`source`、`ownerName` |
| `order` | `asc` / `desc` |

`list[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 线索编号。页面点击行时用它打开线索明细（`GET /leads/:id`，见 [detail.md](./detail.md)） |
| `company` | string | 客户名称 |
| `sub` | string | 渠道 / 子来源 |
| `source` / `sourceName` | string | 来源编码、名称 |
| `ownerId` / `ownerName` | string | 负责销售 |
| `assignedAt` | string | 分配时间 |
| `waitHours` | number | 已等待时长（小时）= 数据截止时间 − 分配时间 |

## POST `/sources/late-leads/urge`

请求体：`{ "ids": ["L06602", "L06637"] }`（线索编号）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `count` | number | 实际催办条数（编号不存在或尚未分配销售的不催办） |
| `repNames` | string[] | 被催办的销售姓名（去重） |
| `urgedAt` | string | 催办时间 |

业务规则：向负责销售发送企业微信和 CRM 待办，并抄送其主管。催办记录与 `/referrals/urge` 共用：对转介绍线索催办后，转介绍明细里同样显示催办时间。没有任何一条可催办时返回业务错误（`code` 400，「没有可催办的线索」）。
