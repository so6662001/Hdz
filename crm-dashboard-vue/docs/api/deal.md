# 成交分析 `/deals`

页面：`src/views/DealsView.vue`，接口定义：`src/api/deal.js`，模拟实现：`src/mock/handlers/deal.js`。

支持的全局筛选：`range`、`teamId`、`repId`、`source`。通用约定见 [README](./README.md)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/deals/summary` | 页面汇总 |
| GET | `/deals/won` | 成交明细（分页） |
| GET | `/deals/won/export` | 导出成交明细 |

本页用到的口径：

- 成交 = 商机赢单，按赢单时间归属统计区间；成交额为赢单商机金额合计（万元）。
- 赢单率 = 赢单数 ÷（赢单数 + 输单数），输单同样按结案时间归属。
- 成交周期 = 赢单时间 − 对应线索的创建时间（天）。
- 新客户 / 老客户：商机创建时该客户是否已有过成交。

## GET `/deals/summary`

入参：`range`、`teamId`、`repId`、`source`。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `period` | object | 统计区间，见通用约定 |
| `scopeName` | string | 当前数据范围名称 |
| `overview` | object | 成交概览，见下 |
| `newCustomer` / `oldCustomer` | object | 新客户、老客户各一组，见下 |
| `bigDeal` | object | 大单，见下 |
| `monthly` | array | 近 12 个月成交趋势，见下 |
| `byProduct` / `byIndustry` / `byRegion` | array | 本期成交按产品、行业、区域汇总：`{ name, count, amount }`，按成交额降序 |
| `amountBands` | array | 成交金额分段，见下 |
| `cycle` | object | 成交周期，见下 |

`overview`（`xxxPrev` 为上一期的值）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `wonAmount` / `wonAmountPrev` | number | 成交额 |
| `wonCount` / `wonCountPrev` | number | 成交单数 |
| `winRate` | number | 赢单率 |
| `avgAmount` / `avgAmountPrev` | number | 客单价 = 成交额 ÷ 成交单数 |
| `cycleDays` / `cycleDaysPrev` | number | 平均成交周期（天） |

`newCustomer` / `oldCustomer`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `wonCount` | number | 成交单数 |
| `wonAmount` / `wonAmountPrev` | number | 成交额 |
| `wonShare` | number | 占本期全部成交额的比例 |
| `avgAmount` | number | 客单价 |
| `winRate` | number | 该类客户的赢单率 |
| `cycleDays` | number | 平均成交周期（天） |

`bigDeal`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `thresholdAmount` | number | 大单门槛（万元），金额大于等于它算大单 |
| `wonCount` / `wonAmount` | number | 大单单数、金额 |
| `wonShare` | number | 大单金额占全部成交额的比例 |

`monthly[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `label` | string | 月份 |
| `current` | boolean | 是否为当前未结束的月份 |
| `newAmount` / `oldAmount` | number | 新客户、老客户成交额 |
| `wonCount` | number | 成交单数 |

`amountBands[]`（分段左闭右开：5 万以下、5–10 万、10–20 万、20–50 万、50 万以上）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `name` | string | 分段名称 |
| `count` / `amount` | number | 单数、金额 |
| `countRate` | number | 单数占比 |
| `amountRate` | number | 金额占比 |

`cycle`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `oppToWonDays` | number | 商机创建 → 赢单的平均天数 |
| `stageStdDays` | number | 各阶段标准停留天数之和 |
| `overStdDays` | number | `oppToWonDays` 超出 `stageStdDays` 的天数；未超出为 `null` |
| `bySource` | array | 各来源：`{ source, sourceName, leadToOppDays, oppToWonDays }`，`leadToOppDays` 为线索创建 → 转为商机的平均天数。选了来源筛选时只返回该来源 |
| `bands` | array | 成交周期分布：`{ name, count }`（分段左闭右开：30 天内、31–45、46–60、61–90、90 天以上） |

## GET `/deals/won`

本期成交明细，后端分页。

| 参数 | 说明 |
| --- | --- |
| `range` / `teamId` / `repId` / `source` | 全局筛选 |
| `page` / `size` | 分页 |
| `sortBy` | `amount`（默认，降序）、`closedAt`、`company`、`isOldCustomer`、`source`、`sub`、`product`、`ownerName`、`cycleDays`、`followupCount` |
| `order` | `asc` / `desc` |

`list[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 商机编号。页面点击行时用它打开商机明细（`GET /opportunities/:id`） |
| `closedAt` | string | 成交（赢单）时间 |
| `company` | string | 客户名称 |
| `industry` / `region` | string | 行业、区域 |
| `isOldCustomer` | boolean | 是否老客户 |
| `source` / `sourceName` | string | 来源 |
| `sub` | string | 子来源 / 渠道 |
| `product` | string | 产品 |
| `ownerId` / `ownerName` | string | 负责销售 |
| `amount` | number | 成交金额（万元） |
| `cycleDays` | number | 成交周期（天，取整） |
| `followupCount` | number | 该商机的跟进次数 |

## GET `/deals/won/export`

入参同 `/deals/won`（不含分页），返回文件流。
