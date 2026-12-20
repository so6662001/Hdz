/* 模拟数据库 · 种子数据
 * 由固定随机种子生成，每次结果一致；数据截至 2026-12-20 18:00。
 * 表：线索 leads / 商机 opps / 客户 customers / 跟进记录 fus / 营销投放 spend / 销售目标 targetOf
 * 金额单位：万元。时间字段是毫秒时间戳（仅在模拟后端内部使用，出接口前统一转成字符串）。
 * 这个文件相当于后端的数据库，前端页面不直接引用它。 */
export function createSeed() {
  function mulberry(seed) {
    let a = seed >>> 0
    return function () {
      a |= 0
      a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  const R = mulberry(20261640)
  const H = 3600e3,
    DAY = 24 * H
  const NOW = new Date(2026, 11, 20, 18, 0, 0).getTime()
  const START = new Date(2025, 9, 1).getTime()
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1))
  const pick = (arr) => arr[Math.floor(R() * arr.length)]
  const wpick = (items, ws) => {
    let s = 0
    for (const x of ws) s += x
    let x = R() * s
    for (let i = 0; i < items.length; i++) {
      x -= ws[i]
      if (x <= 0) return items[i]
    }
    return items[items.length - 1]
  }
  const gauss = () => {
    let u = 0,
      v = 0
    while (!u) u = R()
    while (!v) v = R()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }
  const logn = (median, sigma) => median * Math.exp(sigma * gauss())
  const expo = (mean) => -Math.log(1 - R()) * mean
  const pois = (lam) => {
    const L = Math.exp(-lam)
    let k = 0,
      p = 1
    do {
      k++
      p *= R()
    } while (p > L)
    return k - 1
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const r1 = (v) => Math.round(v * 10) / 10

  /* ---------- 字典 ---------- */
  const SOURCES = {
    SELF: { id: 'SELF', name: '销售自开发', color: '#1b4f8a' },
    MKT: { id: 'MKT', name: '线上营销', color: '#12908a' },
    CS: { id: 'CS', name: '客服转介绍', color: '#e8590c' },
  }
  // [子来源, 权重, 有效率系数, 转商机系数, 是否老客户(1 是 / 0 否 / 空 随机)]
  const SUBS = {
    SELF: [
      ['电话 / 陌拜开发', 34, 0.78, 0.8, 0],
      ['客户推荐（老带新）', 22, 1.3, 1.35, 0],
      ['展会 / 地推', 14, 1.0, 0.95, 0],
      ['行业社群', 12, 0.9, 0.85, 0],
      ['历史客户激活', 18, 1.15, 1.1, 1],
    ],
    MKT: [
      ['百度 SEM', 28, 1.0, 1.0, 0],
      ['抖音信息流', 24, 0.62, 0.7, 0],
      ['官网表单', 16, 1.45, 1.4, 0],
      ['微信公众号', 10, 1.05, 0.95],
      ['直播 / 线上研讨会', 10, 1.2, 1.15],
      ['行业平台', 12, 0.95, 1.05, 0],
    ],
    CS: [
      ['售后服务发现增购', 30, 1.1, 1.2, 1],
      ['在线 / 400 咨询转销售', 26, 0.9, 0.9, 0],
      ['老客户推荐新客户', 18, 1.05, 1.1, 0],
      ['续约 / 到期提醒', 16, 1.1, 1.15, 1],
      ['投诉处理后挽回', 10, 0.8, 0.6, 1],
    ],
  }
  const MKT_SPEND = {
    '百度 SEM': 5.2,
    抖音信息流: 4.4,
    官网表单: 0.6,
    微信公众号: 0.9,
    '直播 / 线上研讨会': 2.2,
    行业平台: 2.5,
  }
  const STAGES = [
    { id: 'S1', name: '需求确认', prob: 0.1, std: 7 },
    { id: 'S2', name: '方案报价', prob: 0.3, std: 10 },
    { id: 'S3', name: '商务谈判', prob: 0.6, std: 14 },
    { id: 'S4', name: '合同审批', prob: 0.85, std: 7 },
  ]
  const LOST = [
    ['价格偏高', 24],
    ['选择竞品', 22],
    ['需求取消 / 延期', 18],
    ['跟进不及时', 10],
    ['决策人变更', 8],
    ['账期 / 付款条件', 9],
    ['产品不匹配', 7],
  ]
  const INVALID = [
    ['无真实需求', 30],
    ['联系不上 / 空号', 22],
    ['非目标客户', 16],
    ['预算不足', 12],
    ['重复线索', 10],
    ['同行 / 竞品打探', 10],
  ]
  const NOCONV = [
    ['暂无采购计划', 35],
    ['预算未批', 20],
    ['已选其他供应商', 20],
    ['长期培育中断', 25],
  ]
  const PRODUCTS = [
    ['标准产品', 40],
    ['定制方案', 25],
    ['年度框架协议', 15],
    ['配套服务', 20],
  ]
  const FU_TYPES = ['电话', '微信', '拜访', '会议', '邮件']
  /* 预警与 SLA 规则（指标口径页可见，页面各处引用同一份） */
  const RULES = {
    mktSlaH: 2, // 线上营销线索：分配后 2 小时内首次联系
    csSlaH: 24, // 客服转介绍：分配后 24 小时内首次联系
    csAssignH: 4, // 客服转介绍：提交后 4 小时内完成分配
    refFollowWarnD: 7, // 转介绍未成交：超过 7 天无跟进 → 关注
    refFollowRiskD: 14, // 转介绍未成交：超过 14 天无跟进 → 高风险
    oppNoFollowD: 14, // 在手商机：超过 14 天无跟进 → 停滞
    stallX: 2, // 阶段停留超过标准时长 2 倍 → 停滞
    custTouch: { A: 7, B: 14, C: 30 }, // 成交客户按等级的最长回访间隔（天）
    leadRecycleD: 30, // 线索分配后 30 天未联系 → 回收公海
  }

  const teams = [
    { id: 'T1', name: '销售一部', lead: '周建国' },
    { id: 'T2', name: '销售二部', lead: '李卫东' },
    { id: 'T3', name: '销售三部', lead: '何志刚' },
  ]
  // skill 成交能力；act 活动量；speed 响应慢的程度（越大越慢）；care 对转介绍的重视程度；dev 自开发能力；tf 目标系数
  const reps = [
    {
      id: 'U01',
      name: '陈磊',
      team: 'T1',
      skill: 1.35,
      act: 1.2,
      speed: 0.6,
      care: 1.3,
      dev: 1.2,
      tf: 0.95,
      level: '资深',
    },
    {
      id: 'U02',
      name: '王芳',
      team: 'T1',
      skill: 1.1,
      act: 1.1,
      speed: 0.8,
      care: 1.1,
      dev: 1.0,
      tf: 1.02,
      level: '骨干',
    },
    {
      id: 'U03',
      name: '刘洋',
      team: 'T1',
      skill: 0.95,
      act: 1.0,
      speed: 1.0,
      care: 0.9,
      dev: 1.0,
      tf: 1.1,
      level: '骨干',
    },
    {
      id: 'U04',
      name: '赵敏',
      team: 'T1',
      skill: 1.0,
      act: 0.9,
      speed: 1.1,
      care: 1.0,
      dev: 0.8,
      tf: 1.08,
      level: '骨干',
    },
    {
      id: 'U05',
      name: '孙浩',
      team: 'T1',
      skill: 0.8,
      act: 1.25,
      speed: 0.9,
      care: 0.8,
      dev: 1.3,
      tf: 1.18,
      level: '成长',
    },
    {
      id: 'U06',
      name: '张伟',
      team: 'T2',
      skill: 1.2,
      act: 1.0,
      speed: 0.8,
      care: 1.0,
      dev: 1.1,
      tf: 0.98,
      level: '资深',
    },
    {
      id: 'U07',
      name: '黄静',
      team: 'T2',
      skill: 1.3,
      act: 0.62,
      speed: 1.3,
      care: 0.7,
      dev: 0.6,
      tf: 1.0,
      level: '资深',
      big: 1.7,
    },
    {
      id: 'U08',
      name: '吴强',
      team: 'T2',
      skill: 0.58,
      act: 1.45,
      speed: 0.7,
      care: 0.9,
      dev: 1.4,
      tf: 1.3,
      level: '成长',
    },
    {
      id: 'U09',
      name: '徐丽',
      team: 'T2',
      skill: 1.0,
      act: 1.0,
      speed: 1.0,
      care: 1.15,
      dev: 0.9,
      tf: 1.06,
      level: '骨干',
    },
    {
      id: 'U10',
      name: '马超',
      team: 'T3',
      skill: 1.05,
      act: 1.05,
      speed: 0.9,
      care: 0.85,
      dev: 1.1,
      tf: 1.05,
      level: '骨干',
    },
    {
      id: 'U11',
      name: '朱婷',
      team: 'T3',
      skill: 0.95,
      act: 0.95,
      speed: 1.0,
      care: 1.0,
      dev: 0.9,
      tf: 1.1,
      level: '骨干',
    },
    {
      id: 'U12',
      name: '郭鹏',
      team: 'T3',
      skill: 1.0,
      act: 0.9,
      speed: 1.8,
      care: 0.35,
      dev: 1.1,
      tf: 1.12,
      level: '骨干',
    },
    {
      id: 'U13',
      name: '林娜',
      team: 'T3',
      skill: 0.7,
      act: 0.62,
      speed: 1.4,
      care: 0.7,
      dev: 0.5,
      tf: 1.25,
      level: '新人',
      joinAt: new Date(2026, 7, 3).getTime(),
    },
  ]
  const cs = [
    { id: 'K1', name: '李雪', w: 1.4 },
    { id: 'K2', name: '周婷', w: 1.2 },
    { id: 'K3', name: '王蕾', w: 1.0 },
    { id: 'K4', name: '陈晨', w: 0.9 },
    { id: 'K5', name: '杨帆', w: 0.7 },
    { id: 'K6', name: '刘畅', w: 0.5 },
  ]
  const repById = {}
  reps.forEach((r) => (repById[r.id] = r))

  /* ---------- 名称 ---------- */
  const CITY = [
    ['苏州', '苏南'],
    ['无锡', '苏南'],
    ['常州', '苏南'],
    ['昆山', '苏南'],
    ['南通', '苏中苏北'],
    ['南京', '苏中苏北'],
    ['上海', '上海'],
    ['杭州', '浙江'],
    ['宁波', '浙江'],
    ['嘉兴', '浙江'],
    ['绍兴', '浙江'],
    ['合肥', '安徽'],
  ]
  const CITY_W = [16, 10, 8, 8, 6, 8, 14, 9, 7, 5, 4, 5]
  const W1 = '恒华鑫瑞宏盛德永金泰安联中新嘉凯博汇天正'.split(''),
    W2 = '通达源丰信诚隆祥科创业茂润泽远力辉邦立兴'.split('')
  const IND = [
    ['机械制造', '机械制造有限公司', 24],
    ['建筑工程', '建设工程有限公司', 20],
    ['贸易流通', '贸易有限公司', 16],
    ['电子电气', '电气科技有限公司', 12],
    ['汽车配件', '汽车零部件有限公司', 10],
    ['能源化工', '新能源科技有限公司', 8],
    ['物流运输', '供应链管理有限公司', 10],
  ]
  const SUR = '王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹'.split('')
  const TITLE = ['总', '经理', '工', '主任', '厂长', '采购']
  function mkCompany() {
    const c = wpick(CITY, CITY_W)
    const i = wpick(
      IND,
      IND.map((x) => x[2]),
    )
    return {
      company: c[0] + pick(W1) + pick(W2) + i[1],
      region: c[1],
      city: c[0],
      industry: i[0],
      contact: pick(SUR) + pick(TITLE),
    }
  }

  /* ---------- 容器 ---------- */
  const leads = [],
    opps = [],
    customers = [],
    fus = []
  const pad = (n, l) => String(n).padStart(l, '0')
  const FU_NOTE = {
    lead: [
      '首次电话沟通，确认有采购意向，约下周细聊',
      '加微信发送了产品资料，待对方内部评估',
      '电话未接通，已留言',
      '了解到年采购规模与现有供应商，需进一步挖掘需求',
      '对方表示近期无计划，约定月底再联系',
      '确认决策人是采购经理，安排上门拜访',
    ],
    opp: [
      '上门拜访，确认规格与交付周期',
      '发送正式报价，等待反馈',
      '对方比价中，价格高约 3%，申请特价',
      '方案演示，技术负责人认可',
      '商务条款沟通：账期 30 天待审批',
      '催办合同盖章，法务已返回修改意见',
      '客户内部立项中，下周上会',
      '电话跟进，对方称领导出差，下周答复',
    ],
    cust: [
      '例行回访，使用情况正常',
      '了解下季度采购计划，有增购可能',
      '节日问候，维护关系',
      '处理交付问题后的回访，客户满意',
      '上门拜访，介绍新品',
    ],
  }
  function addFu(at, owner, obj, id, custId, src, stageIdx, planD) {
    if (at > NOW) return null
    let type
    if (obj === 'lead') type = wpick(FU_TYPES, src === 'SELF' ? [55, 22, 18, 3, 2] : [66, 30, 2, 1, 1])
    else if (obj === 'opp') type = wpick(FU_TYPES, stageIdx >= 1 ? [28, 28, 24, 14, 6] : [42, 32, 16, 6, 4])
    else type = wpick(FU_TYPES, [40, 38, 16, 3, 3])
    const rep = repById[owner]
    const hasNext = R() < clamp(0.42 + 0.32 * Math.min(1.2, rep.skill) + (obj === 'opp' ? 0.08 : 0), 0.2, 0.95)
    const f = {
      at,
      owner,
      obj,
      ref: id,
      cust: custId || null,
      src: src || null,
      type,
      hasNext,
      nextAt: hasNext ? at + (planD || ri(2, 7)) * DAY : null,
      note: pick(FU_NOTE[obj]),
    }
    fus.push(f)
    return f
  }

  /* ---------- 存量客户（老客户） ---------- */
  for (let i = 0; i < 240; i++) {
    const c = mkCompany()
    const owners = reps.filter((r) => !r.joinAt)
    const owner = wpick(
      owners,
      owners.map((r) => r.skill),
    ).id
    const first = new Date(2024, ri(0, 20), ri(1, 28)).getTime()
    customers.push(
      Object.assign(c, {
        id: 'C' + pad(customers.length + 1, 4),
        tier: wpick(['A', 'B', 'C'], [16, 36, 48]),
        owner,
        createdAt: first - 30 * DAY,
        firstDealAt: first,
        old: true,
        wonCount: ri(1, 6),
        wonAmt: r1(logn(40, 0.8)),
        periodWon: 0,
      }),
    )
  }
  const dealCusts = customers.slice()

  /* ---------- 商机 ---------- */
  const PV = { SELF: 0.6, MKT: 0.4, CS: 0.8 },
    PC = { SELF: 0.4, MKT: 0.33, CS: 0.52 },
    PW = { SELF: 0.34, MKT: 0.27, CS: 0.44 },
    AMT = { SELF: 15, MKT: 8, CS: 13 }
  function mkOpp(lead, rep, convAt, delayH, cust) {
    const src = lead.source
    const amount = clamp(r1(logn(AMT[src] * (lead.isOldCust ? 0.85 : 1) * (rep.big || 1), 0.75)), 1.5, 320)
    const pw = clamp(
      PW[src] * rep.skill * (delayH > 24 ? 0.78 : 1) * (lead.isOldCust ? 1.15 : 1) * (amount > 40 ? 0.8 : 1),
      0.04,
      0.85,
    )
    const stall = R() < 0.13 + (src === 'CS' ? 0.3 * Math.max(0, 1 - rep.care) : 0) + 0.08 * Math.max(0, 1 - rep.act)
    const win = R() < (stall ? pw * 0.25 : pw)
    const lostStage = wpick([0, 1, 2, 3], [22, 40, 30, 8])
    const stallStage = ri(0, 2)
    const o = {
      id: 'O' + pad(opps.length + 1, 5),
      lead: lead.id,
      cust: cust.id,
      company: lead.company,
      contact: lead.contact,
      industry: lead.industry,
      region: lead.region,
      source: src,
      sub: lead.sub,
      referrer: lead.referrer,
      owner: rep.id,
      createdAt: convAt,
      amount,
      product: wpick(
        PRODUCTS.map((x) => x[0]),
        PRODUCTS.map((x) => x[1]),
      ),
      isOldCust: lead.isOldCust,
      status: 'OPEN',
      stage: 'S1',
      hist: [],
      closedAt: null,
      lostReason: null,
      lostStage: null,
      stalled: false,
      expectAt: convAt + 38 * (0.9 + R() * 0.5) * DAY,
      fuCount: 0,
      lastFuAt: null,
      nextPlanAt: null,
    }
    let t = convAt,
      wasStalled = false
    for (let i = 0; i < 4; i++) {
      o.hist.push({ stage: STAGES[i].id, at: t })
      o.stage = STAGES[i].id
      let dwell = (STAGES[i].std * logn(1, 0.55)) / (0.75 + 0.25 * rep.act)
      const st = stall && i === stallStage
      if (st) {
        dwell *= 4 + R() * 5
        wasStalled = true
      }
      const end = t + dwell * DAY
      // 跟进记录：停滞段只在前 25% 时间里有跟进
      const fuEnd = Math.min(NOW, st ? t + dwell * 0.15 * DAY : end)
      let ft = t + R() * DAY
      let last = null
      while (ft < fuEnd) {
        const f = addFu(ft, rep.id, 'opp', o.id, cust.id, src, i)
        if (f) {
          last = f
          o.fuCount++
        }
        ft += (1 + expo(3.6 / rep.act)) * DAY
      }
      if (last) {
        o.lastFuAt = last.at
        o.nextPlanAt = last.nextAt
      }
      if (end > NOW) {
        o.stalled = st
        break
      }
      if (!win && i === lostStage) {
        o.status = 'LOST'
        o.closedAt = end
        o.lostStage = STAGES[i].id
        o.lostReason =
          wasStalled && R() < 0.6
            ? '跟进不及时'
            : wpick(
                LOST.map((x) => x[0]),
                LOST.map((x) => x[1] * (x[0] === '跟进不及时' ? 1 / rep.care : 1)),
              )
        break
      }
      if (i === 3) {
        o.status = 'WON'
        o.closedAt = end
      }
      t = end
    }
    if (!o.lastFuAt) {
      o.lastFuAt = convAt
    }
    if (o.status === 'WON') {
      cust.wonCount = (cust.wonCount || 0) + 1
      cust.wonAmt = r1((cust.wonAmt || 0) + amount)
      cust.periodWon = r1((cust.periodWon || 0) + amount)
      if (!cust.firstDealAt) {
        cust.firstDealAt = o.closedAt
        cust.tier = amount > 40 ? 'A' : amount > 12 ? 'B' : 'C'
        dealCusts.push(cust)
      }
    }
    opps.push(o)
    lead.opp = o.id
    return o
  }

  /* ---------- 线索 ---------- */
  function mkLead(src, day) {
    const createdAt = day + (src === 'MKT' ? 8 + R() * 14 : 8.5 + R() * 9.5) * H
    if (createdAt > NOW) return
    const sub = wpick(
      SUBS[src],
      SUBS[src].map((x) => x[1]),
    )
    const active = reps.filter((r) => !r.joinAt || r.joinAt <= createdAt)
    const isOld = sub[4] === 1 ? true : sub[4] === 0 ? false : R() < 0.15
    let cust = null,
      info
    if (isOld) {
      cust = pick(dealCusts)
      info = {
        company: cust.company,
        region: cust.region,
        city: cust.city,
        industry: cust.industry,
        contact: cust.contact,
      }
    } else info = mkCompany()
    let rep
    if (isOld && repById[cust.owner] && R() < 0.85) rep = repById[cust.owner]
    else if (src === 'SELF')
      rep = wpick(
        active,
        active.map((r) => r.dev),
      )
    else if (src === 'MKT')
      rep = wpick(
        active,
        active.map((r) => 0.8 + 0.2 * r.act),
      )
    else
      rep = wpick(
        active,
        active.map((r) => (r.id === 'U12' ? 1.5 : r.id === 'U01' ? 1.25 : 1)),
      )
    let assignedAt =
      src === 'SELF'
        ? createdAt
        : createdAt + (src === 'MKT' ? 5 + expo(25) : R() < 0.07 ? 240 + expo(1500) : 10 + expo(90)) * 60e3
    // 周五 15 点后及周末提交的转介绍，六成要等到周一上班才有人分配
    if (src === 'CS') {
      const cd = new Date(createdAt),
        wd = cd.getDay()
      if ((wd === 6 || wd === 0 || (wd === 5 && cd.getHours() >= 15)) && leads.length % 5 < 3) {
        const mon = new Date(cd.getFullYear(), cd.getMonth(), cd.getDate() + ((8 - wd) % 7 || 7), 9, 0).getTime()
        assignedAt = mon + (assignedAt - createdAt) / 6
      }
    }
    const l = {
      id: 'L' + pad(leads.length + 1, 5),
      createdAt,
      source: src,
      sub: sub[0],
      referrer:
        src === 'CS'
          ? wpick(
              cs,
              cs.map((x) => x.w),
            ).id
          : null,
      cust: cust ? cust.id : null,
      isOldCust: isOld,
      company: info.company,
      contact: info.contact,
      industry: info.industry,
      region: info.region,
      owner: rep.id,
      assignedAt,
      contactAt: null,
      respH: null,
      status: 'NEW',
      valid: null,
      closedAt: null,
      closeReason: null,
      opp: null,
      convAt: null,
      estAmt: clamp(r1(logn(AMT[src] * (rep.big || 1), 0.6)), 1.5, 200),
      feedbackAt: null,
      fuCount: 0,
      lastFuAt: null,
      nextPlanAt: null,
    }
    leads.push(l)
    if (assignedAt > NOW) {
      l.owner = null
      l.assignedAt = null
      return
    }
    let delayH = 0,
      never = false
    if (src === 'MKT') {
      delayH = logn(1.6 * rep.speed, 1.15)
      never = R() < 0.05 * rep.speed
    } else if (src === 'CS') {
      delayH = logn((7 * rep.speed) / rep.care, 1.2)
      never = R() < 0.035 / Math.pow(rep.care, 1.6)
    }
    if (never) {
      if (NOW - assignedAt > RULES.leadRecycleD * DAY) {
        l.status = 'CLOSED'
        l.closeReason = '超期未跟进回收'
        l.closedAt = assignedAt + RULES.leadRecycleD * DAY
      }
      return
    }
    const contactAt = assignedAt + delayH * H
    if (contactAt > NOW) return
    l.contactAt = contactAt
    l.respH = delayH
    l.status = 'FOLLOWING'
    if (src === 'CS' && R() < clamp(0.55 * rep.care, 0.1, 0.95)) {
      const fb = contactAt + expo(1) * DAY
      if (fb <= NOW) l.feedbackAt = fb
    }
    const judgeAt = contactAt + (0.2 + expo(2)) * DAY
    const valid = R() < clamp(PV[src] * sub[2] * (isOld ? 1.15 : 1), 0.05, 0.97)
    // 搁置：首联之后没有再推进，也没有关闭（转介绍线索在不重视的销售手里更容易出现）
    const shelved = valid && R() < (src === 'CS' ? 0.07 / rep.care : 0.04 / rep.act)
    let endAt,
      conv = false
    if (!valid) endAt = judgeAt
    else if (shelved) endAt = judgeAt + (25 + Math.min(70, expo(35))) * DAY
    else {
      const pen = delayH > 72 ? 0.35 : delayH > 24 ? 0.6 : delayH > 4 ? 0.9 : 1
      conv = R() < clamp(PC[src] * sub[3] * Math.pow(rep.skill, 0.6) * pen * (isOld ? 1.2 : 1), 0.02, 0.9)
      endAt = conv ? judgeAt + (1 + expo(6)) * DAY : judgeAt + (10 + expo(28)) * DAY
    }
    // 线索阶段的跟进记录
    const fuEnd = Math.min(shelved ? contactAt + 4 * DAY : endAt, NOW)
    let ft = contactAt,
      last = null
    while (ft <= fuEnd) {
      const f = addFu(ft, rep.id, 'lead', l.id, l.cust, src, 0)
      if (f) {
        last = f
        l.fuCount++
      }
      ft += (1 + expo(3.5 / rep.act)) * DAY
    }
    if (last) {
      l.lastFuAt = last.at
      l.nextPlanAt = last.nextAt
    }
    if (judgeAt > NOW) return
    l.valid = valid
    if (!valid) {
      l.status = 'INVALID'
      l.closedAt = judgeAt
      l.closeReason = wpick(
        INVALID.map((x) => x[0]),
        INVALID.map((x) => x[1]),
      )
      return
    }
    if (endAt > NOW) return
    if (conv) {
      if (!cust) {
        cust = Object.assign({}, info, {
          id: 'C' + pad(customers.length + 1, 4),
          tier: 'C',
          owner: rep.id,
          createdAt: endAt,
          firstDealAt: null,
          old: false,
          wonCount: 0,
          wonAmt: 0,
          periodWon: 0,
        })
        customers.push(cust)
        l.cust = cust.id
      }
      l.status = 'CONVERTED'
      l.convAt = endAt
      mkOpp(l, rep, endAt, delayH, cust)
    } else {
      l.status = 'CLOSED'
      l.closedAt = endAt
      l.closeReason = wpick(
        NOCONV.map((x) => x[0]),
        NOCONV.map((x) => x[1]),
      )
    }
  }

  const SEASON = [0.95, 0.6, 1.08, 1.0, 1.02, 1.05, 0.98, 0.95, 1.1, 1.12, 1.05, 0.96]
  const CAMP = [1, 1, 1.1, 1, 1, 1.25, 1, 0.9, 1.3, 1.1, 1, 0.92]
  for (let d = START; d <= NOW; d += DAY) {
    const dt = new Date(d),
      dow = dt.getDay(),
      m = dt.getMonth(),
      wk = dow === 0 || dow === 6,
      prog = (d - START) / (NOW - START),
      s = SEASON[m]
    const nS = pois(8.6 * s * (wk ? 0.1 : 1) * (0.92 + 0.16 * prog)),
      nM = pois(8.0 * s * (wk ? 0.3 : 1) * CAMP[m]),
      nC = pois((2.4 + 2.7 * prog) * s * (wk ? 0.12 : 1))
    for (let i = 0; i < nS; i++) mkLead('SELF', d)
    for (let i = 0; i < nM; i++) mkLead('MKT', d)
    for (let i = 0; i < nC; i++) mkLead('CS', d)
  }

  /* ---------- 成交客户的日常回访 ---------- */
  customers
    .filter((c) => c.firstDealAt)
    .forEach((c) => {
      const rep = repById[c.owner]
      const base = { A: 6, B: 12, C: 24 }[c.tier]
      const neglect = R() < 0.16 / rep.act
      c.neglect = neglect
      let t = Math.max(c.firstDealAt, START) + R() * base * DAY,
        last = null
      c.fuCount = 0
      while (t < NOW) {
        const f = addFu(t, rep.id, 'cust', c.id, c.id, null, 0, Math.round(base * 1.1))
        if (f) {
          last = f
          c.fuCount++
        }
        t += ((base * logn(1, 0.5)) / rep.act) * (neglect ? 4.5 : 1) * DAY
      }
      c.lastFuAt = last ? last.at : null
      c.nextPlanAt = last ? last.nextAt : null
    })
  fus.sort((a, b) => a.at - b.at)
  fus.forEach((f, i) => (f.id = 'F' + pad(i + 1, 6)))

  /* ---------- 销售目标（万元 / 月）与营销投放 ---------- */
  const y0 = new Date(2026, 0, 1).getTime()
  const perMonth = reps.map((r) => {
    const won = opps.filter((o) => o.owner === r.id && o.status === 'WON' && o.closedAt >= y0)
    const months = Math.max(1, (NOW - Math.max(y0, r.joinAt || y0)) / (30.4 * DAY))
    return won.reduce((s, o) => s + o.amount, 0) / months
  })
  const avgPM = perMonth.reduce((s, x) => s + x, 0) / reps.length
  reps.forEach((r, i) => {
    r.target = r.joinAt ? 15 : Math.max(10, Math.round(((0.55 * perMonth[i] + 0.45 * avgPM) * r.tf) / 5) * 5)
  })
  const targetOf = (repId, y, m) => {
    const r = repById[repId]
    const t0 = new Date(y, m, 1).getTime()
    if (r.joinAt && new Date(y, m + 1, 0).getTime() < r.joinAt) return 0
    return t0 < START ? 0 : Math.round(r.target * (m >= 9 ? 1.1 : 1))
  }
  const spend = {} // spend[渠道]['2026-03'] = 万元
  Object.keys(MKT_SPEND).forEach((ch) => {
    spend[ch] = {}
    for (let d = new Date(START); d.getTime() <= NOW; d.setMonth(d.getMonth() + 1))
      spend[ch][d.getFullYear() + '-' + pad(d.getMonth() + 1, 2)] = r1(
        MKT_SPEND[ch] * CAMP[d.getMonth()] * (0.9 + R() * 0.2),
      )
  })

  const leadById = {},
    oppById = {},
    custById = {},
    csById = {},
    teamById = {}
  leads.forEach((x) => (leadById[x.id] = x))
  opps.forEach((x) => (oppById[x.id] = x))
  customers.forEach((x) => (custById[x.id] = x))
  cs.forEach((x) => (csById[x.id] = x))
  teams.forEach((x) => (teamById[x.id] = x))
  return {
    NOW,
    START,
    H,
    DAY,
    SOURCES,
    SUBS,
    STAGES,
    RULES,
    LOST,
    INVALID,
    FU_TYPES,
    PRODUCTS,
    teams,
    reps,
    cs,
    leads,
    opps,
    customers,
    fus,
    spend,
    targetOf,
    rep: (id) => repById[id],
    team: (id) => teamById[id],
    csr: (id) => csById[id],
    lead: (id) => leadById[id],
    opp: (id) => oppById[id],
    cust: (id) => custById[id],
    stage: (id) => STAGES.find((s) => s.id === id),
    stageIdx: (id) => STAGES.findIndex((s) => s.id === id),
  }
}
