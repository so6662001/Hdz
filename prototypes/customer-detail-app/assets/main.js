/* 启动、定位跳转、桌面端两侧的说明与「PC 功能对照」 */
;(function () {
  'use strict'
  const A = window.A
  const { $, S, I } = A

  /* 跳到原型里的某个位置。写法：页签[:子页签][#区块]，或子页面 / 弹层的名字 */
  function go(target) {
    A.closeSheet(true)
    A.popPage(true)
    const [head, sec] = target.split('#')
    const [name, sub] = head.split(':')
    if (name === 'base' || name === 'value' || name === 'timeline') {
      if (name === 'base' && sub) S.baseTab = sub
      if (name === 'timeline') S.tl = sub || 'all'
      A.setTab(name, sec || (sub ? (name === 'base' ? 'sec-todo' : 'sec-tl') : null))
      if (!sec && !sub) $('#body').scrollTop = 0
      if (sec === 'sec-ai' && !S.ai) A.act.ai()
    } else if (A.act[name]) {
      A.setTab(name === 'follow' || name === 'review' || name === 'wecom' ? S.tab : 'base')
      A.act[name]({})
    }
  }
  A.go = go

  const MAP = [
    {
      t: '顶部操作',
      items: [
        ['申请标签复核', '底部栏「标签复核」；复核中的标签在头部直接标出，点它也能进', 'review'],
        ['添加跟进 / 拜访记录', '底部主按钮，任务、订单、规格里都能直接带着上下文记', 'follow'],
        ['打开企微', '底部栏「企微」，未回复的消息会先提示', 'wecom'],
      ],
    },
    {
      t: '企业基本信息',
      items: [
        ['断单、近12月量/毛利、逾期、赊账比', '一张四格指标卡，只有异常的数字标红，各带一句解释', 'base'],
        ['应收 / 预收 / 已订货 / 账期 / 信用额度', '「资金与信用」卡片，额度占用做成进度条', 'base#sec-fin'],
        ['近期交易（销售订单浏览）', '首页预览最近 3 笔；完整列表和全部筛选条件在子页面', 'orders'],
        ['客户待办', '任务 + 跟进记录里约定的下一步', 'base:todo'],
        ['跟进 / 复核', '标签复核申请、主管对跟进的复核', 'base:review'],
        ['最近互动', '企微消息、货袋子小程序行为', 'base:touch'],
        ['客户往来账', '期初 + 本期应收 − 本期收款 = 期末', 'ledger'],
        ['应收款余额表', '账龄分布、未结清单据、预收款项', 'ar'],
        ['询报价记录', '按状态筛选，可看未成交原因', 'quotes'],
        ['跟进 / 拜访记录', '并入「跟进时间轴」，默认筛到跟进拜访', 'timeline:follow'],
        ['关联与营业执照', '执照、开票信息、关联企业', 'license'],
      ],
    },
    {
      t: '企业价值',
      items: [
        ['时间范围与自定义', '本周 / 本月 / 近3月 / 近6月 / 近1年 / 自定义', 'value#sec-range'],
        ['行业、区域、归属销售', '档案条', 'value#sec-prof'],
        ['采购量、净利、单吨净利、间隔、账期', '「经营表现」，多了和上一期的对比', 'value#sec-metric'],
        ['潜力分、流失分、复购信号、复购概率', '「AI 评分」', 'value#sec-score'],
        ['采购趋势', '柱 + 线双轴图，点按看当期数值', 'value#sec-trend'],
        ['规格洞察 · 带什么货去谈', '三栏改成三个页签，点规格看成交单据', 'value#sec-spec'],
        ['最近一次采购清单', '含「首次采购」提示和当天全部单据', 'value#sec-last'],
        ['常买货品 · 权重与采购周期', '品类 / 规格 / 材质 / 产地，可下钻规格和明细', 'value#sec-goods'],
        ['该客户跟进任务', '每条都能直接记录跟进', 'value#sec-task'],
        ['跟进历史', '最近 3 条 + 进入完整时间轴', 'value#sec-hist'],
        ['AI 经营诊断', '生成后给出结论、风险、机会、建议动作', 'value#sec-ai'],
      ],
    },
    {
      t: '本次新增',
      add: true,
      items: [
        ['跟进时间轴', '跟进拜访、任务、交易、询报价、回款、互动、变更合在一条时间线上', 'timeline'],
        ['跟进节奏与待执行的下一步', '最近跟进、近 12 周覆盖、是否达到跟进要求', 'timeline#sec-tls'],
      ],
    },
  ]
  function sideMap() {
    const el = $('#map')
    if (!el) return
    el.innerHTML =
      `<h2>PC 功能对照</h2><p>点任意一行，手机会跳到对应位置。</p>` +
      MAP.map(
        (g) => `<div class="mg ${g.add ? 'add' : ''}"><h3>${g.t}<em>${g.items.length}</em></h3>${g.items
          .map((x) => `<button data-go="${x[2]}"><b>${x[0]}</b><span>${x[1]}</span>${I('right', 13)}</button>`)
          .join('')}</div>`,
      ).join('')
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-go]')
      if (!b) return
      el.querySelectorAll('.cur').forEach((x) => x.classList.remove('cur'))
      b.classList.add('cur')
      go(b.dataset.go)
    })
  }

  A.shell()
  sideMap()
  const m = /go=([^&]+)/.exec(location.hash)
  if (m) go(decodeURIComponent(m[1]))
})()
