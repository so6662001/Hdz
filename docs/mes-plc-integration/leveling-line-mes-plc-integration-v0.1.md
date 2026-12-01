# 开平车间数字化生产系统 · MES 与西门子 PLC（S7-200 / 1200 / 1500）对接方案（v0.1 待确认稿）

| 项目 | 说明 |
| --- | --- |
| 文档状态 | v0.1 · 待业务方与设备厂家确认 |
| 适用对象 | 开平（开卷 → 校平 → 定尺剪切 → 堆垛）生产线；控制系统为西门子 S7-200（经典 / SMART）、S7-1200、S7-1500 |
| 目标 | ① MES 生成生产订单后，自动把工艺参数（配方）写入开平机；② 开平机生产过程与完工结果自动回传 MES；③ 数据可靠落库并支撑报工、追溯、OEE |
| 本稿不含 | 具体 PLC 程序代码、具体 MES 代码；接口 DB 的最终字节布局需与设备厂家电气工程师联合确定 |

---

## 0. 一页纸摘要

- **对接不是"MES 直接去读写 PLC 里的任意变量"，而是双方约定一块"接口数据块（DB）"作为信箱，用握手信号可靠地交换数据。** 这是整个方案的核心：PLC 侧开辟 `DB_MES`（下发区 + 回传区 + 握手区 + 心跳），MES 通过**边缘网关**读写这块 DB。
- **通信协议选型**：S7-1500 / S7-1200（固件较新）优先用 **OPC UA**（PLC 自带 OPC UA Server，支持订阅，安全性好）；S7-1200 老固件、S7-200 SMART 用 **S7 协议（ISO-on-TCP，TCP 102 端口，开源库 Snap7）**；经典 S7-200（串口 PPI 或 CP243-1 网卡）建议**加装协议网关或升级 CPU**。
- **架构**：`MES ⇄ (MQTT / REST) ⇄ 边缘网关（工控机，跑采集服务）⇄ (OPC UA / S7 / Modbus TCP) ⇄ PLC`。网关负责点表、轮询/订阅、握手状态机、断线缓存、协议转换；MES 不直接碰 PLC。
- **数据流**：下发走"MES 写订单到待执行槽 → PLC 置收到位 → 操作工在 HMI 确认/或自动启动 → PLC 执行"；回传走"PLC 每剪一张更新计数 → 完工置完工位 → 网关读结果区并写入 MES → MES 回确认位 → PLC 清区"。
- **存储**：关系库（工单下发记录、完工报工、报警、停机、卷料追溯）+ 时序库（速度、长度、计数、状态等秒级点位）+ MQTT 总线解耦。
- **实施路径**：现场调研（PLC 型号固件、有无源程序、厂家是否配合）→ 与厂家确定接口 DB → 网络改造 → PLC 侧配置 → 网关开发 → 仿真联调（PLCSIM / Snap7 Server）→ 单机上线 → 多机复制。
- **最大的风险不是技术，而是"设备厂家不配合 / PLC 程序被加密 / 没有源程序"**，这决定了能用 A 方案（修改 PLC 程序开接口 DB）还是只能用 B 方案（只读现有变量 + HMI 侧改造 + 人工确认）。请优先核实（见第 12 章）。

---

## 1. 先弄清开平线上有哪些数据

### 1.1 开平线工艺与设备组成

```mermaid
flowchart LR
  A[上料小车 / 开卷机] --> B[引料 / 夹送]
  B --> C[校平机 多辊矫平]
  C --> D[测长 编码器 / 活套]
  D --> E[定尺剪 液压剪 / 飞剪]
  E --> F[输送 / 堆垛 / 码垛]
  G[PLC + HMI 触摸屏] -. 控制 .-> A & B & C & D & E & F
```

一条开平线的 PLC 里通常已经有这些变量（名字由厂家定，但含义通用）：

| 类别 | 典型变量 | 说明 |
| --- | --- | --- |
| 配方 / 设定（可写） | 定尺长度 (mm)、目标张数、板厚 (mm)、板宽 (mm)、材质代码、运行速度 (m/min)、校平辊压下量 / 矫平曲线号、堆垛高度 / 张数、长度公差 | 这就是 MES 要"写进去"的内容 |
| 运行状态（只读） | 运行 / 停止 / 暂停 / 故障、自动 / 手动模式、急停、当前速度、当前板长、已剪张数、本卷累计长度、剩余卷重估算、换卷中 | MES 实时监控与 OEE 用 |
| 完工 / 统计（只读） | 实际完成张数、实际定尺长度、尾料长度、本订单开始 / 结束时间、运行时长、停机时长、剪切总次数 | MES 自动报工用 |
| 报警（只读） | 报警字 / 报警码（液压压力低、伺服故障、料头检测、堆垛满、安全门开等） | 停机原因与维护 |
| 能耗（可选） | 电表 / 液压站电流 | 成本核算 |

**要点**：开平的"产出"= 张数 × 定尺长度 × 宽 × 厚 × 密度（7.85）得到理论重量，再与地磅或钢卷标牌重量对账。卷料的"卷号"PLC 一般不知道，需要 MES 在上料时通过扫码绑定到当前订单。

