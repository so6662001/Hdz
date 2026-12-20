# 报表中心 `/reports`

页面：`src/views/ReportsView.vue`（单元格：`src/views/reports/ReportCell.vue`，订阅弹窗：`src/views/reports/SubscribeModal.vue`），接口定义：`src/api/report.js`，模拟实现：`src/mock/handlers/report.js` 和 `src/mock/handlers/report/`。

支持的全局筛选：`range`、`teamId`、`repId`、`source`。通用约定见 [README](./README.md)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/reports` | 报表目录 |
| GET | `/reports/:id` | 某张报表的定义与当前页数据 |
| GET | `/reports/:id/export` | 导出报表 |
| POST | `/reports/:id/subscription` | 订阅 / 修改订阅 |
| DELETE | `/reports/:id/subscription` | 取消订阅 |

报表页是通用渲染的：表头、列类型、对齐方式都来自接口返回的列定义，页面不知道任何一张具体报表。后端新增或调整报表，只要按本文的结构返回，前端不需要改动。

18 张标准报表各自的列清单见 [report-catalog.md](./report-catalog.md)。

## GET `/reports`

没有入参。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `defaultId` | string | 进入报表中心时默认打开的报表编号 |
| `groups` | array | 报表分组：`{ name, reports }`，`reports[]` 见下 |
| `subscriptionOptions` | object | 订阅弹窗的可选项：`frequencies` 推送频率、`times` 推送时间、`channels` 推送渠道，均为字符串数组 |

`reports[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 报表编号 |
| `group` | string | 所属分组 |
| `name` | string | 报表名称 |
| `description` | string | 用途说明 |
| `scope` | string | 统计口径的说法，如「期间 · 同期群」「当前快照」 |
| `audience` | string | 主要使用者 |
| `frequency` | string | 建议查看频率 |
| `subscribed` | boolean | 当前用户是否已订阅 |

## GET `/reports/:id`

| 参数 | 说明 |
| --- | --- |
| `range` / `teamId` / `repId` / `source` | 全局筛选。快照类、固定窗口类报表不受 `range` 影响 |
| `page` / `size` | 分页 |
| `sortBy` | 列的 `key`，按该列的取值排序；不传时按报表的默认顺序 |
| `order` | `asc` / `desc` |

返回目录里该报表的全部字段（`subscribed` 除外），另加：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `period` | object | 统计区间；报表不受时间范围影响时为 `null`，页面据此决定是否显示区间 |
| `detailType` | string | 行可以打开的明细：`lead` 线索、`opp` 商机、`customer` 客户、`referral` 转介绍；汇总类报表为 `null` |
| `columns` | array | 列定义，见下 |
| `list` | array | 当前页的行。每行以列的 `key` 为字段名；`detailType` 不为 `null` 时另有 `id`，即对应明细的编号 |
| `total` / `page` / `size` | number | 分页信息 |
| `subscription` | object | 当前用户对该报表的订阅：`{ frequency, time, channel, recipients, updatedAt }`；未订阅为 `null` |
| `subscriptionDefaults` | object | 未订阅时弹窗里的默认值：`{ frequency, time, channel, recipients }` |

`columns[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `key` | string | 列编码，也是行里的字段名和 `sortBy` 的取值 |
| `title` | string | 表头 |
| `type` | string | 列类型，见下 |
| `digits` | number | 展示的小数位数，只对 `amount`、`rate`、`ratio` 有意义，其余为 `null` |
| `align` | string | `left` / `right` |
| `description` | string | 口径说明，显示为表头的提示；没有为 `null` |

### 列类型

报表是定稿的表格输出，后端按列声明的类型和精度给值，页面展示、排序、导出用的是同一个值。

| `type` | 取值 | 页面展示 |
| --- | --- | --- |
| `text` | 字符串 | 原样 |
| `int` | 整数 | 原样 |
| `amount` | 金额（万元），已按 `digits` 舍入 | 原样 |
| `rate` | 比率 0–1，已按百分数的 `digits` 位舍入 | 百分数 |
| `duration` | 时长（小时） | 换算成分钟 / 小时 / 天 |
| `ratio` | 投入产出比 1 : N 里的 N | `1 : N` |
| `date` | `YYYY-MM-DD 00:00:00` | 日期 |
| `datetime` | `YYYY-MM-DD HH:mm:00` | 日期 + 时分 |
| `bool` | `true` / `false` | 是 / 否 |

- 取值为 `null` 表示没有内容，页面显示「—」。
- 非文字列的取值也可以是一段文字，表示这一行在该列是一个状态而不是数值（如首响用时列的「未联系」、最近跟进列的「无」），页面原样展示。
- 排序时数值按大小、文字按拼音比较；`null` 不论升序降序都排在最后。

## GET `/reports/:id/export`

入参同 `GET /reports/:id`（不含分页），按当前筛选和排序导出全部行，返回文件流。

导出文件里每个单元格与页面上显示的文字一致：比率带 `%`，时长是换算后的文字，日期只到天，布尔值是「是 / 否」；没有内容或不适用的单元格为空，算不出来的比率和时长为「—」。

## POST `/reports/:id/subscription`

请求体：

| 字段 | 说明 |
| --- | --- |
| `frequency` | 推送频率，取 `subscriptionOptions.frequencies` 之一 |
| `time` | 推送时间，取 `subscriptionOptions.times` 之一 |
| `channel` | 推送渠道，取 `subscriptionOptions.channels` 之一 |
| `recipients` | 接收人（自由文本，必填） |

返回 `{ reportId, frequency, time, channel, recipients, updatedAt }`。已订阅时再次提交即为修改。

校验不通过返回 400：「请选择推送频率」「请选择推送时间」「请选择推送渠道」「请填写接收人」；报表不存在返回 404。

## DELETE `/reports/:id/subscription`

返回 `{ reportId }`。
