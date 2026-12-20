# 明细抽屉 `/opportunities` `/leads` `/customers`

抽屉组件：`src/components/detail/OppDetail.vue`、`LeadDetail.vue`、`CustomerDetail.vue`，接口定义：`src/api/detail.js`，模拟实现：`src/mock/handlers/detail.js`（公共结构的转换在 `src/mock/dto.js`：`followupDto`、`healthDto`、`stageTrack`）。

各页面点击表格行时，通过 `useDetailStore().open('opp' | 'lead' | 'customer', id)` 打开对应的抽屉，抽屉用路径里的编号请求下面的接口。转介绍的闭环明细是另一个接口，见 [referral.md](./referral.md) 的 `GET /referrals/:id`。

不受全局筛选影响，没有 query 参数。通用约定见 [README](./README.md)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/opportunities/:id` | 商机明细 |
| GET | `/leads/:id` | 线索明细 |
| GET | `/customers/:id` | 客户明细 |

编号不存在时返回业务错误，`message` 分别为「商机不存在」「线索不存在」「客户不存在」：

```json
{ "code": 404, "message": "商机不存在", "data": null }
```

## 公共结构

### 跟进记录 `followups`

三个接口都返回 `followupTotal`（跟进记录总数）和 `followups`（最近的跟进记录，按跟进时间倒序，最多 10 条；没有跟进时为空数组）。转介绍明细里的 `followups` 也是这个结构。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 跟进记录编号 |
| `at` | string | 跟进时间 |
| `ownerId` / `ownerName` | string | 跟进人（销售） |
| `type` | string | 跟进方式，直接返回名称：`电话`、`微信`、`拜访`、`会议`、`邮件`（即 `/meta` 的 `followupTypes`） |
| `note` | string | 跟进内容 |
| `hasNext` | boolean | 是否约定了下次跟进。`false` 时页面显示「未约定下次跟进」 |
| `nextAt` | string | 下次跟进的计划时间；`hasNext` 为 `false` 时为 `null` |

各接口的取数范围：

| 接口 | 范围 |
| --- | --- |
| `/opportunities/:id` | 挂在该商机上的跟进记录（不含转商机之前线索阶段的跟进） |
| `/leads/:id` | 挂在该线索上的跟进记录 |
| `/customers/:id` | 该客户名下的全部跟进记录：直接挂在客户上的回访，以及挂在其线索、商机上的跟进 |

### 阶段轨迹 `track`

商机走过的阶段。固定每个阶段一个节点，顺序同 `/meta` 的 `stages`（当前 4 个），没到过的阶段也返回。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `stageId` / `stageName` | string | 阶段 |
| `stdDays` | number | 该阶段的标准停留天数（同 `/meta` 的 `stages[].stdDays`） |
| `enteredAt` | string | 进入该阶段的时间，取自阶段变更日志；没到过为 `null` |
| `stayDays` | number | 在该阶段停留的天数，向下取整。从进入该阶段算到进入下一阶段；最后到达的阶段算到结案时间，商机在手时算到现在。没到过为 `null` |
| `state` | string | 节点状态：`done` 已走过、`cur` 当前所在阶段、`todo` 未到达 |
| `level` | string | 当前阶段的健康度，取值同 `health.level`：`ok`、`over`、`stall`。只有 `state` 为 `cur` 的节点有值，其余为 `null` |

- 在手商机：当前阶段之前的节点为 `done`，当前阶段为 `cur`，之后的为 `todo`。
- 已结案的商机没有 `cur` 节点：到过的阶段都是 `done`（赢单为全部阶段，输单到输单时所在的阶段为止），其余为 `todo`。
- 页面上到过的节点显示「进入日期 · 停留天数」，没到过的显示「标准 N 天」；`cur` 节点按 `level` 着色（`ok` 蓝色、`over` 黄色、`stall` 红色）。

### 商机健康度 `health`

只有在手商机（`status` 为 `OPEN`）有值，已结案为 `null`。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `level` / `levelName` | string | 健康度：`ok` 正常、`over` 超期、`stall` 停滞 |
| `dwellDays` | number | 当前阶段已停留的天数（保留 2 位小数） |
| `stdDays` | number | 当前阶段的标准停留天数 |
| `noFollowDays` | number | 距最近一次跟进的天数（保留 2 位小数）；商机上还没有跟进记录时从商机创建时间起算 |
| `planLate` | boolean | 跟进计划是否缺失或逾期：没有约定下次跟进，或约定的下次跟进时间已经过去 3 天以上 |
| `reasons` | string[] | 面向用户的原因文字，页面原样显示成标签；没有时为空数组 |

`level` 的判定（`stallX`、`oppNoFollowD` 见 `/meta` 的 `rules`，「超过」是严格大于）：

| `level` | 条件 |
| --- | --- |
| `stall` | `dwellDays` 超过 `stdDays × rules.stallX`，或 `noFollowDays` 超过 `rules.oppNoFollowD` |
| `over` | 不满足停滞，且 `dwellDays` 超过 `stdDays` |
| `ok` | 其余 |

`planLate` 不影响 `level`，只在 `reasons` 里增加一条，所以 `level` 为 `ok` 时 `reasons` 也可能不为空。

`reasons` 按下面的顺序生成，文字里的天数向下取整：

| 条件 | 文字（示例） |
| --- | --- |
| 阶段停留超过标准的 `stallX` 倍 | `「商务谈判」已停留 198 天（标准 14 天）` |
| 阶段停留超过标准、未到 `stallX` 倍 | `「合同审批」停留 9 天，超标准 2 天` |
| 无跟进超过 `oppNoFollowD` 天 | `135 天无跟进` |
| 没有约定下次跟进 | `未约定下次跟进` |
| 约定的下次跟进已逾期 3 天以上 | `跟进计划已逾期` |

前两条只会出现一条，后两条只会出现一条。

## GET `/opportunities/:id`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 商机编号 |
| `company` | string | 客户名称 |
| `product` | string | 产品类型。演示数据的取值：`标准产品`、`定制方案`、`年度框架协议`、`配套服务` |
| `ownerId` / `ownerName` | string | 负责销售 |
| `amount` | number | 商机金额（万元） |
| `source` / `sourceName` | string | 一级来源，继承自来源线索 |
| `sub` | string | 二级来源 |
| `status` | string | 商机状态：`OPEN` 在手、`WON` 已赢单、`LOST` 已输单 |
| `statusName` | string | 状态名称：`已赢单`、`已输单`；在手时返回当前阶段的名称（如 `需求确认`） |
| `stageId` / `stageName` | string | 当前阶段；已结案的为结案时所在的阶段（赢单为最后一个阶段，输单为输单时的阶段） |
| `createdAt` | string | 商机创建时间（线索转为商机的时间） |
| `closedAt` | string | 结案（赢单 / 输单）时间；在手为 `null` |
| `expectAt` | string | 预计成交日期 |
| `isOldCustomer` | boolean | 是否老客户（来源线索创建时该客户已经成交过） |
| `industry` / `region` / `contact` | string | 行业、区域、联系人 |
| `track` | array | 阶段轨迹，见上 |
| `lostStageName` | string | 输单时所在阶段的名称；不是输单为 `null` |
| `lostReason` | string | 输单原因；不是输单为 `null`。演示数据的取值：`价格偏高`、`选择竞品`、`需求取消 / 延期`、`跟进不及时`、`决策人变更`、`账期 / 付款条件`、`产品不匹配` |
| `health` | object | 健康度，见上；已结案为 `null` |
| `advice` | string | 处理建议，后端按健康度给出的固定文字，见下；已结案时为空字符串 `""`（页面按空值处理，不显示，返回 `null` 效果相同） |
| `followupTotal` | number | 该商机的跟进记录总数 |
| `followups` | array | 最近 10 条跟进记录，见上 |
| `lead` | object | 来源线索，见下 |

`advice` 的取值：

| `health.level` | 文字 |
| --- | --- |
| `stall` | 建议：主管本周内与销售一对一过单，确认卡点（价格 / 决策人 / 竞品），约定 3 天内的下一步动作；两周仍无进展则降级或关闭，避免虚胖管道。 |
| `over` | 建议：要求销售补充下一步计划与预计成交日期，并在周会上跟踪。 |
| `ok` | 推进正常，按计划跟进。 |

`lead`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 线索编号 |
| `source` | string | 线索的一级来源编码 |
| `createdAt` | string | 线索创建时间 |
| `respHours` | number | 首次响应时长（小时，保留 2 位小数）：分配时间 → 销售首次联系时间。来源为 `SELF` 时为 `null`（页面显示「自开发」） |
| `referrerName` | string | 客服转介绍人姓名；来源不是 `CS` 时为 `null` |
| `convertDays` | number | 线索创建 → 转为商机的天数（保留 2 位小数） |

## GET `/leads/:id`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 线索编号 |
| `company` | string | 客户名称 |
| `ownerId` / `ownerName` | string | 负责销售；尚未分配为 `null` |
| `source` / `sourceName` | string | 一级来源 |
| `sub` | string | 二级来源 |
| `status` / `statusName` | string | 线索状态，见下 |
| `createdAt` | string | 线索创建时间（客服转介绍即客服提交的时间） |
| `assignedAt` | string | 分配到销售的时间；尚未分配为 `null`。销售自开发的线索等于创建时间 |
| `contactAt` | string | 销售首次联系客户的时间；尚未联系为 `null` |
| `respHours` | number | 首次响应时长（小时，保留 2 位小数）：`assignedAt` → `contactAt`；尚未联系为 `null`。销售自开发的线索创建即视为已联系，为 `0` |
| `industry` / `region` / `contact` | string | 行业、区域、联系人 |
| `closeReason` | string | 关闭原因；线索没有关闭（`NEW`、`FOLLOWING`、`CONVERTED`）时为 `null`，取值见下 |
| `estAmount` | number | 预估金额（万元） |
| `oppId` | string | 已转商机时的商机编号；否则为 `null` |
| `followupTotal` | number | 该线索的跟进记录总数 |
| `followups` | array | 最近 10 条跟进记录，见上 |

线索状态 `status`：

| 编码 | 名称 | 说明 |
| --- | --- | --- |
| `NEW` | 待联系 | 销售尚未首次联系，包括尚未分配的线索 |
| `FOLLOWING` | 跟进中 | 已首次联系，尚未转商机也未关闭 |
| `INVALID` | 无效 | 判定为无效线索后关闭 |
| `CLOSED` | 已关闭 | 有效但没有形成商机而关闭，或超过回收时限无人联系被系统回收 |
| `CONVERTED` | 已转商机 | 已转为商机，`oppId` 有值 |

关闭原因 `closeReason`（演示数据的取值；除「超期未跟进回收」由系统写入外，其余是关闭线索时的下拉选项）：

| 线索状态 | 取值 |
| --- | --- |
| `INVALID` | `无真实需求`、`联系不上 / 空号`、`非目标客户`、`预算不足`、`重复线索`、`同行 / 竞品打探` |
| `CLOSED` | `暂无采购计划`、`预算未批`、`已选其他供应商`、`长期培育中断`；`超期未跟进回收`（分配后超过 `rules.leadRecycleD` 天无人联系，系统自动回收） |

前端对返回结果的处理（`LeadDetail.vue`）：`source` 为 `CS` 的线索改为打开转介绍闭环明细（`GET /referrals/:id`）；`oppId` 有值的线索改为打开商机明细（`GET /opportunities/:id`）；其余才显示线索抽屉。抽屉里 `closeReason` 有值时显示关闭原因，否则显示预估金额。

## GET `/customers/:id`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 客户编号 |
| `company` | string | 客户名称 |
| `tier` | string | 客户等级：`A`、`B`、`C` |
| `ownerId` / `ownerName` | string | 客户负责人（销售） |
| `wonAmount` | number | 累计成交金额（万元），包含 CRM 启用之前的历史成交 |
| `wonCount` | number | 累计成交单数，包含 CRM 启用之前的历史成交，因此可能大于 `opps` 里已赢单的个数 |
| `firstDealAt` | string | 首次成交时间；还没有成交过为 `null` |
| `lastTouchAt` | string | 最近一次触达时间：该客户名下最新一条跟进记录的时间（含其线索、商机的跟进）；从未触达为 `null`，页面显示「从未」 |
| `touchLimitDays` | number | 回访要求（天）：该等级客户两次触达之间的最长间隔，即 `/meta` 的 `rules.custTouch[tier]` |
| `industry` / `region` | string | 行业、区域 |
| `oppTotal` | number | CRM 启用以来该客户的商机总数 |
| `opps` | array | 最近的商机，按创建时间倒序，最多 8 个，见下；没有时为空数组 |
| `followupTotal` | number | 该客户名下的跟进记录总数 |
| `followups` | array | 最近 10 条跟进记录，见上 |

`opps[]`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 商机编号 |
| `createdAt` | string | 商机创建时间 |
| `product` | string | 产品类型 |
| `source` / `sourceName` | string | 一级来源 |
| `amount` | number | 商机金额（万元） |
| `status` / `statusName` | string | 商机状态与名称，含义同 `/opportunities/:id`（在手时 `statusName` 为当前阶段名称） |