### 1.2 MES 侧需要什么

| MES 对象 | 内容 |
| --- | --- |
| 生产订单 → 工单 | 客户、材质、规格（厚 × 宽）、定尺长度、张数或吨位、交期、分配到哪台开平机、排产顺序 |
| 下发任务 | 一条工单对应一次或多次下发（换卷、分批）；状态机：待下发 → 已下发 → PLC 已接收 → 生产中 → 已完工 → 已确认 / 异常 |
| 卷料绑定 | 上料扫码：卷号、炉批号、原始重量、供应商 → 绑定到当前任务 |
| 报工 | 实际张数、尾料、开始 / 结束时间、操作工、班次、理论重量、不良张数（HMI 录入） |
| 状态与 OEE | 运行 / 停机 / 故障时间、停机原因（PLC 报警 + HMI 人工选择）、速度、节拍 |

---

## 2. 三种 PLC 的通信能力对比（决定了用什么协议）

| 项目 | S7-200（经典） | S7-200 SMART | S7-1200 | S7-1500 |
| --- | --- | --- | --- | --- |
| 年代 / 现状 | 2000 年代，已停产 | 2012 至今，国内小型设备主流 | 2009 至今，中小设备主流 | 2013 至今，中大型主流 |
| 物理接口 | RS-485（PPI）；以太网需加 CP243-1 模块 | 自带以太网 | 自带 PROFINET 以太网 | 自带 PROFINET 以太网（多口） |
| S7 协议（ISO-on-TCP, 102 端口） | 需 CP243-1；Snap7 可访问 V 区 | **支持**（Snap7：rack 0 slot 1，访问 V 区映射为 DB1） | 支持（需在 CPU 属性中开启 PUT/GET，接口 DB 关闭"优化块访问"） | 支持（同左） |
| OPC UA Server | 不支持 | 不支持 | **固件 V4.4 起支持**（TIA V16+），需运行许可 | **固件 V2.0 起支持**，需运行许可（按 CPU 规格分 small / medium / large） |
| Modbus TCP | 需编程 + CP243-1 | 支持（库指令 MBUS_SERVER） | 支持（MB_SERVER 指令） | 支持（MB_SERVER 指令） |
| PROFINET / 其他 | 无 | 无 | 支持 | 支持 |
| 编程软件 | STEP 7-Micro/WIN | STEP 7-Micro/WIN SMART | TIA Portal | TIA Portal |
| 数据区 | V 区、M 区、I/Q | V 区、M 区、I/Q | DB、M、I/Q | DB、M、I/Q |
| 对接建议 | 优先建议升级为 200 SMART 或加协议网关（如支持 PPI 转以太网 / OPC UA 的网关） | S7 协议（Snap7）为主；Modbus TCP 备选 | 固件 ≥ 4.4 且有许可：OPC UA；否则 S7 协议 | **OPC UA 首选**；S7 协议备选 |

**先核实的三件事**：① CPU 具体订货号与固件版本（铭牌 + TIA 在线诊断 / Micro/WIN 读取）；② 有无源程序，程序是否加了专有技术保护 / 访问保护；③ 设备厂家是否愿意在 PLC 程序中增加接口 DB（通常需付费或在合同内约定）。

---

## 3. 总体架构

### 3.1 推荐架构：边缘网关 + 消息总线

```mermaid
flowchart TB
  subgraph 车间层
    PLC1[开平机 1 · S7-1500<br/>OPC UA Server]
    PLC2[开平机 2 · S7-1200<br/>S7 协议]
    PLC3[开平机 3 · S7-200 SMART<br/>S7 协议]
    HMI[HMI 触摸屏<br/>操作工确认 / 停机原因 / 不良录入]
    SCAN[上料扫码枪 / PDA]
  end
  subgraph 边缘层
    GW[边缘网关 · 工控机<br/>采集服务：点表 · 轮询/订阅 · 握手状态机 · 断线缓存 · 协议转换]
  end
  subgraph 平台层
    MQ[(MQTT Broker · EMQX)]
    MES[MES 应用服务<br/>工单 · 下发 · 报工 · 追溯 · OEE]
    RDB[(关系库 · PostgreSQL / MySQL)]
    TSDB[(时序库 · TimescaleDB / InfluxDB)]
  end
  PLC1 <-->|OPC UA 4840| GW
  PLC2 <-->|S7 / 102| GW
  PLC3 <-->|S7 / 102| GW
  HMI <-.-> PLC1
  SCAN --> MES
  GW <-->|MQTT 发布/订阅| MQ
  MES <--> MQ
  MES --> RDB
  GW --> TSDB
  MES --> TSDB
```

