# AI 经营 · 客户详情（uni-app / Vue 3）

[客户详情 App 版原型](../prototypes/customer-detail-app/README.md) 的 uni-app 实现。一套代码编译成 H5、微信小程序和 App（Android / iOS）。

页面按真实接口编写，开发时数据来自本地模拟后端（`src/mock`）。后端就绪后改环境变量即可切换，页面代码不用动。

## 运行

需要 Node 18 及以上。

```bash
npm install

npm run dev:h5            # 浏览器里看，http://localhost:5174 ，使用模拟数据
npm run dev:mp-weixin     # 产物在 dist/dev/mp-weixin，用微信开发者工具导入这个目录
npm run dev:app           # 产物在 dist/dev/app，用 HBuilderX 导入后运行到手机或模拟器

npm run build:h5          # 生产构建，请求真实后端，模拟数据不会进包
npm run build:mp-weixin
npm run build:app
npm run build:h5:mock     # 带模拟数据的演示构建（同样有 build:mp-weixin:mock）

npm run lint
npm run format
```

H5 在电脑浏览器里打开时页面最宽 480px 并居中（`pages.json` 里的 `h5.maxWidth`），手机上占满屏幕。

## 页面

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `pages/customer/detail` | 客户详情 | 头部（名称、标签、经营状态、下一步、主联系人）+ 三个页签 + 底部操作栏 |
| `pages/customer/orders` | 销售订单 | 时间范围、筛选（字段与 PC 一致）、按月分组 |
| `pages/customer/ledger` | 客户往来账 | 期初 + 本期应收 − 本期收款 = 期末，按月分组 |
| `pages/customer/receivable` | 应收款余额表 | 余额、账龄、未结清单据、预收、信用 |
| `pages/customer/quotes` | 询报价记录 | 按状态筛选，列表上直接带价差 |
| `pages/customer/license` | 关联与营业执照 | 执照信息、开票信息、关联企业 |
| `pages/customer/follow` | 添加跟进 / 拜访记录 | 可带 `task` `plan` `order` `cat` `way` `who` 预填 |

所有页面都用 `?id=客户编号` 指定客户。没带 `id` 时用 `.env` 里的 `VITE_DEMO_CUSTOMER_ID`（模拟数据只有这一个客户）。从宿主应用的客户列表跳进来：

```js
uni.navigateTo({ url: '/pages/customer/detail?id=' + customerId })
```

客户详情的三个页签：

- **基本信息**：四个关键数、资金与信用、六个入口、近期交易、客户待办 / 跟进复核 / 最近互动。
- **企业价值**：时间范围、经营表现、AI 评分、采购趋势图、规格洞察、最近采购、常买货品（品类 / 规格 / 材质 / 产地，可下钻）、跟进任务、跟进历史、AI 经营诊断。分区导航滚过去以后吸在页签下面。
- **跟进时间轴**：概览、待执行的下一步、按类型筛选、按月分组的时间轴。

订单详情、规格成交单据、货品下钻、询报价详情、联系人、标签复核、自定义时间范围、订单筛选是底部弹层，可以层层打开。

## 模拟数据与真实接口

```
页面 / 组件  →  src/api/customer.js  →  src/api/request.js  ─┬─ VITE_USE_MOCK=true   →  src/mock（本地模拟后端）
                                                            └─ VITE_USE_MOCK=false  →  uni.request → 真实后端
```

- 页面只渲染接口返回的数据。统计口径、排序、判断结论（例如「量利齐降」「已超期 45 天」这类文字和颜色）都由接口给，页面里只做千分位、单位这类格式化（`src/utils/format.js`）。
- 接口统一返回 `{ code, message, data }`，`code` 为 0 表示成功。其他情况 `request.js` 抛出 `ApiError`，页面显示 `message` 和「重试」。
- 日期都是 `YYYY-MM-DD` 字符串，金额单位元，重量单位吨。
- 接口文字里用 `**文字**` 表示强调，页面用 `MarkText` 组件渲染成加粗（不用 `v-html`，小程序不支持）。
- 登录态：请求头带 `Authorization: Bearer <token>`，`token` 从 `uni.getStorageSync('token')` 取，由宿主应用登录后写入。

### 切换到真实后端

