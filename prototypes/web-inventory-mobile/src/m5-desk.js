/* ---------- 每一页的设计说明：PC 上是什么样、手机上怎么排、哪些没搬 ---------- */
const MN={
  stock:{t:'可用库存',pc:'PC：左边品类树和仓库分组，上面一排筛选，中间约 20 列的表格，底部多选条。',how:[
    '搜索框右边是扫码：在仓库对着卷标签扫，直接打开这一卷。',
    '搜索框在最上面，和 PC 一样一个框搜品名、规格、材质、产地、卡号、卷号，空格隔开多个词。',
    '品类树改成两排可以横滑的标签：第一排大类，选中后出第二排小类。',
    '筛选栏（仓库、材质、产地、厚度、宽度、库龄、是否含零库存和在途）收进「筛选」弹层，按钮上标出选了几项。',
    '表格的一行变成一张卡片：品名规格和挂牌价最大；下面依次是材质 · 产地 · 仓库，卡号 · 卷号 · 实厚 · 库龄，可用数量 / 重量和状态。',
    '卡片上直接有「暂存」「锁卷」「切割」「录明细」，和 PC 行末的按钮一一对应。点卡片其他位置看货品详情。',
    '「多选」打开后卡片左边出勾选圈，底部导航换成多选条：加入清单、快速锁卷（多卷合并成一张加工单）、切割。',
    '行情快涨提示压成一行，带「只看可锁卷」。'],
    cut:['列设置：卡片只放最常看的字段，其余字段在货品详情里看全。','导出：换成「复制资源单文字」，把筛选出的可售现货整理成文字，粘贴到微信。','点表头排序：换成「排序」弹层，给了 7 种常用排法。']},
  scan:{t:'扫码',pc:'PC：没有对应的页面。这是手机才有的用法：人站在卷旁边，不用记卷号、不用回工位查。',how:[
    '入口在库存页搜索框的右边。扫到的卷不受当前筛选影响，直接打开。',
    '「扫一个看详情」：扫到就弹出这一卷的货品详情。可售的当场锁卷或加入清单；已锁的看到是谁锁的、锁定价、到期时间、排了什么，可以直接去录加工明细。',
    '「连续扫多个」：扫到的自动选上，底部一起「合并锁卷」（多卷并成一张加工订货单）或「加入清单」。带客户在库里挑卷时用。',
    '连续扫会当场拦：已被别人锁定的、没有可用库存的选不上并说明原因；同一卷扫两次提示已经扫过；规格和前面扫的不一样给提醒，但不拦。',
    '从加工订货单点「追加锁卷」过来时，扫码默认是连续扫，扫完「追加锁卷」并进那张加工单。',
    '标签看不清可以手输卷号或卡号的后 4 位：只对上一条就直接打开，对上多条列出来挑。',
    '退出扫码页时，连续扫选上的卷带回库存页，保持勾选。',
    '第三个「发货清点」是另一件事：装车时对着一张订单逐包扫成品，见页面目录里的「发货清点」。'],
    cut:['摄像头：原型里没有接，用「示例标签」代替；认码、判断和后面的动作是真的。正式版用企业微信 / 小程序自带的扫一扫，或浏览器调摄像头，取决于最后选哪种载体。',
      '标签上的码是什么内容是我假设的：钢厂标签读出卷号（或「卷号|材质|规格|重量」一长串），仓库自己贴的标签读出卡号。实际标签的格式要拿几张真标签对一下。',
      '连续扫遇到成品标签：成品已经属于订单，不参与锁卷和加入清单，只记在「本次扫到」里，点开看详情。']},
  pack:{t:'扫到成品（开平板 / 纵剪条）',pc:'PC：没有对应的页面。PC 上从成品查来源要到卷板对照里搜规格或单号；人在成品库里对着一包货时，手上只有标签。',how:[
    '扫车间报工时贴在成品上的标签，弹出这一包：标签号、多少张、多重、现在在哪（库位 / 还没入库 / 已发货 / 次品区）。',
    '「谁的货」：客户、销售订单、加工订货单、交货日期、发货要求。点单号进订单或加工明细，点返回回到这一包。',
    '「这种成品做到哪了」：订单要多少，已发货、已入库、待入库、还没做各多少；次品单列，不算完成。',
    '下面一句话回答能不能发：订单填了整单齐套的，要这张订单的加工成品都入库了才说可以发；可分开发货的，已入库的可以先发。',
    '「哪个卷出的」：卷号、钢厂、材质、实厚、卡号；再列出这个卷出的全部包。客户反映质量问题时，从他手上那一包的标签查到同一卷的其他包在哪、发给了谁。',
    '「复制进度」把这张订单每种加工成品的进度整理成文字，粘贴到微信回复客户催单。',
    '这张订单有已入库可发的包时，底部有「发货清点」：按这张订单开始清点，这一包直接算进去。',
    '入口和扫原料是同一个；卷板对照页的搜索框右边也有扫码。'],
    cut:['成品包的数据是这个原型为了演示另外编的：PC 销售侧原型里没有生产报工数据。正式版来自车间报工贴标（下线）、仓库扫码入库（库位）、出库单（已发货），也就是车间 PDA 原型里「报工 · 贴标」和「入库」两步产生的记录。',
      '标签号的格式按车间 PDA 原型的来：生产加工单号-序号，二维码内容是「标签号|规格|重量|生产加工单」。',
      '齐不齐只看这张订单的加工成品；订单里的现货和非现货明细到没到，这里不判断。',
      '激光切割件：排程和车间原型都没覆盖激光，这里没有编它的成品包。']},
  chk:{t:'发货清点 · 先定订单',pc:'PC：没有对应的页面。PC 上订单只有「下推出库通知单」一个按钮，装车时装的对不对，系统里看不到。',how:[
    '三个入口：扫码页上方的「发货清点」；扫到一包成品后弹层底部的「发货清点」（这一包直接算进去）；订单详情里「加工成品 · 发货」卡片上的按钮。',
    '从扫码页进来还没定订单：扫这一车上任意一包，它是哪张订单的就清点哪张；也可以直接点订单。',
    '列表只列有成品已入库、可以发的订单，带发货要求和「已齐 / 部分入库」。']},
  chkrun:{t:'发货清点',pc:'PC：没有对应的页面。',how:[
    '对着一张销售订单清点。应发的是这张订单已入库的成品包；扫一包记一包，上面的数字和每种成品的包数跟着变。',
    '当场拦下、不计数的五种：别家的货（写明是谁的、哪张订单；规格和这张订单一样的特别提醒）、刚下线还没入库的、次品、已经发过的、不是成品或对不上的码。拦下的列在一起，提醒卸下来。',
    '同一包扫两次不重复计数。装错了卸下来的，在「已扫到」里点「移出」。',
    '「还没扫到」列出剩下的包和库位，漏了哪一包、去哪里找一目了然。',
    '进来先把能不能发说清楚：订单要求整单齐套但没齐的给警示；部分发货的写明还差什么；结算方式是款到发货的提醒确认货款。',
    '换订单只在一包都没扫时可以换。扫了之后退出会先问一句，避免扫到一半误退。',
    '点一包可以看它的详情（谁的货、哪个卷出的），看完回到清点。'],
    cut:['清点的范围只有加工成品（开平板、纵剪条）。订单里的现货、非现货明细不在这里清点，仍按出库通知单发。',
      '谁来清点：正式版多半是仓库发货员在装车时做，业务员陪客户自提或盯装车时也会用。放在销售手机上是因为这个原型是销售侧的，正式做时要定在哪一端、谁有权点完成。',
      '声音：拦下时原型只有震动和红色提示。装车现场吵，正式版要配不同的提示音。',
      '成品包数据是演示另编的，见「扫到成品」的说明。']},
  chkDone:{t:'完成清点',pc:'PC：没有对应的页面。',how:[
    '完成前再看一眼：装了多少包、标签重量合计多少；库里还有哪些包没扫到（是装不下还是漏了）；拦下的是不是都卸了。',
    '订单要求整单齐套、这一车又不是全部的：必须勾选「客户已同意先发」才能完成，勾选会记到订单的操作记录里。',
    '订单没审核通过的不能完成。'],
    cut:['确认后这些包在原型里直接记为已发货。正式版这一步应该生成或核对仓库的出库单，过磅重量也在那里录；原型没有出库单和过磅数据。']},
  chkres:{t:'清点完成',pc:'PC：没有对应的页面。',how:[
    '这一车装了哪些包、没装的、拦下的，都留在清点单上；订单的操作记录里同步留一条。',
    '「复制清点结果」整理成文字，粘贴到微信发给客户、司机或仓库：本车几包、多重、每种成品的标签号，订单还差什么没发。',
    '装完的包再被扫到，会显示已发货和清点单号；下一车清点时如果又扫到，会被当作「已经发过」拦下。']},
  filter:{t:'筛选弹层',pc:'PC：表格上方的一排下拉和输入框，加右上角三个勾选。',how:['字段和 PC 一样，改一项列表马上跟着变，底部按钮显示筛出多少条。','「重置」把搜索词、品类、常用标签一起清掉，和 PC 的「重置」一致。']},
  item:{t:'货品详情',pc:'PC：表格里的全部列；已锁的卷点行首箭头展开看锁定信息。',how:['PC 表格能显示的字段都在这里（含默认隐藏的理论件重、销售占用、预入在途、可用金额、供应商）。','已锁的卷 / 板直接带出加工订货单、锁定价、到期时间、排产占用条和将加工出的成品，可以跳去录明细。']},
  sort:{t:'排序',pc:'PC：点表头排序。',how:['给了价格、可用重量、库龄、规格几种常用排法。']},
  stockMore:{t:'更多',pc:'PC：表格右上角的「添加非现货」「按开平板需求配卷」「导出」。',how:['用得少的入口收在这里，不占列表的位置。']},
  cart:{t:'暂存清单',pc:'PC：右侧抽屉，上面客户信息，中间 13 列的明细表，底部合计和三个出口。',how:[
    '清单放在底部导航正中间，带条数角标，任何页面一步到。',
    '客户直接选；结算方式、交货、发货要求、备注收成一行摘要，点「修改」在弹层里改。信用额度条照常显示。',
    '一行明细一张卡片：类型、品名规格、来源，数量加减、重量、成交价和计价方式、金额。超可用、低于底价这类提示直接显示在卡片上。',
    '点卡片在弹层里改全部字段：数量、重量、计价方式、开单系数、计价数量、单价、折扣、金额、品名规格2。',
    '底部固定：应收合计 + 报价 / 合同 / 下单三个出口，和 PC 一致。'],
    cut:['表格里上下键换行、回车换格：手机上没有，改成弹层里逐项填。']},
  line:{t:'改一行明细',pc:'PC：明细表的一行，13 个格子。',how:['字段、联动和 PC 完全一样：改数量重算重量和金额，改金额反算单价，换计价方式按件重折算单价。','计价方式用一排按钮，一次点到；只有过磅才出现开单系数。','加工明细的数量、重量只读，给了「去加工明细」的入口。']},
  head:{t:'单据信息',pc:'PC：抽屉顶部 / 单据页的基本信息栏。',how:['客户以外的抬头字段放在这里，日常多数用默认值，不占清单首屏。']},
  batch:{t:'批量设置',pc:'PC：明细表上方的一条批量工具栏。',how:['四组操作和 PC 一样：全部改计价方式、吨价整体加减、统一折扣、恢复挂牌价。']},
  ns:{t:'添加非现货',pc:'PC：明细表下方展开的一条录入栏。',how:['把客户在微信里发的需求粘进来点「识别」，自动拆出品名、规格、材质、产地、数量、单价。','库存里有同规格的，重量按件重估、单价默认挂牌价。','添加后弹层不关，可以接着录下一条。']},
  docnew:{t:'新建销售合同 / 订单',pc:'PC：单据页，上面基本信息，中间明细表，底部合计和保存。',how:['就是清单那一页换了头和底：顶上是单据进度，底部是「预览」和「保存并提交审核」。','含非现货、低于底价、超信用额度的提示在保存按钮上方。','合同可以勾「同时生成销售订单并占用库存」。']},
  quote:{t:'发送报价',pc:'PC：大弹窗，左边选项，右边预览。',how:['选项在上、预览在下：客户、有效期、显示哪些内容、附言。','预览可以切「微信文字」和「报价单」。底部三个按钮：复制文字、导出图片、发给客户（微信）。','手机上发报价是最顺手的：在客户的微信对话里切过来，复制文字再切回去粘贴。']},
  quotev:{t:'报价记录详情',pc:'PC：同一个弹窗的查看状态。',how:['看当时发出去的内容和发送记录，可以再发一次，或者「转销售下单」按报价时的数量和价格带回清单。']},
  paper:{t:'打印预览',pc:'PC：弹窗里的 A4 纸面。',how:['纸面和 PC 是同一份，默认缩到屏幕宽度看全貌，点「原始大小」后左右滑着看。','底部多了「发微信」：手机上主要是把 PDF 转给客户，不是打印。']},
  lock:{t:'锁卷 · 加工订货',pc:'PC：上面 5 个统计，左边加工订货单列表，右边当前单的详情。',how:['左右两栏拆成两页：这一页是列表，点一张进详情。','筛选标签把「即将到期」「待录明细」排在前面，手机上最常做的是看哪张快到期、哪张还没给尺寸。','底部导航的角标 = 待录明细或 6 小时内到期的单数。','右上角「快速锁卷」跳到库存并筛出可锁的卷，直接进多选。']},
  job:{t:'加工订货单',pc:'PC：右栏详情，中间是十几列的加工明细表。',how:['从上到下：基本信息 → 来源卷和排产占用 → 加工明细 → 加一种成品 → 结算与发货 → 底部「加入清单」。手机上进这一页多半是来录尺寸的，所以明细排在前面；结算方式、加工费、发货要求锁卷时已经定了，放到后面。','多卷合并时点一下来源卷选中它，新加的明细排在这个卷上；「跨卷排板」填长度和张数自动分到各卷。','加成品：点定尺长度（上面标着这个卷还能开多少张），马上弹出这一条让你改张数。','追加锁卷、延期 24 小时、解锁释放收在右上角「更多」里。']},
  out:{t:'改一条加工明细',pc:'PC：加工明细表的一行。',how:['开平填长度和张数，纵剪填条宽和条数，激光填零件名、长、宽、件数、切割长度。','常用长度 / 条宽给了快捷按钮；「排满」按这个卷的余量算出最多能排多少。','单张理重、理重、耗卷、金额边填边算。']},
  jobMore:{t:'加工订货单 · 更多',pc:'PC：详情头部右边的一排按钮。',how:['追加锁卷、延期、解锁释放、配卷。生产进度在 PC 端的生产排程里，这里只给提示。']},
  lockform:{t:'快速锁卷',pc:'PC：弹窗，一张卷的表加一组表单。',how:['客户来电话要锁价时用，所以必填的排在最上面：锁定价、客户、锁定时长、加工方式。','结算方式、加工费、定金、发货要求、备注都有默认值，收在一行里，要改再展开。','多选几卷一起锁，合并成一张加工订货单。']},
  demand:{t:'按开平板需求配卷',pc:'PC：弹窗，上面需求表，下面配卷结果表。',how:['一种板一张小卡：材质、厚度、宽度只能选库存里有的，长度和张数自己填。','点「智能配卷」出结果：每种板由哪几卷开、各开多少张、哪些是新锁的，有缺口的标红。','规则和 PC 一样：先用这个客户已锁还有余量的卷，再用现货卷，库龄长的先出。']},
  map:{t:'卷板对照',pc:'PC：一张大表，按原料看 / 按成品看两种。',how:['按原料看：一个卷（板）一张卡，下面挂它加工出的成品。','按成品看：按客户分组，一种成品一张卡，下面列出来自哪几卷，点卷号跳到加工明细。','搜索和 PC 一样：卷号、卡号、客户、成品规格、加工单号、单据号。']},
  docs:{t:'销售单据',pc:'PC：一张表，上面切「合同 / 订单」和「报价记录」。',how:['一张单一张卡：单号、类型、状态、客户、日期、条数、重量、金额，带「含加工」「含非现货」「齐套」标记。','报价记录有效的那条「转销售下单」是主按钮。','清单里还有没开单的明细时，顶上有一条提示可以直接过去。']},
  docview:{t:'单据详情',pc:'PC：单据页，16 列的明细表。',how:['基本信息、发货要求、明细、合计、操作记录从上到下排。','明细一行压成三行：品名规格和金额；数量、重量、计价数量 × 成交价；来源和加工说明。','底部最多一个主按钮（审核 / 下推订单 / 下推出库通知单），其余在「更多」里。'],cut:['进排程后发货要求的锁定：排程在 PC 端，手机原型里读不到排程状态，只给了文字提醒。正式版两端读同一份。','订单有加工成品并且已经有成品包时，明细下面多一张「加工成品 · 发货」卡片：每种成品已发货、已入库、待入库、还没做各多少，能不能发，以及「发货清点」按钮。数字按演示用的成品包统计。']},
  docMore:{t:'单据 · 更多',pc:'PC：单据页头部的一排按钮。',how:['这张单当前能做的下推动作都在这里。']},
  notes:{t:'原型说明',pc:'',how:[]},
};
const MJG=[
  ['可用库存',[['stock','库存列表'],['filter','筛选'],['item','货品详情（已锁的卷）'],['multi','多选 · 快速锁卷'],['scan','扫码'],['scanhit','扫到一卷'],['scanmulti','连续扫 · 合并锁卷'],['scanmiss','扫到对不上的码'],['scanpack','扫到成品 · 开平板'],['scanpack2','扫到成品 · 纵剪条'],['scanpackbad','扫到成品 · 次品']]],
  ['发货清点',[['chk','先定订单'],['chkrun','清点中'],['chkstop','拦下别家的、次品、没入库的'],['chkkit','整单齐套但没齐'],['chkdone','完成前确认'],['chkres','清点完成'],['docpack','订单详情里的入口']]],
  ['暂存清单 · 开单',[['cart','暂存清单'],['line','改一行明细'],['ns','添加非现货'],['batch','批量设置'],['quote','发送报价'],['docnew','新建销售订单'],['papernew','合同打印预览']]],
  ['锁卷 · 加工订货',[['lock','加工订货列表'],['lockform','快速锁卷'],['job','开平单（两卷合并）'],['out','改一条加工明细'],['jobz','纵剪单'],['jobl','激光切割单'],['jobs','按原料结算的单'],['demand','按需求配卷']]],
  ['卷板对照',[['mapc','按原料看'],['mapp','按成品看']]],
  ['销售单据',[['docs','单据列表'],['docview','订单详情'],['paper','订单打印预览'],['quotes','报价记录'],['quotev','报价详情']]],
];
function mResetView(){
  state.qt=null;state.ld=null;state.dm=null;state.ns=null;state.docView=null;state.appendJob=null;state.sel.clear();
  M.sheet=null;M.paper=null;M.multi=false;M.jobOpen=false;M.ldMore=false;M.scan=null;M.chk=null;closeModal();
  if(MCHKS.length){MCHKS.length=0;MPACKS.length=0;mPackSeed();state.docs.forEach(d=>{d.log=(d.log||[]).filter(x=>!x.chk)})}      /* 目录跳转前，把上一次演示清点发掉的包放回去 */
  Object.assign(state.f,{kw:'',cat:'',sub:'',quick:''});
}
/* 目录跳转要用到清单时，清单是空的就放两条示例现货进去 */
function mDemoCart(){
  if(state.cart.length)return;
  addToCart(['261015-08','261022-03']);
  [20,6].forEach((n,i)=>{const l=state.cart[i];if(l){l.qty=Math.min(n,lineMax(l).pcs);calcLine(l)}});
  if(!state.ch.customer){state.ch.customer=CUSTOMERS[0].name;state.ch.settle=CUSTOMERS[0].settle}
}
function mJobJump(i){
  const j=state.jobs[i]; state.tab='lock'; state.lkFilter='all';
  if(!j||!jobLocks(j).length){toast('这张示例加工单已经被释放了，点左边「重置数据」恢复','warn');return null}
  state.activeJob=j.id;state.activeLock=null;M.jobOpen=true;return j;
}
/* 清点的示例订单：kit = 要求整单齐套的那张，sep = 另一张（有发过的、次品、没入库的） */
const mChkDemoDoc=k=>{const ds=mChkDocs();return ds.find(d=>(d.ship==='kit')===(k==='kit'))||ds[0]};
function mChkDemo(k,n){const d=mChkDemoDoc(k); state.tab='docs'; state.docView={mode:'view',no:d.no}; A.mChk({dataset:{no:d.no}}); mChkDue(d.no).slice(0,n).forEach(pk=>mChkGot(pk.no))}
const mDemoDoc=()=>state.docs.find(x=>x.ship==='kit')||state.docs[0];
const MJ={
  stock:()=>{state.tab='stock'},
  filter:()=>{state.tab='stock';M.sheet={k:'filter'}},
  item:()=>{state.tab='stock';M.sheet={k:'item',id:(STOCK.find(s=>lockOf(s.id))||STOCK[0]).id}},
  multi:()=>{state.tab='stock';state.f.quick='coil';M.multi=true;STOCK.filter(canLock).slice(0,2).forEach(c=>state.sel.add(c.id))},
  scan:()=>{A.mScan()},
  scanhit:()=>{A.mScan();mScanGot(mScanSims()[0][0])},
  scanmulti:()=>{A.mScan();M.scan.multi=true;const s=mScanSims();[s[0],s[1],s.find(x=>x[1]==='已锁的卷'),s[2]].filter(Boolean).forEach(x=>mScanGot(x[0]))},
  scanmiss:()=>{A.mScan();mScanGot('H26B9999999')},
  scanpack:()=>{A.mScan();mScanGot(mScanPackSims()[0][0])},
  scanpack2:()=>{A.mScan();mScanGot(mScanPackSims()[1][0])},
  scanpackbad:()=>{A.mScan();mScanGot(mScanPackSims().find(x=>x[1].includes('次品'))[0])},
  chk:()=>{A.mScan();A.mChk()},
  chkrun:()=>{mChkDemo('sep',2)},
  chkstop:()=>{mChkDemo('sep',2);const ck=M.chk,f=t=>mChkSims(ck).find(x=>x[1]===t);['别家的包','次品','还没入库的'].map(f).filter(Boolean).forEach(x=>mChkGot(x[0]))},
  chkkit:()=>{mChkDemo('kit',0)},
  chkdone:()=>{mChkDemo('kit',9);M.sheet={k:'chkDone'}},
  chkres:()=>{mChkDemo('sep',9);const ck=M.chk,o=mChkSims(ck).find(x=>x[1]==='别家的包');ck.ok.pop();o&&mChkGot(o[0]);A.mChkDone()},
  docpack:()=>{state.tab='docs';state.docView={mode:'view',no:mChkDemoDoc('sep').no};M.scroll.docview=9999},
  cart:()=>{mDemoCart();state.tab='cart'},
  line:()=>{mDemoCart();state.tab='cart';M.sheet={k:'line',id:state.cart[0].id}},
  ns:()=>{mDemoCart();state.tab='cart';state.ns=nsBlank({raw:'H型钢 400*200*8*13 Q355B 莱钢 20支 4150'});nsParse();nsAutoWt()},
  batch:()=>{mDemoCart();state.tab='cart';M.sheet={k:'batch'}},
  quote:()=>{mDemoCart();state.tab='cart';quoteOpen()},
  docnew:()=>{mDemoCart();M.from='cart';state.tab='docs';state.docView={mode:'new',type:'订单'}},
  papernew:()=>{mDemoCart();M.from='cart';state.tab='docs';state.docView={mode:'new',type:'合同'};M.paper={d:draftDoc('合同'),preview:true}},
  lock:()=>{state.tab='lock';state.lkFilter='all'},
  lockform:()=>{state.tab='stock';const c=STOCK.find(canLock);if(c)openLockModal([c.id])},
  job:()=>{mJobJump(0)},
  out:()=>{const j=mJobJump(0),p=j&&jobLocks(j).flatMap(l=>l.plates)[0];if(p)M.sheet={k:'out',id:p.id}},
  jobz:()=>{mJobJump(3)}, jobl:()=>{mJobJump(5)}, jobs:()=>{mJobJump(4)},
  demand:()=>{state.tab='lock';A.openDemand()},
  mapc:()=>{state.tab='map';state.mapView='coil';state.mapQ=''},
  mapp:()=>{state.tab='map';state.mapView='plate';state.mapQ=''},
  docs:()=>{state.tab='docs';state.docSeg='docs'},
  docview:()=>{state.tab='docs';state.docView={mode:'view',no:mDemoDoc().no}},
  paper:()=>{state.tab='docs';const d=mDemoDoc();state.docView={mode:'view',no:d.no};M.paper={d,preview:false}},
  quotes:()=>{state.tab='docs';state.docSeg='quotes'},
  quotev:()=>{state.tab='docs';state.docSeg='quotes';if(state.quotes[0])state.qt={mode:'view',no:state.quotes[0].no,view:'text'}},
};
const mJumpHTML=()=>MJG.map(([g,a])=>`<h5>${g}</h5><div class="dj">${a.map(([k,t])=>`<button data-act="mJump" data-k="${k}">${t}</button>`).join('')}</div>`).join('');
const mNoteHTML=k=>{const n=MN[k];if(!n||!n.how.length)return '';
  return `<div class="dn"><h4>${n.t}</h4>${n.pc?`<div class="pc">${n.pc}</div>`:''}<ul>${n.how.map(x=>`<li>${x}</li>`).join('')}</ul>${n.cut?`<h5>没有照搬的</h5><ul class="cut">${n.cut.map(x=>`<li>${x}</li>`).join('')}</ul>`:''}</div>`};