| 组件 | 职责 | 选型建议 |
| --- | --- | --- |
| 边缘网关 | 与 PLC 通信；点表配置；周期轮询 / OPC UA 订阅；执行握手状态机；断网缓存与补传；把 PLC 数据转为统一 JSON 发到 MQTT；接收 MES 下发指令并写 PLC | 工控机（无风扇，双网口：一口车间 PLC 网，一口办公 / 服务器网）+ Linux；软件可选 **自研服务**（.NET：S7netplus / Sharp7 + OPCFoundation.NetStandard；Python：python-snap7 + asyncua；Java：Moka7 + Eclipse Milo；Go：gos7 + gopcua）、**Node-RED**（node-red-contrib-s7、node-red-contrib-opcua，快速验证最合适）、**商业软件**（KEPServerEX、西门子 Industrial Edge / IOT2050、各类国产网关） |
| MQTT Broker | 解耦网关与 MES；多订阅者（MES、看板、数据分析） | EMQX / Mosquitto |
| MES 应用 | 工单与下发任务管理、报工、追溯、OEE、看板 | 现有 MES 技术栈 |
| 关系库 | 工单、下发记录、报工、报警、停机、卷料 | PostgreSQL / MySQL |
| 时序库 | 秒级状态点位（速度、长度、计数、状态字） | TimescaleDB（与 PostgreSQL 同栈）或 InfluxDB |

### 3.2 三种可选架构对比

| 方案 | 说明 | 优点 | 缺点 | 适用 |
| --- | --- | --- | --- | --- |
| A. MES 直连 PLC | MES 服务内嵌 Snap7 / OPC UA 客户端直接读写 | 最简单，无额外硬件 | MES 与现场强耦合；MES 重启即断采；多机台扩展差；安全边界模糊 | 1～2 台机、快速验证 |
| **B. 边缘网关 + MQTT（推荐）** | 见 3.1 | 解耦、可扩展、断网缓存、现场与服务器网络隔离、协议差异在网关收敛 | 多一台工控机与一层开发 | 多机台、长期运行 |
| C. 商业 OPC 服务器 + MES OPC 客户端 | KEPServerEX 等做协议转换，MES 作为 OPC UA 客户端 | 成熟稳定，驱动齐全（含 S7-200） | 许可费用；握手逻辑仍要自己写；多了一层 | 预算充足、PLC 品牌杂 |

---

## 4. 接口数据块（DB_MES）设计——对接的核心

### 4.1 设计原则

1. **PLC 程序只认 DB_MES，不改原有控制逻辑**：PLC 侧增加一段"接口程序"，负责把 DB_MES 下发区的参数在合适时机拷贝到真正的配方变量，把生产数据拷贝到回传区。原控制逻辑零改动，风险最小。
2. **信箱 + 握手**：所有跨系统的数据交换都用"写数据 → 置标志 → 对方确认 → 清标志"的四步握手，避免读到半截数据或重复执行。
3. **PLC 是执行侧的最终裁判**：MES 下发的参数 PLC 要做范围校验（厚度、宽度、长度、张数在设备能力内），不合格则拒绝并回传错误码；MES 永远不直接启动设备，启动权在操作工 / PLC。
4. **非优化访问**：S7-1200 / 1500 上 DB_MES 必须取消"优化的块访问"，才能用绝对地址（DB 号 + 偏移）被 S7 协议读写；若用 OPC UA 则可保持优化块并按符号名访问。
5. **固定长度、对齐、字节序**：西门子是大端（Big-Endian）；`Bool` 按位、`Int` 2 字节、`DInt` / `Real` 4 字节、`String[n]` 为 2 字节头（最大长度、实际长度）+ n 字节内容；结构体成员按 2 字节对齐。
6. **心跳与序号**：双向心跳判断在线；每次下发带唯一递增的 `TaskSeq`，PLC 回传时原样带回，MES 用它做幂等和对账。

### 4.2 DB_MES 结构（示例，字节偏移以 S7-1200/1500 非优化 DB 为例）

**区 1：握手与心跳（DB 偏移 0～9）**

| 偏移 | 名称 | 类型 | 方向 | 说明 |
| --- | --- | --- | --- | --- |
| 0.0 | MES_Heartbeat | Bool | MES → PLC | 网关每 2 s 翻转一次 |
| 0.1 | PLC_Heartbeat | Bool | PLC → MES | PLC 每 2 s 翻转一次 |
| 0.2 | MES_OrderReady | Bool | MES → PLC | 下发区数据已写好，请接收 |
| 0.3 | PLC_OrderAck | Bool | PLC → MES | PLC 已接收并校验通过 |
| 0.4 | PLC_OrderReject | Bool | PLC → MES | PLC 拒绝（见 RejectCode） |
| 0.5 | PLC_Running | Bool | PLC → MES | 当前任务生产中 |
| 0.6 | PLC_OrderDone | Bool | PLC → MES | 当前任务完工，回传区已填好 |
| 0.7 | MES_DoneAck | Bool | MES → PLC | MES 已读取完工数据 |
| 1.0 | MES_Cancel | Bool | MES → PLC | 请求取消待执行任务（仅未开始时有效） |
| 1.1 | PLC_CancelAck | Bool | PLC → MES | 取消已执行 |
| 2 | RejectCode | Int | PLC → MES | 0 无；1 厚度超范围；2 宽度超范围；3 长度超范围；4 张数非法；5 设备忙；6 未在自动模式 |
| 4 | PLC_State | Int | PLC → MES | 0 停止；1 运行；2 暂停；3 故障；4 换卷；5 手动 |
| 6 | PLC_AlarmWord1 | Word | PLC → MES | 报警位图 1（每位一个报警） |
| 8 | PLC_AlarmWord2 | Word | PLC → MES | 报警位图 2 |