| 文件 | 何时生效 | 内容 |
| --- | --- | --- |
| `.env` | 总是 | `VITE_API_BASE` 接口前缀、`VITE_DEMO_CUSTOMER_ID` |
| `.env.development` | `npm run dev:*` | `VITE_USE_MOCK=true` |
| `.env.api` | `npm run dev:h5:api` | `VITE_USE_MOCK=false`，并把 `/api` 代理到 `VITE_API_PROXY` |
| `.env.production` | `npm run build:*` | `VITE_USE_MOCK=false` |
| `.env.mock` | `npm run build:*:mock` | `VITE_USE_MOCK=true` |

App 和小程序没有同域的概念，`VITE_API_BASE` 必须写完整地址（如 `https://api.example.com/api`）。小程序还要在公众平台把这个域名加进 request 和 uploadFile 的合法域名。

`VITE_USE_MOCK=false` 时，`vite.config.js` 把 `#mock` 指向一个空实现，模拟数据和模拟接口不会被打进包里。

### 接口清单

路径都在 `VITE_API_BASE` 之下。每个接口的入参和返回结构以 `src/mock/handlers.js` 里的实现为准，它就是后端要照着做的参考实现。

| 方法与路径 | 用在哪 | 主要参数 |
| --- | --- | --- |
| `GET /customers/:id/header` | 详情头部 | |
| `GET /customers/:id/basic` | 基本信息页签 | |
| `GET /customers/:id/value` | 企业价值页签 | `range`：`w` 本周 / `m` 本月 / `m3` / `m6` / `y` / `c` 自定义（带 `from` `to`） |
| `GET /customers/:id/value/goods` | 常买货品 | 同上，加 `dim`：`cat` 品类 / `spec` 规格 / `mat` 材质 / `origin` 产地 |
| `GET /customers/:id/value/drill` | 货品下钻 | 同上，加 `key`、`by`：`spec` 看规格 / `deal` 看成交明细 |
| `GET /customers/:id/specs/detail` | 规格的成交单据 | `key` |
| `POST /customers/:id/ai-diagnosis` | 生成 AI 经营诊断 | |
| `GET /customers/:id/timeline` | 跟进时间轴 | `type`：`all` / `follow` / `task` / `trade` / `quote` / `pay` / `touch` / `change`；`months` 显示几个月 |
| `GET /customers/:id/orders` | 销售订单 | `range`：`w` / `d7` / `d30` / `d180` / `c`；`rep` `type` `status` `plate` `no` `exec` `late` `part`；`limit` |
| `GET /orders/:id` | 订单详情 | |
| `GET /customers/:id/ledger` | 客户往来账 | `range`：`d30` / `d90` / `d180` / `d365`；`limit` |
| `GET /customers/:id/receivable` | 应收款余额表 | |
| `GET /customers/:id/inquiries` | 询报价记录 | `status`：`all` / `待报价` / `已成交` / `未成交` |
| `GET /inquiries/:id` | 询报价详情 | |
| `GET /customers/:id/license` | 关联与营业执照 | |
| `GET /customers/:id/contacts` | 联系人 | |
| `GET /customers/:id/follow-form` | 跟进表单的选项和预填 | `task` `plan` `order` `cat` `way` `who` |
| `POST /customers/:id/checkin` | 上门拜访签到 | `latitude` `longitude` |
| `POST /customers/:id/follows` | 保存跟进 / 拜访 | `kind` `way` `who[]` `text` `tags[]` `result` `cats[]` `tasks[]` `nextDay` `nextText` `photos[]` |
| `GET /customers/:id/tag-reviews` | 标签复核 | |
| `POST /customers/:id/tag-reviews` | 申请标签复核 | `dim` `to` `text` |
| `DELETE /customers/:id/tag-reviews/:rid` | 撤回复核申请 | |
| `POST /files` | 上传照片（`uni.uploadFile`，字段名 `file`） | 返回 `{ url }` |

模拟后端的数据存在内存里：保存跟进、申请复核会改它，刷新页面（或重启小程序）后恢复原样。

## 目录

```
src/
├─ pages.json              路由和导航栏
├─ manifest.json           各端的应用配置（小程序 appid、定位权限说明等）
├─ App.vue                 引入全局样式
├─ styles/base.css         颜色变量和公共样式类
├─ api/                    接口函数（customer.js）和请求封装（request.js）
├─ mock/                   模拟后端：db.js 数据，handlers.js 接口实现
├─ store/detail.js         客户详情的页面状态（页签、时间范围、各页签的数据）
├─ composables/            useSheets 弹层栈、useLoad 拉数据、usePageScroll 滚动定位
├─ utils/                  format 格式化、icons 图标、chart 图表、nav 跳转和提示
├─ components/             公共组件；sheets/ 下是各种底部弹层
└─ pages/customer/
   ├─ detail.vue           客户详情
   ├─ parts/               头部卡片、AI 诊断卡片
   ├─ tabs/                三个页签
   └─ orders / ledger / receivable / quotes / license / follow .vue
```