const MINTRO='规则和 PC 原型是同一份：可售判断、锁卷、配卷、计价方式、底价和信用提示、报价、合同 / 订单，都是 PC 那段代码在算，这里只换了界面。示例数据也和 PC 一样，刷新页面重置。';
function mDesk(){
  const el=$('#dright'); if(!el)return;
  const sk=state.ns?'ns':M.sheet&&M.sheet.k;
  el.innerHTML=`<h5>本页说明</h5>${sk&&sk!=='notes'?mNoteHTML(sk):''}${mNoteHTML(M.pg)}`;
}
MS.notes=()=>({title:'原型说明',body:`<div class="tip" style="margin-top:0">${MINTRO}</div><div id="mnotes">${mNoteHTML(M.pg)}</div><div class="sec"><b>页面目录</b><span>点了直接跳过去</span></div><div id="mjump">${mJumpHTML()}</div>`});
Object.assign(A,{
  mJump:el=>{mResetView();MJ[el.dataset.k]();render()},
  mReload:()=>{location.hash='';location.reload()},
});

/* ---------- 启动 ---------- */
mSeed(); mPackSeed();
$('#dleft').innerHTML=`<h1>销售工作台 · 移动端原型<small>可用库存 / 暂存清单开单 / 锁卷加工订货 / 卷板对照 / 销售单据</small></h1>
  <p>中间是手机界面，可以直接点。用手机打开这个页面就是全屏的。</p><p>${MINTRO}</p>
  <h5 style="margin-top:18px;color:var(--tx)">页面目录（点了直接跳到那一页）</h5>${mJumpHTML()}
  <div class="dlk"><a href="../web-inventory/index.html">打开 PC 原型</a><button data-act="mReload">重置数据</button></div>`;
{const k=location.hash.slice(1); if(MJ[k]){mResetView();MJ[k]()}}
render();
window.addEventListener('resize',()=>mPaperFit());

/* 手机的返回手势 / 返回键：先关对话框和弹层，再退一页，最后回到库存页；都没得退了才真的离开 */
function mBack(){
  if(!$('#modal').hidden){closeModal();render();return true}
  if(state.ns){A.nsClose();return true}
  if(M.sheet){M.sheet=null;render();return true}
  const b=$('#view .hd .hb[data-act]'); if(b){b.click();return true}
  if(M.multi){A.clearSel();return true}
  if(state.tab!=='stock'){state.tab='stock';render();return true}
  return false;
}
history.pushState({m:1},'');
window.addEventListener('popstate',()=>{if(mBack())history.pushState({m:1},'');else history.back()});