**区 2：下发区（MES → PLC，偏移 10～79）**

| 偏移 | 名称 | 类型 | 说明 |
| --- | --- | --- | --- |
| 10 | TaskSeq | DInt | 下发序号，全局递增 |
| 14 | OrderNo | String[20] | 工单号（22 字节） |
| 36 | MaterialCode | String[10] | 材质代码（12 字节） |
| 48 | Thickness | Real | 板厚 mm |
| 52 | Width | Real | 板宽 mm |
| 56 | CutLength | Real | 定尺长度 mm |
| 60 | TargetPieces | DInt | 目标张数 |
| 64 | TargetSpeed | Real | 建议运行速度 m/min（可选，0 表示沿用设备默认） |
| 68 | StackPieces | Int | 每垛张数 |
| 70 | LengthTolPlus | Real | 长度正公差 mm |
| 74 | LengthTolMinus | Real | 长度负公差 mm |
| 78 | Reserve | Int | 预留 |

**区 3：实时区（PLC → MES，偏移 80～119，网关周期读取）**

| 偏移 | 名称 | 类型 | 说明 |
| --- | --- | --- | --- |
| 80 | CurTaskSeq | DInt | 当前执行任务序号 |
| 84 | CurPieces | DInt | 当前已剪张数 |
| 88 | CurSpeed | Real | 当前速度 m/min |
| 92 | CurLength | Real | 当前板长测量值 mm |
| 96 | CoilRunLength | Real | 本卷累计走料长度 m |
| 100 | TotalCutCount | DInt | 设备累计剪切次数（寿命计数） |
| 104 | RunSeconds | DInt | 本任务累计运行秒 |
| 108 | StopSeconds | DInt | 本任务累计停机秒 |
| 112 | StopReasonCode | Int | HMI 选择的停机原因码（0 无） |
| 114 | Reserve | — | 预留至 119 |

**区 4：完工区（PLC → MES，偏移 120～159，OrderDone 置位时读取）**

| 偏移 | 名称 | 类型 | 说明 |
| --- | --- | --- | --- |
| 120 | DoneTaskSeq | DInt | 完工任务序号 |
| 124 | DonePieces | DInt | 实际张数 |
| 128 | DoneLengthAvg | Real | 实际平均定尺 mm |
| 132 | TailLength | Real | 尾料长度 mm |
| 136 | NgPieces | DInt | 不良张数（HMI 录入） |
| 140 | StartTime | DTL / 时间戳 | 开始时间（S7-1200/1500 用 DTL 12 字节；S7-200 SMART 无 DTL，可用 DInt 秒或由网关打时间戳） |
| 152 | EndTime | DTL / 时间戳 | 结束时间 |

> S7-200 SMART 没有 DB，只有 V 区：以上布局整体映射到 V 区（如 VB1000 起），Snap7 访问时作为 DB1 读写。

### 4.3 下发握手时序

```mermaid
sequenceDiagram
  participant MES
  participant GW as 边缘网关
  participant PLC
  participant OP as 操作工(HMI)
  MES->>GW: 下发任务(TaskSeq=1001, 参数)
  GW->>PLC: 检查 OrderReady=0 且 OrderAck=0（信箱空）
  GW->>PLC: 写下发区数据
  GW->>PLC: 置 MES_OrderReady=1
  PLC->>PLC: 校验范围；拷贝到待执行配方
  alt 校验通过
    PLC->>GW: PLC_OrderAck=1
    GW->>MES: 状态=PLC已接收
    OP->>PLC: HMI 显示新任务，操作工确认并启动
    PLC->>GW: PLC_Running=1, CurTaskSeq=1001
    GW->>MES: 状态=生产中
  else 校验失败
    PLC->>GW: PLC_OrderReject=1, RejectCode=n
    GW->>MES: 状态=异常(拒绝原因)
  end
  GW->>PLC: 清 MES_OrderReady=0
  PLC->>PLC: 清 OrderAck / OrderReject
```

### 4.4 完工握手时序

```mermaid
sequenceDiagram
  participant PLC
  participant GW as 边缘网关
  participant MES
  loop 生产中 每 1 s
    GW->>PLC: 读实时区
    GW->>MES: MQTT 发布实时数据(张数/速度/状态)
  end
  PLC->>PLC: 张数到达目标 或 操作工按"任务结束"
  PLC->>PLC: 填完工区
  PLC->>GW: PLC_OrderDone=1
  GW->>PLC: 读完工区
  GW->>MES: 完工报工(DoneTaskSeq, 张数, 尾料, 时间)
  MES->>MES: 幂等校验(TaskSeq 未处理过) → 写入报工表
  MES->>GW: 确认
  GW->>PLC: 置 MES_DoneAck=1
  PLC->>PLC: 清完工区与 OrderDone，清 DoneAck 后等待下一任务
```

### 4.5 任务队列（可选增强）