### 打开弹层

页面里调一次 `useSheetHost()` 并放一个 `<SheetHost />`，页面和它下面的任何组件就可以：

```js
const sheets = useSheets()
sheets.open('order', { id: 'XS2612150001' })
```

弹层类型和参数见 `components/SheetHost.vue`。加一种弹层：在 `components/sheets/` 写组件，再在 `SheetHost.vue` 里登记。

## 写法约定（为了三端一致）

改代码时请保持这些约定，它们是三端都能编译和显示一致的前提：

- 模板里只用 `view` `text` `image` `scroll-view` `input` `textarea` `picker`；按钮是带 `hover-class` 的 `view`。不用 `div` `span` `button`，不碰 DOM。
- 尺寸单位用 `px`（`manifest.json` 里关了 `transformPx`）。
- 样式只用类选择器，不用标签选择器和跨组件的兄弟选择器。一个类被两个以上组件用到，就放进 `styles/base.css`：小程序里组件自己的样式只在组件内生效。
- 每个组件都声明 `defineOptions({ options: { virtualHost: true } })`。不要在组件标签上写 `class` `style` `v-show` 或 `@tap`，需要时外面包一层 `view`。
- 列表里「第一行 / 最后一行」的差别用 `first` `last` 属性传给行组件，不靠 `:first-child`。
- 图标是 SVG 拼成的 `image`（`AppIcon`），颜色从固定的几种里选，不能用 `currentColor`。
- 图表是 SVG 图片 + 上面叠的文字（`ComboChart`），没有用 canvas，三端表现一致。
- 不用 `toLocaleString`、`localeCompare`（部分小程序基础库和旧安卓内核的结果不一致）。
- 平台差异用条件编译（`#ifdef H5` / `#ifdef MP`），现在只有三处：自定义导航栏给小程序胶囊让位、弹层内容区的触摸滚动、H5 上拦鼠标滚轮。

## 还没有接入的能力

点这些地方现在只给一句提示，需要接宿主应用或后端：

| 位置 | 需要什么 |
| --- | --- |
| 联系人里的「企微」、更多操作里的「打开企微」 | 跳转企业微信会话（企业微信 JS-SDK 或 App 的 scheme） |
| 跟进表单的「语音转文字」 | 录音 + 语音识别服务 |
| 询报价详情的「去报价」 | 报价工作台页面 |
| 往来账的「生成对账单」 | 后端生成文件的接口 + 发送方式 |
| 关联企业的「查看 / 去建档」 | 宿主应用的客户详情跳转和新建客户页面 |
| 执照「查看执照原图」 | 接口在 `license.image` 返回图片地址后就能预览 |
| 详情页左上角返回 | 前面有页面时正常返回；作为第一页打开时没有地方可回 |

另外两点要后端配合：

- 上门拜访签到：模拟数据下不弹定位授权，直接返回「距客户地址 120 米」。真实后端下会调 `uni.getLocation` 拿经纬度传给 `POST /checkin`；保存拜访时后端取这次签到作为到店时间和地点。
- 照片：真实后端下用 `uni.uploadFile` 传到 `POST /files`，再把返回的地址随跟进一起保存。

## 验证情况

- **H5**：用 Chrome（390、360 宽的手机视口和 1200 宽的桌面视口）逐页对照原型看过，并走通了这些流程：三个页签切换和分区导航、各类弹层层层打开、订单筛选和自定义日期、从任务 / 询价 / 订单带预填进跟进表单、保存跟进后回到时间轴并关闭任务、申请标签复核、生成 AI 诊断。
- **微信小程序、App**：`build:mp-weixin` 和 `build:app` 编译通过，产物里组件、页面、权限配置齐全。**没有在微信开发者工具和真机上运行过**，首次运行时请重点看：自定义导航栏和胶囊的对齐、吸顶的页签和分区导航、底部弹层里的滚动、SVG 图标和图表的显示。
- 生产构建的产物里确认不含模拟数据。
- `npm run lint`、`prettier --check` 通过。