一次只放一个任务，操作工做完才能下一个，会出现"等 MES 下发"的空档。可在 DB 中开 **2～3 个下发槽**（当前 / 下一个 / 再下一个），PLC 执行完自动切到下一个槽，MES 补充空槽。开平线换卷频繁，建议至少"当前 + 下一个"两个槽。

---

## 5. 数据采集与自动读取策略

| 数据 | 方式 | 频率 | 说明 |
| --- | --- | --- | --- |
| 握手位 | 轮询（S7）或订阅（OPC UA） | 200～500 ms | 响应要快 |
| 实时区 | 轮询 / 订阅 | 1 s（速度、张数）；状态变化即上报 | 网关做变化检测，只有变化才发 MQTT，减少落库量；原始秒级数据可按需写时序库 |
| 完工区 | 事件触发（OrderDone 上升沿） | 事件 | 读到后必须经 MES 确认再清 |
| 报警字 | 轮询 / 订阅 | 500 ms | 上升沿记报警开始，下降沿记结束 |
| 累计计数 | 轮询 | 10 s | 寿命、保养 |

**可靠性设计**

- **断线重连**：网关自动重连 PLC；重连后先读握手位恢复状态机，不盲目重发。
- **存储转发（Store-and-Forward）**：网关与 MES / MQTT 断开时本地缓存（SQLite / 文件队列），恢复后按序补传；完工数据绝不能丢。
- **幂等**：MES 以 `(设备号, TaskSeq)` 为唯一键处理完工与状态，重复消息直接忽略。
- **时间**：网关 NTP 对时；PLC 时钟定期由网关同步（S7-1200/1500 可通过 OPC UA / 系统指令），或完工时间以网关收到 OrderDone 的时间为准，避免 PLC 时钟漂移。
- **写入安全**：网关只允许写"下发区 + MES 侧握手位"，不得写任何控制位；PLC 侧只在 `State=停止 / 换卷` 且信箱空时接受新任务。
- **读写合并**：S7 协议一次读整段连续字节（如 DB_MES 0～159 共 160 字节一次读完），比逐个变量读快数十倍；OPC UA 用订阅 + 批量读。
- **负载**：单台 PLC 的 S7 连接数有限（S7-1200 约 8 个 PUT/GET 连接），网关到每台 PLC 保持 1 条长连接即可。

---

## 6. 数据存储设计

### 6.1 关系库（PostgreSQL / MySQL）核心表

| 表 | 关键字段 | 说明 |
| --- | --- | --- |
| `equipment` 设备 | id、名称、车间、PLC 型号、IP、协议（OPCUA/S7/Modbus）、rack/slot、DB 号、启用 | 多机台配置化 |
| `tag_config` 点表 | equipment_id、tag 名、区（握手/下发/实时/完工）、地址（DB.偏移 或 OPC NodeId）、类型、方向、采集周期、是否变化上报、缩放系数 | 网关启动时加载 |
| `work_order` 工单 | 工单号、生产订单号、客户、材质、厚、宽、定尺、目标张数/吨位、设备、排序、状态 | 来自 MES 排产 |
| `dispatch_task` 下发任务 | task_seq（唯一）、work_order_id、equipment_id、下发参数快照（JSON）、状态（待下发/已下发/PLC 已接收/生产中/已完工/已确认/已拒绝/已取消）、拒绝码、各状态时间戳 | 一个工单可多次下发 |
| `dispatch_log` 下发日志 | task_seq、动作、请求内容、PLC 响应、时间 | 排障用 |
| `coil_binding` 卷料绑定 | task_seq、卷号、炉批号、标牌重量、供应商、上料时间、操作工 | 上料扫码 |
| `production_report` 报工 | task_seq、实际张数、平均定尺、尾料长度、不良张数、理论重量、开始/结束时间、运行秒、停机秒、操作工、班次、数据来源（PLC 自动 / 人工补录）、PLC 原始数据（JSON） | 完工自动生成，可人工修正并留痕 |
| `alarm_log` 报警 | equipment_id、报警码、报警名、开始、结束、持续秒、关联 task_seq | 报警位图上升/下降沿 |
| `downtime_log` 停机 | equipment_id、开始、结束、原因码（PLC 报警映射 / HMI 选择 / MES 补录）、关联 task_seq | OEE 用 |
| `equipment_status_log` 状态变更 | equipment_id、旧状态、新状态、时间 | 状态时间轴 |

### 6.2 时序库（TimescaleDB / InfluxDB）

- 测点：`cur_speed`、`cur_pieces`、`cur_length`、`coil_run_length`、`plc_state`、`alarm_word`，标签：设备号、task_seq。
- 写入策略：变化上报 + 最长 10 s 强制上报一次（保证曲线连续）。
- 保留：原始 90 天；按分钟 / 小时聚合后长期保留。
- 用途：速度曲线、节拍分析、异常回放、OEE 计算。

### 6.3 MQTT 主题规范（示例）

| 主题 | 方向 | 内容 |
| --- | --- | --- |
| `mes/{plant}/{equipment}/cmd/dispatch` | MES → 网关 | 下发任务 JSON |
| `mes/{plant}/{equipment}/cmd/cancel` | MES → 网关 | 取消任务 |
| `mes/{plant}/{equipment}/evt/dispatch_result` | 网关 → MES | 已接收 / 拒绝 |
| `mes/{plant}/{equipment}/evt/status` | 网关 → MES | 状态变化 |
| `mes/{plant}/{equipment}/evt/done` | 网关 → MES | 完工数据 |
| `mes/{plant}/{equipment}/evt/alarm` | 网关 → MES | 报警开始 / 结束 |
| `mes/{plant}/{equipment}/data/realtime` | 网关 → 所有订阅者 | 秒级实时数据 |
| `mes/{plant}/{equipment}/sys/heartbeat` | 网关 → MES | 网关与 PLC 在线状态 |

QoS：命令与完工用 QoS 1 + 持久会话；实时数据用 QoS 0。

---

## 7. PLC 侧需要做的配置与改动

### 7.1 S7-1200 / 1500

| 事项 | 操作 | 备注 |
| --- | --- | --- |
| 允许外部访问 | CPU 属性 → 防护与安全 → 连接机制 → 勾选"允许来自远程对象的 PUT/GET 通信访问" | 用 S7 协议必须 |
| 访问级别 | 防护与安全 → 访问级别：至少允许 HMI 访问；若设密码，网关需支持 | 不要设为"不能访问" |
| DB_MES 属性 | 取消"优化的块访问" | S7 协议绝对地址访问必须；OPC UA 不需要 |
| OPC UA Server（推荐 1500） | CPU 属性 → OPC UA → 服务器 → 激活；设置端口 4840、安全策略（建议 Basic256Sha256 + 用户名密码）；运行许可在"运行系统许可证"中选择 | 需购买 OPC UA 运行许可；把 DB_MES 变量勾选"可从 OPC UA 访问 / 可写" |
| 接口程序 | 新增 FB_MES_Interface：心跳翻转、握手状态机、参数范围校验、配方拷贝、完工数据填充 | 由设备厂家或贵司电气工程师实现 |
| HMI | 增加"MES 任务"画面：显示待执行任务、确认 / 拒绝按钮、停机原因选择、不良张数录入、MES 在线指示 | 操作工交互点 |

### 7.2 S7-200 SMART

| 事项 | 操作 |
| --- | --- |
| 以太网 | 设置固定 IP；Snap7 连接参数 rack 0、slot 1 |
| V 区规划 | 在 V 区划出 DB_MES 对应区域（如 VB1000～VB1159），数据块表中定义 |
| 接口程序 | 同 7.1，用 Micro/WIN SMART 编写 |
| 注意 | 无 DTL 类型，时间由网关打戳；String 格式与 1200/1500 相同（1 字节长度头的 ASCII 字符串在 200 中为"字符串常量"，建议用定长 Char 数组避免歧义）；字节序大端 |

### 7.3 经典 S7-200

- 若只有 RS-485 PPI：需 PPI/以太网协议网关（多家国产厂商有 S7-200 PPI 转 Modbus TCP / OPC UA 的网关），或用 PC Access（西门子 OPC DA 服务器，已老旧）。
- 若有 CP243-1：可用 S7 协议访问 V 区，但模块已停产。
- **建议**：若该机台是重点产线，直接升级为 S7-200 SMART CPU（兼容性好、成本低），比折腾老协议更省事。

---

## 8. 网关侧实现要点与示例

### 8.1 技术选型建议

| 场景 | 建议 |
| --- | --- |
| 快速验证（1～2 周内看到数据） | Node-RED + `node-red-contrib-s7` / `node-red-contrib-opcua` + MQTT 节点 |
| 正式自研 | .NET 8：`S7netplus`（或 `Sharp7`）+ `OPCFoundation.NetStandard.Opc.Ua.Client` + `MQTTnet`；或 Python 3：`python-snap7` + `asyncua` + `paho-mqtt`；或 Go：`gos7` + `gopcua` |
| 商业 | KEPServerEX（Siemens TCP/IP Ethernet 驱动，含 S7-200）、西门子 Industrial Edge / IOT2050 |

### 8.2 S7 协议读写示例（Python，python-snap7）

```python
import snap7
from snap7.util import get_real, get_dint, get_bool, set_real, set_dint, set_bool, set_string

client = snap7.client.Client()
client.connect("192.168.10.21", rack=0, slot=1)   # S7-1200/1500: rack 0 slot 1；S7-200 SMART: rack 0 slot 1
DB = 100                                           # DB_MES 编号

# 一次读整块 160 字节
buf = client.db_read(DB, 0, 160)
plc_heartbeat = get_bool(buf, 0, 1)
order_ack     = get_bool(buf, 0, 3)
cur_pieces    = get_dint(buf, 84)
cur_speed     = get_real(buf, 88)

# 写下发区（先确认信箱空）
if not get_bool(buf, 0, 2) and not get_bool(buf, 0, 3):
    data = bytearray(70)                           # 偏移 10~79
    set_dint(data, 0, 1001)                        # TaskSeq @10
    set_string(data, 4, "WO20261201-001", 20)      # OrderNo @14, String[20]
    set_string(data, 26, "Q235B", 10)              # MaterialCode @36
    set_real(data, 38, 3.0)                        # Thickness @48
    set_real(data, 42, 1250.0)                     # Width @52
    set_real(data, 46, 6000.0)                     # CutLength @56
    set_dint(data, 50, 200)                        # TargetPieces @60
    client.db_write(DB, 10, data)
    # 置 OrderReady（读-改-写单字节，避免覆盖同字节其他位）
    b = client.db_read(DB, 0, 1)
    set_bool(b, 0, 2, True)
    client.db_write(DB, 0, b)
```

### 8.3 OPC UA 订阅示例（Python，asyncua）

```python
import asyncio
from asyncua import Client

class Handler:
    def datachange_notification(self, node, val, data):
        print(node, val)          # 转发到 MQTT

async def main():
    async with Client("opc.tcp://192.168.10.11:4840") as c:
        ns = await c.get_namespace_index("http://www.siemens.com/simatic-s7-opcua")
        done = c.get_node(f'ns={ns};s="DB_MES"."PLC_OrderDone"')
        pieces = c.get_node(f'ns={ns};s="DB_MES"."CurPieces"')
        sub = await c.create_subscription(500, Handler())
        await sub.subscribe_data_change([done, pieces])
        await asyncio.sleep(3600)

asyncio.run(main())
```

### 8.4 网关内部状态机（每台设备一个实例）

```mermaid
stateDiagram-v2
  [*] --> 离线
  离线 --> 空闲: PLC 连接成功且信箱空
  空闲 --> 下发中: 收到 MES 下发命令
  下发中 --> 等待确认: 写入下发区并置 OrderReady
  等待确认 --> 已接收: PLC_OrderAck=1
  等待确认 --> 已拒绝: PLC_OrderReject=1
  等待确认 --> 超时: 10 s 无响应
  已接收 --> 生产中: PLC_Running=1
  生产中 --> 完工处理: PLC_OrderDone=1
  完工处理 --> 空闲: MES 确认后置 DoneAck 并等待 PLC 清位
  已拒绝 --> 空闲: 上报 MES 并清 OrderReady
  超时 --> 空闲: 上报 MES 并清 OrderReady
  空闲 --> 离线: 心跳丢失 > 10 s
  生产中 --> 离线: 心跳丢失 > 10 s
```

---

## 9. 网络与安全

| 事项 | 建议 |
| --- | --- |
| 网络分区 | PLC 与 HMI 在独立的车间 OT 网段（VLAN）；网关双网口桥接 OT 与 IT；MES 服务器不直接可达 PLC |
| 防火墙 | 仅放行网关 → PLC 的 102（S7）/ 4840（OPC UA）/ 502（Modbus）；禁止办公网访问 PLC |
| 交换机 | 工业级交换机，PLC 侧避免广播风暴（不要把 PLC 接到办公交换机） |
| IP 规划 | 每台 PLC、HMI、网关固定 IP，登记台账 |
| 账号 | OPC UA 使用用户名密码 + 证书；S7 协议无认证，靠网络隔离 |
| 写权限 | 网关配置中明确只读 / 可写点，默认只读；写操作全部记日志 |
| 编程口 | PLC 编程访问设密码，避免误下载 |

---

## 10. 实施步骤

| 步骤 | 内容 | 产出 |
| --- | --- | --- |
| 1 现场调研 | 每台开平机：PLC 型号 / 订货号 / 固件、HMI 型号、有无源程序与保护、设备厂家联系方式与配合意愿、现有以太网口与 IP、机台旁有无网络、操作工现有操作流程 | 设备台账 + 调研报告 |
| 2 接口定义 | 与设备厂家 / 电气工程师逐项确认 DB_MES 字段、范围、单位、握手逻辑、HMI 画面需求 | 《MES-PLC 接口规范》（点表 + 时序） |
| 3 网络改造 | 工业交换机、VLAN、网关安装位置、布线 | 网络拓扑图 |
| 4 PLC 与 HMI 改造 | 厂家实现 FB_MES_Interface 与 HMI 画面；开启 PUT/GET 或 OPC UA；非优化 DB | 更新后的 PLC / HMI 程序与备份 |
| 5 网关开发 | 点表驱动的采集服务、握手状态机、MQTT、缓存补传、日志与诊断页 | 网关程序 + 部署手册 |
| 6 MES 开发 | 下发任务管理、报工自动生成、卷料绑定、状态看板、异常处理（拒绝 / 超时 / 人工补录） | MES 功能 |
| 7 仿真联调 | S7-1500 用 PLCSIM Advanced 或 Snap7 Server 模拟 DB_MES；跑通下发 → 接收 → 生产 → 完工 → 确认全链路；断网、重启、重复下发等异常用例 | 测试报告 |
| 8 单机上线 | 选 1 台配合度最高的机台（优先 S7-1500 / 1200）试运行 2～4 周，并行人工报工对账 | 对账差异 < 1% 后切换 |
| 9 复制推广 | 其余机台按点表复制；S7-200 机台评估升级 | 全车间上线 |

---

## 11. 常见坑与对策

| 坑 | 表现 | 对策 |
| --- | --- | --- |
| 优化块访问未关闭 | Snap7 读 DB 返回错误或数据全 0 | DB 属性取消"优化的块访问"，重新编译下载 |
| PUT/GET 未开启 | 连接成功但读写报"地址超出范围 / 拒绝" | CPU 属性开启 PUT/GET 后下载硬件配置 |
| 访问级别过高 | 连接被拒 | 调整为允许 HMI / 完全访问或配置密码 |
| 字节序与对齐 | 数值离谱（如 3.0 读成 2.1e-38） | 按大端解析；`Real` 偏移必须 2 字节对齐；结构体成员对齐规则 |
| String 长度头 | 字符串乱码或截断 | S7 String = 2 字节头 + 内容；写入时同时写头部 |
| 写 Bool 覆盖同字节其他位 | 置一个标志后其他标志被清 | 读-改-写整字节，或用 OPC UA 按位写 |
| 两边同时写同一位 | 握手错乱 | 严格划分：MES 侧位只由网关写、PLC 侧位只由 PLC 写 |
| 轮询太快 | PLC 扫描周期变长、HMI 卡顿 | 握手位 200～500 ms，其余 1 s 以上；一次整块读 |
| 完工位先清后读 | 完工数据丢失 | PLC 必须等 `MES_DoneAck` 才清完工区 |
| PLC 时钟不准 | 开始 / 结束时间错乱 | 网关打时间戳或定期对时 |
| 设备厂家程序加密 | 无法新增 DB / 看不到变量 | 商务层面解决：要求厂家开放接口 DB（付费）或提供只读变量表；实在不行用 B 方案（读现有变量 + HMI 侧录入） |
| OPC UA 无许可 | 服务器可激活但运行报许可缺失 | 采购对应 CPU 规格的 OPC UA 运行许可 |
| S7-200 SMART 连接失败 | Snap7 连不上 | 使用 rack 0 slot 1；确认 IP 与网段；V 区按 DB1 访问 |
| 多 MES 实例重复下发 | PLC 收到两次 | 下发命令由网关串行化，MES 侧以 TaskSeq 幂等 |

---

## 12. 需要您确认 / 现场核实的事项

| # | 事项 | 为什么重要 |
| --- | --- | --- |
| 1 | 每台开平机的 PLC 准确型号、固件版本、HMI 型号 | 决定用 OPC UA 还是 S7 协议，S7-200 是否要升级 |
| 2 | 是否有 PLC / HMI 源程序，程序有无专有技术保护 / 访问保护 | 决定能否新增 DB_MES（A 方案）还是只能只读 + 人工确认（B 方案） |
| 3 | 设备厂家是否仍在服务期、是否愿意开发接口程序、费用 | 关键路径 |
| 4 | 机台数量、是否同一厂家、程序是否一致 | 决定点表能否复制 |
| 5 | 操作工是否接受"MES 下发任务 → HMI 确认"的流程；换卷、分批、临时插单如何处理 | 决定任务槽数量与 HMI 画面 |
| 6 | 完工判定规则：按目标张数自动完工，还是操作工手动结束；尾料如何计量 | 决定 PLC 完工逻辑 |
| 7 | 卷料是否有标牌 / 条码可扫，卷重以标牌、地磅还是理论计算为准 | 决定追溯与对账方式 |
| 8 | 车间网络现状、能否部署工业交换机与网关工控机 | 网络改造范围 |
| 9 | MES 技术栈（语言、数据库、是否已有 MQTT） | 决定网关选型与集成方式 |
| 10 | 是否先用 Node-RED 做 2 周快速验证再正式开发 | 降低不确定性 |

---

## 13. 术语表

| 术语 | 说明 |
| --- | --- |
| PLC | 可编程逻辑控制器，设备的"大脑" |
| DB（数据块） | S7-1200/1500 中的结构化数据存储区；S7-200 对应 V 区 |
| S7 协议 | 西门子私有通信协议（ISO-on-TCP，TCP 102 端口），Snap7 是其开源实现 |
| PUT/GET | S7-1200/1500 允许外部用 S7 协议读写的开关 |
| 优化的块访问 | TIA Portal 的 DB 存储优化方式，开启后无绝对地址，S7 协议无法按偏移访问 |
| OPC UA | 工业标准跨平台通信协议，S7-1500 / 新 S7-1200 内置服务器 |
| Modbus TCP | 通用简单协议，西门子 PLC 可通过库指令做服务器 |
| 握手 | 用标志位确认对方已读 / 已写的机制 |
| 边缘网关 | 部署在车间、负责与设备通信并向上转发数据的工控机与软件 |
| MQTT | 轻量发布 / 订阅消息协议，常用于工业数据总线 |
| HMI | 设备触摸屏 |
| TIA Portal | 西门子 S7-1200/1500 编程软件 |
| STEP 7-Micro/WIN SMART | S7-200 SMART 编程软件 |
| PLCSIM Advanced | 西门子 S7-1500 仿真器，可用于无实机联调 |
| OEE | 设备综合效率 = 时间开动率 × 性能开动率 × 合格品率 |
