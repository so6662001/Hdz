/* ============ 销售主管：过期了还没处理的 ============ */
/* 业务员过期了还没处理的事会抄送销售主管（规则见 m4e-remind.js）。这一页是主管的提醒页，是提醒页的另一种样子（M.todo.boss），
   所以点进单据再返回、定位到某一条都沿用提醒页那一套。原型登录的是业务员王磊，这一页换成主管的视角。
   已确认的规则（2026-12-30）：
   · 主管自己也有单：铃铛里分「我的」和「部门」两个页签。
   · 「部门」只列过期了还没处理的三类：锁卷到期了没延期也没转订单、订单过了交货日还没发完、清点了到第二天还没过磅。
   · 主管能看单据、催办，能代为延期或解锁释放锁卷；订单发货和过磅不代办。
   · 主管能把一条「先放着」：选一个原因、定一个日期，到那天还没办再回到列表里。
   · 工作日早上 8:30 给主管推一条汇总：全部门还有几件没处理、分别是谁的（在 m4e-remind.js 的 mPushMorning 里）。休息日不推汇总，只推新抄送的。
   · 代为延期从主管点的那一刻起算 24 小时（过期的锁卷，业务员自己延也是这么算；规则在 PC 原型的 extendJob 里）。主管延期不受 72 小时的限制。
   · 先放着的原因：固定的几个加「其他」。一次最长放 7 天，到日子还没办可以再放，不限次数，记着放过几次。
   · 主管的铃铛：「我的」加「部门」，先放着的不算。
   · 请你延期的（2026-12-30 定做；固定延 24 小时、不延之后可以再请、不延时不能顺手释放已确认，不延的原因清单、晚上也推 2026-12-31 确认，其余细则是原型先定的）：业务员自己延不了的锁卷（从锁定算起再延就超过 72 小时）可以请主管延期。
     还没到期的列在「部门」页签最上面，算进「部门」的数和铃铛；主管可以延期 24 小时（不受 72 小时限制）或者不延（要给原因），结果推给业务员。
     主管还没处理就到期了的，不再单列，申请写在过期的那一条上，在「代为处理」里办。
   · 主管不在（2026-12-30 定做，三条细则 12-31 确认）：页签上面一行可以设「我不在」，选哪天回来。规则写在 m4e-remind.js 开头。
     不在期间过期了还没处理的也抄送给代批人（2026-12-31 定做，细则同一天确认）：代批人的页面多一段，能看单据、催办、代为延期或释放锁卷，不能先放着。
   · 代批人（2026-12-30 定做；代批人是主管的上一级、2 小时和 1 小时这两个数、转了之后主管照样能批、代批人批完告诉主管，已确认）：主管 2 小时没处理，或者离到期不到 1 小时，申请同时转给代批人（赵总监）。代批人的页面是这一页的另一种样子（M.todo.dep），
     只有「转给你的延期申请」一段，能做的和主管一样：延期 24 小时，或者不延并给原因。谁先批算谁的；代批人批的，除了告诉业务员，另外告诉主管一声。
     锁卷到期之后不再归代批人，并到主管这边过期的那一条里。
   数据：王磊的几条从现有数据现算，和他自己提醒页里的是同一件事，办了这里也跟着消失。
   其他业务员（张敏、陈浩）的几条和「我的」里的两条是为了演示编的，不在数据里，点不进单据。 */
const mAt=s=>Date.parse(s+':00+08:00');
const MBX0=[
  {k:'lock',who:'张敏',cust:'南京江宁重工设备有限公司',no:'JG261128-004',ex:mAt('2026-11-30T15:10'),qty:'1 卷 26.480 吨',more:['开平 · 1 卷 26.480 吨 · 明细录了，还没转订单']},
  {k:'wt',who:'张敏',cust:'常州天成钣金加工厂',no:'QD20261129-003',ct:mAt('2026-11-29T15:40'),more:['订单 XSDD20261127-002 · 4 项 · 清点重量 31.260 吨']},
  {k:'due',who:'张敏',cust:'无锡鑫达金属制品有限公司',no:'XSDD20261126-002',due:'2026-11-29',more:['纵剪条 2.0×400×C 还差 12 卷没入库']},
  {k:'due',who:'陈浩',cust:'杭州恒力建设集团有限公司',no:'XSDD20261125-003',due:'2026-11-28',more:['开平板 8*1500*6000 还差 36 张没入库','订单要求整单齐套，没齐之前不发']},
  {k:'due',who:'陈浩',cust:'上海宏钢机械制造有限公司',no:'XSDD20261124-006',due:'2026-11-27',more:['非现货 H型钢 300*300*10*15 20 支还没到货']},
];
const MBN0={'x:JG261128-004':[{t:mAt('2026-11-30T16:40'),to:'张敏'}]};          /* 演示：张敏那张锁卷昨天已经催过一次 */
const MBH0={'x:XSDD20261126-002':{t:mAt('2026-11-30T09:05'),reason:'等车间做完',note:'',until:'2026-12-04'},          /* 演示：一条还放着 */
  'x:XSDD20261124-006':{t:mAt('2026-11-28T09:10'),reason:'等非现货到货',note:'',until:'2026-12-01'}};                   /* 演示：一条放到今天，到日子了还没办 */
const MBHN0={'x:XSDD20261126-002':1,'x:XSDD20261124-006':1}, MBHMAX=7;       /* 每一条放过几次；一次最长放几天 */
const MBX=[], MBLOG=[], MBHN={};      /* MBLOG：主管今天代为处理、先放着的记录；代批人批的也记在这里（by:'dep'） */
const mIsDep=()=>!!(M.todo&&M.todo.dep), mBy=()=>mIsDep()?MDEP:MBOSS;
/* 主管不在的那段时间，过期了还没处理的也归代批人看。和主管「部门」里是同一批，主管先放着的不算 */
const mDepOver=(t=now())=>mBossAway(t)?mBossAll(t).filter(x=>!x.held):[];
/* 现在这个人能办的过期的事：主管是全部，代批人只有主管不在时才有 */
const mBossOpen=()=>mIsDep()?mDepOver():mBossAll();
const MBHR={lock:['客户确认还要，等他下单','业务员请假，回来再办'],due:['客户同意晚几天交货','等车间做完','等非现货到货'],wt:['磅单还没拿回来','地磅在修']};
function mBossReset(){
  const cp=(dst,src)=>{Object.keys(dst).forEach(k=>delete dst[k]);Object.keys(src).forEach(k=>{dst[k]=Array.isArray(src[k])?src[k].slice():typeof src[k]==='object'?{...src[k]}:src[k]})};
  MBA=null;cp(MBN,MBN0);cp(MBH,MBH0);cp(MBHN,MBHN0);MBX.splice(0,MBX.length,...MBX0.map(x=>({...x})));MBLOG.length=0;MBP.length=0;Object.keys(MBQ).forEach(k=>delete MBQ[k]);
}
mBossReset();
/* 什么时候抄送给主管的：和推送的时间表是同一套。锁卷白天到期的当时，夜里到期的第二天早上；订单、过磅第二天早上 */
const mCcAt=x=>{
  if(x.k==='lock'){const d0=mDay0(x.ex), am=d0+MPUSHH*H, pm=d0+MOFFH*H; return x.ex<=am?am:x.ex<=pm?x.ex:am+D}
  return mDay0(x.k==='due'?Date.parse(x.due+'T12:00:00+08:00'):x.ct)+D+MPUSHH*H;
};
const mBossWhy=h=>h.reason==='其他'?h.note:h.reason+(h.note?`（${h.note}）`:'');
const mDateW=d=>`${d.slice(5)}（周${MWKN[mWk(Date.parse(d+'T12:00:00+08:00'))]}）`;
/* 全部门抄送过、到 t 这一刻还没处理的。held：主管先放着、还没到日子的；back：放到的日子到了还没办，回到列表里 */
function mBossAll(t=now()){
  const d0=mDay0(t), td=dstr(t);
  const real=mTodoAll(t).filter(x=>x.k==='lock'?x.ex<=t:x.k==='due'?x.n<0:x.k==='wt'&&!x.hasW&&x.ct<d0)
    .map(x=>({...x,who:MME,real:true,more:x.more.slice(0,x.k==='due'?3:1),qty:x.k==='lock'?x.more[0].split(' · ')[1]:''}));
  const demo=MBX.filter(x=>x.k!=='lock'||x.ex<=t).map(x=>({...x,id:x.no,key:'x:'+x.no}));
  return [...real,...demo].map(x=>{const h=MBH[x.key], hv=h&&h.t<=t; return {...x,cc:mCcAt(x),ng:(MBN[x.key]||[]).filter(n=>n.t<=t),hn:MBHN[x.key]||0,held:hv&&td<h.until?h:null,back:hv&&td>=h.until?h:null,
    why:x.k==='lock'?`锁卷已到期 ${mSpan(t-x.ex)}`:x.k==='due'?`交货已超期 ${-mDayDiff(x.due,t)} 天`:`清点完 ${mSpan(t-x.ct)}了，还没过磅`,
    when:x.k==='lock'?`${dtstr(x.ex)} 到期`:x.k==='due'?`交货日 ${x.due.slice(5)}`:`${dtstr(x.ct)} 清点`}}).filter(x=>x.cc<=t).sort((a,b)=>a.cc-b.cc);
}
/* 请你延期的：业务员发了申请、主管还没处理、锁卷还没到期的。到期了的在 mBossAll 里，申请写在那一条上 */
function mBossAsks(t=now()){
  return actJobs().filter(j=>mMine(j)&&jobExpire(j)>t&&(q=>q&&!q.no)(mAsk(j,t))).map(j=>{
    const ls=jobLocks(j).filter(l=>phase(l)!=='ordered'), w=ls.reduce((s,l)=>s+srcWt(l),0), ex=jobExpire(j), ph=jobPhase(j);
    const q=mAsk(j,t);
    return {k:'lock',id:j.id,key:'lock:'+j.id,who:j.salesman||MME,real:true,cust:j.customer,no:j.no,ex,q,da:mAskDepAt(q),dep:mAskDep(q,t),hrs:mLockedH(j,t),locked:jobLockedAt(j),qty:`${ls.length} ${srcU(ls[0])} ${f3(w)} 吨`,
      more:`${j.type==='激光'?'激光切割':j.type} · ${ls.length} ${srcU(ls[0])} ${f3(w)} 吨 · ${ph==='empty'?'还没录加工明细':'明细录了，还没转订单'}`}}).sort((a,b)=>a.ex-b.ex);
}
function mBossAskCard(x){
  const t=now(), dp=mIsDep();
  return `<div class="td ${x.ex-t<MTDU*H?'bad':'warn'} ${M.todo.hl===x.key?'hl':''}" data-key="${x.key}">
    <div class="r1"><span class="chip lock">锁卷</span><b>${esc(cshort(x.cust))||'未指定客户'}</b><code>${x.no}</code></div>
    <div class="r2"><b>${x.who}请${dp?MBOSS:'你'}延期</b><span>${dtstr(x.ex)} 到期 · <span data-exp="${x.ex}">${remainText(x.ex)}</span></span></div>
    <div class="r3"><p>${esc(x.more)}</p><p>${dtstr(x.locked)} 锁的，到现在 ${x.hrs} 小时。再延就超过 ${LOCKMAXH} 小时，${x.who}自己延不了</p>
      <p class="ng">原因：${esc(mAskWhy(x.q))}</p><p class="cc">${dp?`${mDayT(x.q.t)} 请${MBOSS}延期 · ${mDayT(x.da)} 转给你（${mAskDepWhy(x.q)}）`:x.q.away?`${mDayT(x.q.t)} 请你延期 · 你不在，${x.da>x.q.t?`${mDayT(x.da)} 转给了`:'直接发给了'}${MDEP}，你也可以批`:`${mDayT(x.q.t)} 请你延期${x.dep?` · ${mDayT(x.da)} 已转给${MDEP}，你们谁批都行`:x.da<x.ex?` · ${mDayT(x.da)} 还没处理，转给${MDEP}代批`:''}`}</p></div>
    <div class="r4"><a class="mu" data-act="mSheet" data-k="bossAskNo" data-id="${x.key}">不延</a><button class="btn sm" data-act="mBossSee" data-go="job" data-id="${x.id}" data-real="1">看加工单</button><button class="btn sm pri" data-act="mBossAskOk" data-key="${x.key}">延期 24 小时</button></div></div>`;
}
/* 「我的」：主管自己的单。原型里李主管名下没有单据，这两条是编的，只为了看页签 */
const mBossMine=()=>{const q=mAt('2026-12-02T09:00');return [
  {k:'quote',cust:'无锡鑫达金属制品有限公司',no:'BJ20261130-005',why:`报价${remainText(q).replace('剩 ','还剩 ')}`,when:`有效到 ${dtstr(q)}`,more:['2 条明细 · ¥64,380.00 · 11-30 09:00 发给客户','客户还没下单，过期后价格要重新确认'],acts:['看报价','转下单']},
  {k:'due',cust:'上海宏钢机械制造有限公司',no:'XSDD20261129-003',why:mDueWord(mDayDiff('2026-12-03')),st:'还没齐',when:'交货日 12-03',more:['开平板 4.0×1500×6000 还差 60 张没入库（60 张待入库）'],acts:['复制进度','看订单']}]};
const MBSEE={lock:['看加工单','job'],due:['看订单','doc'],wt:['看清点单','chk']};
function mBossCard(x){
  const [tn,tc]=MTK[x.k], n=x.ng.length, see=MBSEE[x.k], dp=mIsDep(), aw=dp&&mBossAway();
  return `<div class="td bad ${M.todo.hl===x.key?'hl':''}" data-key="${x.key}">
    <div class="r1"><span class="chip ${tc}">${tn}</span><b>${esc(cshort(x.cust))}</b><code>${x.no}</code></div>
    <div class="r2"><b>${x.why}</b><span>${x.when}</span></div>
    <div class="r3">${x.more.map(t=>`<p>${esc(t)}</p>`).join('')}${x.back?`<p class="ng">之前先放着（${esc(mBossWhy(x.back))}），放到 ${x.back.until.slice(5)}，到日子了还没办${x.hn>1?`（放过 ${x.hn} 次）`:''}</p>`:''}${x.ask&&!x.ask.no?`<p class="ng">${x.who}${mDaySp(x.ask.t)} 请${dp?MBOSS:'你'}延期：${esc(mAskWhy(x.ask))}${mAskDepAt(x.ask)<x.ex?`。${mDayT(mAskDepAt(x.ask))} 转给过${dp?'你':MDEP}，也没处理`:''}</p>`:''}
      <p class="cc">${aw?`${mDayT(Math.max(x.cc,aw.t))} 抄送给你（${MBOSS}不在）`:`${mDayT(x.cc)} 抄送给你`}${n?` · 催过 ${n} 次，最近一次${mDaySp(x.ng[n-1].t)}`:''}</p></div>
    <div class="r4">${dp?'<i class="mu"></i>':`<a class="mu" data-act="mSheet" data-k="bossHold" data-id="${x.key}">${x.back?'再放一次':'先放着'}</a>`}${x.k==='lock'?`<button class="btn sm" data-act="mSheet" data-k="bossAct" data-id="${x.key}">代为处理</button>`:''}<button class="btn sm" data-act="mBossSee" data-go="${see[1]}" data-id="${x.id}" data-real="${x.real?1:''}">${see[0]}</button><button class="btn sm pri" data-act="mBossNudge" data-key="${x.key}">${n?'再催一下':'催一下'}</button></div></div>`;
}
const mBossMineCard=x=>{const [tn,tc]=MTK[x.k];return `<div class="td warn"><div class="r1"><span class="chip ${tc}">${tn}</span><b>${esc(cshort(x.cust))}</b><code>${x.no}</code></div>
  <div class="r2"><b>${x.why}</b>${x.st?`<span class="chip warn">${x.st}</span>`:''}<span>${x.when}</span></div><div class="r3">${x.more.map(t=>`<p>${esc(t)}</p>`).join('')}</div>
  <div class="r4"><a class="mu" data-act="mBossDemoTip">今天不提醒</a>${x.acts.map((t,i,a)=>`<button class="btn sm ${i===a.length-1?'pri':''}" data-act="mBossDemoTip">${t}</button>`).join('')}</div></div>`};
function mBossPage(){
  if(mIsDep())return mDepPage();
  mPushSync(); const aw=mBossAway(), log=MBLOG.filter(l=>!l.by), dlog=MBLOG.filter(l=>l.by), all=mBossAll(), open=all.filter(x=>!x.held), held=all.filter(x=>x.held), mine=mBossMine(), tab=M.todo.bt||'dept', asks=mBossAsks(), nd=open.length+asks.length, nb=mine.length+nd;
  const f=M.todo.f, cnt=k=>open.filter(x=>k==='all'||x.k===k).length, list=open.filter(x=>f==='all'||x.k===f);
  const who=[...new Set(list.map(x=>x.who))].map(w=>[w,list.filter(x=>x.who===w)]).sort((a,b)=>b[1].length-a[1].length), np=new Set(open.map(x=>x.who)).size;
  const pill=(k,t)=>`<button class="pill ${f===k?'on':''} ${k!=='all'&&!cnt(k)?'z':''}" data-act="mTodoF" data-k="${k}">${t} ${cnt(k)}</button>`;
  const dept=`${asks.length&&(f==='all'||f==='lock')?`<div class="sec tds"><b>请你延期的</b><span>${asks.length} 件 · 还没到期，业务员自己延不了</span></div>${asks.map(mBossAskCard).join('')}`:''}
      <div class="sec tds"><b class="badc">过期了还没处理的</b><span>${open.length?`${open.length} 件，${np} 个人`:'现在没有'}</span></div>
      <div class="pills">${pill('all','全部')}${['lock','due','wt'].map(k=>pill(k,MTK[k][0])).join('')}</div>
      ${who.map(([w,l])=>`<div class="sec tds bw"><b>${w}</b><span>${l.length} 件</span></div>${l.map(mBossCard).join('')}`).join('')}
      ${list.length?'':`<div class="empty">${IC.bell}${f==='all'?'现在没有过期了还没处理的事':`没有「${MTK[f][0]}」这一类`}</div>`}
      ${held.length?`<div class="sec tds"><b>先放着的</b><span>${held.length} 件 · 到日子还没办，回到上面</span></div>${held.map(x=>`<div class="bh" data-key="${x.key}"><div><b>${x.who} · ${esc(cshort(x.cust))}<code>${x.no}</code></b>
        <p>${x.why} · ${esc(mBossWhy(x.held))} · 放到 ${mDateW(x.held.until)}${x.hn>1?` · 第 ${x.hn} 次`:''}</p></div><a class="lnk" data-act="mBossUnhold" data-key="${x.key}">不放了</a></div>`).join('')}`:''}
      ${mBossLog('今天你处理过的',log)}${mBossLog(`${MDEP}替你处理的`,dlog)}
      <div class="tip">这里列的是抄送过、到现在还没处理的：锁卷到期了没延期也没转订单、订单过了交货日还没发完、清点了到第二天还没过磅。业务员办了，那一条自己消失。报价过期不抄送，不在这里。<br>请你延期的：锁卷从锁定算起再延期就超过 ${LOCKMAXH} 小时，业务员自己延不了，才会来请你。你还没处理就到期了的，并到过期的那一条里。<br>你 ${MDEPH} 小时没处理，或者离到期不到 ${MDEPL} 小时，申请同时转给代批人${MDEP}，你们谁批都行；他批了会在企业微信里告诉你。出差、请假的时候可以在上面设「我不在」，申请直接发给他；你突然联系不上、没来得及设的时候，他也可以替你设，设的时候会告诉你。</div>`;
  const my=`<div class="tip" style="margin-top:10px">主管自己也带客户，这里是他自己的单，和业务员的提醒页一样。原型里${MBOSS}名下没有单据，下面两条是为了演示编的，点不进去。</div>
      <div class="sec tds"><b>快到了</b><span>${mTodoRule()}</span></div>${mine.map(mBossMineCard).join('')}`;
  return {key:'boss',after:mTodoAfter,html:mHd('提醒',{back:'mTodoBack',sub:`${MBOSS} · ${MDEPT}主管`})
    +`<main class="bd" id="pgBody">
      <div class="tip role" style="margin-top:0">这一页是销售主管（${MBOSS}）看到的提醒。原型登录的是业务员${MME}，这里换成主管的视角。</div>
      <div class="bbl"><span>${IC.bell}${nb?`<i class="bdg ${open.length?'':'am'}">${nb}</i>`:''}</span><p>主管的铃铛上是 <b>${nb}</b>：我的 ${mine.length} + 部门 ${nd}${asks.length?`（过期的 ${open.length} + 请你延期的 ${asks.length}）`:''}${held.length?`。先放着的 ${held.length} 件不算`:''}</p></div>
      ${aw?`<div class="baw on"><p><b>${aw.by?`${aw.by}${mDaySp(aw.t)} 替你设了「我不在」`:'你设了「我不在」'}</b>，${mDateW(aw.back)} 回来。这段时间业务员的延期申请直接发给代批人${MDEP}，不再推给你。</p><button class="btn sm" data-act="mBossBack">我回来了</button></div>`
        :`<div class="baw"><p>出差、请假的时候可以设「我不在」：这段时间业务员的延期申请直接发给代批人${MDEP}。</p><button class="btn sm" data-act="mSheet" data-k="bossAway">设「我不在」</button></div>`}
      <div class="seg2 bseg"><button class="${tab==='mine'?'on':''}" data-act="mBossTab" data-v="mine">我的 ${mine.length}</button><button class="${tab==='dept'?'on':''}" data-act="mBossTab" data-v="dept">部门 ${nd}</button></div>
      ${tab==='mine'?my:dept}
    </main>`};
}
const mBossLog=(t,l)=>l.length?`<div class="sec tds"><b>${t}</b><span>${l.length} 条</span></div><div class="blg">${l.map(x=>`<p><code>${dtstr(x.t).slice(6)}</code>${esc(x.text)}</p>`).join('')}</div>`:'';
/* 代批人的页面：只有转给他的延期申请。主管没处理、还没到期的才在这里 */
function mDepPage(){
  mPushSync(); const asks=mBossAsks().filter(x=>x.dep), aw=mBossAway(), over=mDepOver(), nh=aw?mBossAll().length-over.length:0;
  const who=[...new Set(over.map(x=>x.who))].map(w=>[w,over.filter(x=>x.who===w)]).sort((a,b)=>b[1].length-a[1].length);
  return {key:'dep',after:mTodoAfter,html:mHd('提醒',{back:'mTodoBack',sub:`${MDEP} · 代批人`})
    +`<main class="bd" id="pgBody">
      <div class="tip role" style="margin-top:0">这一页是代批人（${MDEP}）看到的。原型登录的是业务员${MME}，这里换成代批人的视角。只画了转给他的延期申请，他自己别的提醒没有画。</div>
      ${aw?`<div class="baw on"><p><b>${aw.by?`你${mDaySp(aw.t)} 替${MBOSS}设了「我不在」`:`${MBOSS}不在`}</b>，${mDateW(aw.back)} 回来。这段时间${MDEPT}业务员请他延期的申请直接发给你，过期了还没处理的事也抄送给你。</p>${aw.by?'<button class="btn sm" data-act="mBossBack">取消</button>':''}</div>`
        :`<div class="baw"><p>${MBOSS}突然联系不上的时候，可以替他设「我不在」：这段时间的延期申请直接发给你，过期了还没处理的事也抄送给你。</p><button class="btn sm" data-act="mSheet" data-k="bossAway">替他设</button></div>`}
      <div class="bbl"><span>${IC.bell}${asks.length+over.length?`<i class="bdg">${asks.length+over.length}</i>`:''}</span><p>转给你的延期申请 <b>${asks.length}</b> 件，${aw?`过期了还没处理的 <b>${over.length}</b> 件，都`:''}算进代批人的铃铛</p></div>
      <div class="sec tds"><b>转给你的延期申请</b><span>${asks.length?`${asks.length} 件 · ${MBOSS}还没处理，你们谁批都行`:'现在没有'}</span></div>
      ${asks.map(mBossAskCard).join('')||`<div class="empty">${IC.bell}现在没有转给你的延期申请</div>`}
      ${aw?`<div class="sec tds"><b class="badc">过期了还没处理的</b><span>${over.length?`${over.length} 件，${who.length} 个人 · ${MBOSS}不在，也抄送给你`:'现在没有'}</span></div>
        ${who.map(([w,l])=>`<div class="sec tds bw"><b>${w}</b><span>${l.length} 件</span></div>${l.map(mBossCard).join('')}`).join('')}
        ${nh?`<div class="tdm">${MBOSS}先放着的 ${nh} 件不在这里</div>`:''}`:''}
      ${mBossLog('今天你处理过的',MBLOG.filter(l=>l.by))}
      <div class="tip">什么时候转给你：业务员请${MBOSS}延期锁卷，发出 ${MDEPH} 小时他还没处理，或者离到期不到 ${MDEPL} 小时；${MBOSS}设了「我不在」的那段时间，申请直接发给你。转过来之后你和${MBOSS}谁批都行，先批的算数。<br>你能做的和他一样：延期 24 小时（在原到期时间上加，不受 ${LOCKMAXH} 小时限制），或者不延（要给原因）。批完在企业微信里告诉业务员，也告诉${MBOSS}。<br>锁卷到期了还没人处理的，平时不再归你：照常抄送给${MBOSS}，由他催办、代为延期或释放。<br>${MBOSS}不在的那段时间，全部门过了期还没办的事（锁卷到期、订单过了交货日、清点了没过磅）也抄送给你：你可以看单据、催办、代为延期或释放锁卷；「先放着」只有${MBOSS}能办。<br>${MBOSS}突然联系不上、自己没来得及设的时候，你可以在上面替他设「我不在」。设的时候会在企业微信里告诉他；他随时可以点「我回来了」，你也可以取消。<br>${MBOSS}点了「我回来了」，你在企业微信里收到一条。</div>
    </main>`};
}
/* 代为处理：只有锁卷。订单发货和过磅不代办 */
MS.bossAct=s=>{
  const x=mBossOpen().find(y=>y.key===s.id&&!y.held&&y.k==='lock'), dp=mIsDep(); if(!x)return null;
  return {title:'代为处理 · 锁卷',body:`<div class="bsm"><b>${x.who} · ${esc(cshort(x.cust))}<code>${x.no}</code></b><p>${x.why} · ${x.qty}</p>${x.ask&&!x.ask.no?`<p class="mu">${x.who}${mDaySp(x.ask.t)} 请${dp?MBOSS:'你'}延期：${esc(mAskWhy(x.ask))}</p>`:''}</div>
    <button class="opt" data-act="mBossExt" data-key="${x.key}"><span>延期 24 小时<small>客户还要。从现在算起再留 24 小时，新的到期时间 ${dtstr(now()+24*H)}${x.real&&!canExtend(jobById(x.id))?`。这张单从锁定算起已经超过 ${LOCKMAXH} 小时，${x.who}自己延不了，${dp?`要你或${MBOSS}来延`:'只有你能延'}`:''}</small></span></button>
    <button class="opt danger" data-act="mBossRel" data-key="${x.key}"><span>解锁释放<small>客户不要了，或者一直联系不上。锁的 ${x.qty} 放回可用库存，别人可以卖；已录的加工明细一并删除</small></span></button>
    ${x.ask&&!x.ask.no&&!dp?`<button class="opt" data-act="mSheet" data-k="bossAskNo" data-id="${x.key}"><span>不延，先不动<small>告诉${x.who}为什么不延。锁卷还是过期没处理，留在这一页里</small></span></button>`:''}
    <div class="tip">办完会在企业微信里告诉${x.who}${dp?`，也告诉${MBOSS}一声`:''}，这一页底部也记一笔。订单发货和过磅不代办，只能催。</div>`};
};
/* 先放着：选原因、定日期。M.sheet 上记着选到哪了 */
MS.bossHold=s=>{
  const x=!mIsDep()&&mBossAll().find(y=>y.key===s.id&&!y.held); if(!x)return null;             /* 先放着只有主管能办 */
  if(!s.until)s.until=dstr(now()+D);
  const mx=dstr(now()+MBHMAX*D);
  const rs=[...MBHR[x.k],'其他'], dp=[['明天',1],['后天',2],['3 天后',3],['一周后',7]];
  return {title:x.back?'再放一次':'先放着',body:`<div class="bsm"><b>${x.who} · ${esc(cshort(x.cust))}<code>${x.no}</code></b><p>${x.why}</p>${x.back?`<p class="mu">之前放过 ${x.hn} 次。上一次：${esc(mBossWhy(x.back))}，放到 ${x.back.until.slice(5)}</p>`:''}</div>
    <div class="sec"><b>为什么先放着</b><span>必选</span></div>
    <div class="cwr">${rs.map(r=>`<button class="${s.reason===r?'on':''}" data-act="mBossHR" data-v="${r}">${r}</button>`).join('')}</div>
    <input class="in" id="bhNote" autocomplete="off" placeholder="${s.reason==='其他'?'写一下原因':'备注（选填）'}" value="${esc(s.note||'')}">
    <div class="sec"><b>放到哪天</b><span>最长 ${MBHMAX} 天，最晚 ${mDateW(mx)}</span></div>
    <div class="cwr">${dp.map(([t,n])=>`<button class="${s.until===dstr(now()+n*D)?'on':''}" data-act="mBossHD" data-n="${n}">${t}</button>`).join('')}</div>
    <input class="in" type="date" id="bhDate" min="${dstr(now()+D)}" max="${mx}" value="${s.until}">
    <div class="tip">放着的这几天，这一条收到页面底部，铃铛和每天早上的部门汇总里不算它。到那天还没办，回到列表里，可以再放。${x.who}那边照常提醒${x.real?'，他的提醒页里会写着你先放着了':''}。</div>`,
    foot:`<button class="btn" data-act="mClose">取消</button><button class="btn pri blk" data-act="mBossHoldOk">${x.back?'再放一次':'先放着'}</button>`};
};
/* 我不在：选哪天回来。这段时间延期申请直接发给代批人 */
MS.bossAway=s=>{
  if(!M.todo||!M.todo.boss||mBossAway())return null;
  if(!s.back)s.back=dstr(now()+D);
  const mx=dstr(now()+MBAMAX*D), dp=[['明天',1],['后天',2],['3 天后',3],['一周后',7]], n=mBossAsks().filter(x=>!x.dep).length, by=mIsDep(), nb=mBossAll().filter(x=>!x.held).length;
  return {title:by?`替${MBOSS}设「我不在」`:'设「我不在」',body:`<div class="sec" style="margin-top:0"><b>哪天回来</b><span>最长 ${MBAMAX} 天，最晚 ${mDateW(mx)}</span></div>
    <div class="cwr">${dp.map(([t,d])=>`<button class="${s.back===dstr(now()+d*D)?'on':''}" data-act="mBossAwayD" data-n="${d}">${t}</button>`).join('')}</div>
    <input class="in" type="date" id="baDate" min="${dstr(now()+D)}" max="${mx}" value="${s.back}">
    <div class="tip">${by?`${MBOSS}突然联系不上、自己没来得及设的时候用。从现在到 ${mDateW(s.back)} 之前：<br>· 业务员请${MBOSS}延期的申请直接发给你，不再在企业微信里推给他。${n?`现在还没处理的 ${n} 件马上转给你。`:''}<br>· 你批完还是会告诉他一声；他打开页面也还能自己批。<br>· 过期了还没处理的事也抄送给你，你可以催办、代为延期或释放锁卷；照常也抄送给他。${nb?`部门现在有 ${nb} 件过期了还没处理的，设了之后你马上看得到。`:''}<br>到 ${mDateW(s.back)} 自动结束；${MBOSS}随时可以点「我回来了」，你也可以取消。设的时候会在企业微信里告诉${MBOSS}；他点「我回来了」的时候也会告诉你。`:`从现在到 ${mDateW(s.back)} 之前：<br>· 业务员请你延期的申请直接发给代批人${MDEP}，不再在企业微信里推给你。${n?`现在还没处理的 ${n} 件马上转给他。`:''}<br>· 他批完还是会告诉你一声；你打开这一页也还能自己批。<br>· 过期了还没处理的事也抄送给他，他可以催办、代为延期或释放锁卷；照常也抄送给你，「先放着」还是只有你能办。${(nb=>nb?`部门现在有 ${nb} 件过期了还没处理的，设了之后他马上看得到。`:'')(mBossAll().filter(x=>!x.held).length)}<br>到 ${mDateW(s.back)} 自动结束，也可以提前点「我回来了」。设的时候、提前回来的时候都会在企业微信里告诉${MDEP}。`}</div>`,
    foot:`<button class="btn" data-act="mClose">取消</button><button class="btn pri blk" data-act="mBossAwayOk">设为不在</button>`};
};
/* 设为不在：记下来，告诉代批人；这一刻还没处理、还没转的申请马上转过去。返回转了几件。by：代批人替主管设的时候传他的名字，这时候告诉的是主管 */
function mBossAwaySet(back,t=now(),by=''){
  MBA={t,back,by}; let n=0;
  Object.keys(MBQ).forEach(k=>{const q=MBQ[k];if(q&&!q.no&&t<q.ex&&mAskDepAt(q)>t){q.da=t;q.away=true;n++}});
  const nb=mBossAll(t).filter(x=>!x.held).length;
  if(by){
    MBP.push({t,to:MBOSS,fyi:true,key:'',title:`${by}替你设了「我不在」，${mDateW(back)} 回来`,line:`这段时间${MDEPT}业务员的延期申请直接发给他${n?`，还没处理的 ${n} 件已经转给他`:''}；过期了还没处理的事也抄送给他。你回来了，打开点「我回来了」就结束`});
    MBLOG.push({t,by:'dep',text:`替${MBOSS}设了「我不在」，${mDateW(back)} 回来${n?`；还没处理的 ${n} 件延期申请转给了${MDEP}`:''}`});
    return n;
  }
  MBP.push({t,to:MDEP,away:true,title:`${MBOSS}不在，${mDateW(back)} 回来`,line:`这段时间${MDEPT}业务员的延期申请直接发给你${n?`。现在还没处理的 ${n} 件已经转给你`:''}。过期了还没处理的事也抄送给你${nb?`，部门现在有 ${nb} 件`:''}`});
  MBLOG.push({t,text:`设了「我不在」，${mDateW(back)} 回来${n?`；还没处理的 ${n} 件延期申请转给了${MDEP}`:''}`});
  return n;
}
/* 不延：要给原因，告诉业务员。锁卷照旧：没到期的到期了照常抄送，已经过期的留在列表里 */
const mBossAskX=key=>mIsDep()?mBossAsks().find(y=>y.key===key&&y.dep):mBossAsks().find(y=>y.key===key)||mBossAll().find(y=>y.key===key&&y.ask&&!y.ask.no&&(y.q=y.ask));
MS.bossAskNo=s=>{
  const x=mBossAskX(s.id); if(!x)return null; const rs=[...MBQN,'其他'], exp=x.ex<=now();
  return {title:'不延',body:`<div class="bsm"><b>${x.who} · ${esc(cshort(x.cust))}<code>${x.no}</code></b><p class="mu">${dtstr(x.ex)} 到期${exp?'（已到期）':`（${remainText(x.ex)}）`} · ${x.qty}</p><p class="mu">${x.who}的原因：${esc(mAskWhy(x.q))}</p></div>
    <div class="sec"><b>为什么不延</b><span>必选，会告诉${x.who}</span></div>
    <div class="cwr">${rs.map(r=>`<button class="${s.reason===r?'on':''}" data-act="mAskR" data-v="${r}">${r}</button>`).join('')}</div>
    <input class="in" id="bqNote" autocomplete="off" placeholder="${s.reason==='其他'?'写一下原因':'备注（选填）'}" value="${esc(s.note||'')}">
    <div class="tip">${exp?`锁卷已经到期，货还占着。不延的话它留在「过期了还没处理的」里，可以催${x.who}，也可以代为解锁释放。`:mIsDep()?`不延的话，锁卷到 ${dtstr(x.ex)} 到期。到期了货不会自动放回去，会照常抄送给${MBOSS}，由他催办或代为解锁释放。你不延，${MBOSS}那边这一条也跟着了结，企业微信里会告诉他。`:`不延的话，锁卷到 ${dtstr(x.ex)} 到期。到期了货不会自动放回去，会照常抄送给你，那时可以催${x.who}，也可以代为解锁释放。`}${x.who}可以再请一次。</div>`,
    foot:`<button class="btn" data-act="mClose">取消</button><button class="btn pri blk" data-act="mBossAskNo">不延，告诉${x.who}</button>`};
};
window.addEventListener('input',e=>{const s=M.sheet;if(s&&s.k==='bossHold'&&e.target.id==='bhNote')s.note=e.target.value},true);
window.addEventListener('change',e=>{const s=M.sheet;if(s&&s.k==='bossHold'&&e.target.id==='bhDate'){s.until=e.target.value;mRenderSheet()}
  if(s&&s.k==='bossAway'&&e.target.id==='baDate'){s.back=e.target.value;mRenderSheet()}},true);
/* 主管办完一件事：记一笔，告诉业务员 */
/* 代批人办完：除了告诉业务员，另外告诉主管一声（fyi：[标题, 内容]） */
function mBossDone(x,text,title,line,fyi){
  const t=now(), dp=mIsDep(); MBLOG.push({t,text,by:dp?'dep':''}); MBP.push({t,to:x.who,key:x.key,title,line}); delete MBH[x.key];
  if(dp&&fyi)MBP.push({t,to:MBOSS,fyi:true,key:x.key,title:fyi[0],line:fyi[1]});
  M.sheet=null; mPushSync(); render(); toast(`${text}。已在企业微信里告诉${x.who}${dp&&fyi?`和${MBOSS}`:''}`,'ok',4500);
}
Object.assign(A,{
  /* 进主管的页面。从企业微信示意页进来的，返回时回到示意页；业务员自己的提醒页先收着，返回时还在 */
  mBoss:el=>{
    const ds=el&&el.dataset||{}, key=ds.key||'', dep=ds.to==='dep', cur=M.todo, prev=cur&&cur.boss?cur.prev:cur, wx=!!M.wx||!!(cur&&cur.boss&&cur.wx);
    M.todo={boss:true,dep,bt:'dept',f:'all',hl:'',hlDone:false,sig:null,away:false,back:{tab:state.tab,docView:state.docView,jobOpen:M.jobOpen,activeJob:state.activeJob},prev:prev||null,wx};
    M.wx=null;M.sheet=null;M.scroll.boss=0;M.scroll.dep=0;
    if(key){const x=dep?mBossAsks().find(y=>y.key===key&&y.dep)||mDepOver().find(y=>y.key===key):mBossAll().find(y=>y.key===key)||mBossAsks().find(y=>y.key===key);
      if(x&&!x.held)M.todo.hl=key;else toast(x?'这一条你先放着了，在页面底部':dep?'这件事已经办了，或者锁卷已经到期，这里没有这一条了':'这件事已经办了，这里没有这一条了','',4000)}
    render()},
  mBossTab:el=>{M.todo.bt=el.dataset.v;M.todo.hl='';M.scroll.boss=0;render()},
  mBossDemoTip:()=>toast(`「我的」里这两条是为了演示编的，点不进去。${MBOSS}自己的单和业务员的提醒页是一样的`,'',4000),
  mBossSee:el=>{
    if(!el.dataset.real)return toast(`这一条是为了演示编的，没有单据可以看。${MME}的几条可以点进去`,'',4000);
    A.mTodoDo(el)},
  /* 催一下：给业务员推一条企业微信消息。业务员设了「今天不提醒」的，主管催了就重新出现 */
  mBossNudge:el=>{
    const x=mBossOpen().find(y=>y.key===el.dataset.key); if(!x)return render();
    const t=now(), by=mBy(); (MBN[x.key]=MBN[x.key]||[]).push({t,to:x.who,by:mIsDep()?by:''}); MBP.push({t,to:x.who,key:x.key,title:`${by}催你处理`,line:x.real?mPushLine(x,t):''});
    if(mIsDep())MBLOG.push({t,text:`催了${x.who}：${x.no}`,by:'dep'});
    if(x.real)delete MTD.mute[x.key];
    mPushSync();render();toast(`已在企业微信里催${x.who}${x.real?'，他点开消息会定位到这件事':''}`,'ok',4000)},
  /* 代为延期：到这一页的锁卷都是已经到期的，从主管点的那一刻起再留 24 小时（已确认，业务员自己延已经到期的也一样）。主管延期不受 72 小时的限制 */
  mBossExt:el=>{
    const x=mBossOpen().find(y=>y.key===el.dataset.key); if(!x)return render();
    const t=now(), ex=t+24*H, ln=`${cshort(x.cust)} ${x.no}：新的到期时间${mDaySp(ex,t)}`;
    if(x.real)extendJob(jobById(x.id),t);
    else MBX.find(y=>y.no===x.no).ex=ex;
    mBossDone(x,`替${x.who}把 ${x.no} 延期到 ${dtstr(ex)}`,`${mBy()}替你把锁卷延期了`,ln,[`${MDEP}替你处理了${x.who}的锁卷`,`代为延期 24 小时。${ln}`])},
  /* 同意延期：没到期的在原到期时间上加 24 小时，不受 72 小时的限制 */
  mBossAskOk:el=>{
    const dp=mIsDep(), x=mBossAsks().find(y=>y.key===el.dataset.key&&(!dp||y.dep)); if(!x)return render();
    const j=jobById(x.id), ex=extendTo(x.ex), by=dp?MDEP:MBOSS;
    confirmBox('延期 24 小时',`同意${x.who}的申请，把加工单 <b>${x.no}</b>（${x.qty}）延期到 <b>${dtstr(ex)}</b> 吗？<br>延完从锁定算起一共 ${Math.round((ex-x.locked)/H)} 小时。`,()=>{
      const t=now(); mAskEnd(x.key,t); extendJob(j,t); delete MBQ[x.key]; closeModal();
      const ln=`${cshort(x.cust)} ${x.no}：新的到期时间${mDaySp(jobExpire(j),t)}`;
      mBossDone(x,`同意${x.who}延期：${x.no} 延到 ${dtstr(jobExpire(j))}`,`${mByN(by)}同意延期了`,ln,[`${MDEP}替你批了${x.who}的延期申请`,`同意延期。${ln}`])},'同意延期')},
  mBossAskNo:()=>{
    const s=M.sheet, x=mBossAskX(s.id); if(!x)return A.mClose();
    if(!s.reason)return toast('选一个原因','warn');
    const note=(s.note||'').trim(); if(s.reason==='其他'&&!note)return toast('选了「其他」，写一下原因','warn');
    const t=now(), by=mIsDep()?MDEP:MBOSS; mAskEnd(x.key,t);
    const no=MBQ[x.key].no={t,reason:s.reason,note,by}, hd=MBH[x.key], ln=`${cshort(x.cust)} ${x.no}：${mAskWhy(no)}。锁卷${mDaySp(x.ex,t)} ${x.ex<=t?'已到期':'到期'}`; delete MTD.mute[x.key];
    mBossDone(x,`没同意${x.who}延期 ${x.no}（${mAskWhy(no)}）`,`${mByN(by)}没同意延期`,ln,[`${MDEP}替你批了${x.who}的延期申请`,`没同意延期。${ln}`]);
    if(hd)MBH[x.key]=hd},
  mBossRel:el=>{
    const x=mBossOpen().find(y=>y.key===el.dataset.key); if(!x)return render();
    const j=x.real&&jobById(x.id), ln=`${cshort(x.cust)} ${x.no}：锁的 ${x.qty} 已放回可用库存`;
    if(j&&(j.feeDoc||jobLocks(j).some(l=>l.docNo||l.plates.some(p=>p.docNo))))return toast(`这张加工单已有明细转成订单，不能直接解锁，让${x.who}处理`,'warn',4000);
    M.sheet=null;mRenderSheet();
    confirmBox('解锁释放',`确定释放${x.who}的加工单 <b>${x.no}</b> 锁的 ${x.qty}吗？释放后货放回可用库存，别人可以卖；已录的加工明细一并删除。`,()=>{
      if(j){jobLocks(j).forEach(releaseLock);state.cart=state.cart.filter(c=>c.jobId!==j.id)}else MBX.splice(MBX.findIndex(y=>y.no===x.no),1);
      closeModal();mBossDone(x,`释放了${x.who}的 ${x.no}（${x.qty}）`,`${mBy()}释放了你的锁卷`,ln,[`${MDEP}替你处理了${x.who}的锁卷`,`解锁释放。${ln}`])},'确认释放','danger')},
  mBossAwayD:el=>{M.sheet.back=dstr(now()+el.dataset.n*D);mRenderSheet()},
  mBossAwayOk:()=>{
    const s=M.sheet, b=s.back||'';
    if(!/^\d{4}-\d\d-\d\d$/.test(b)||b<=dstr(now()))return toast('回来的日期要选明天或以后','warn');
    if(b>dstr(now()+MBAMAX*D))return toast(`一次最长设 ${MBAMAX} 天，最晚选 ${mDateW(dstr(now()+MBAMAX*D))}`,'warn',4000);
    const dp=mIsDep(), n=mBossAwaySet(b,now(),dp?MDEP:''); M.sheet=null; mPushSync(); render();
    toast(dp?`已替${MBOSS}设为不在，${mDateW(b)} 回来。已在企业微信里告诉他${n?`，还没处理的 ${n} 件申请转给了你`:''}`:`已设为不在，${mDateW(b)} 回来。已在企业微信里告诉${MDEP}${n?`，还没处理的 ${n} 件申请转给了他`:''}`,'ok',4500)},
  /* 我回来了：提前结束，告诉代批人一声（2026-12-31 确认）。已经发给代批人的申请不收回，两个人谁批都行。代批人替主管设的，代批人自己也可以取消，取消时告诉主管 */
  mBossBack:()=>{
    const aw=mBossAway(), dp=mIsDep(), t=now(); if(!aw||dp&&!aw.by)return render();
    MBA=null;
    if(dp){MBLOG.push({t,by:'dep',text:`取消了替${MBOSS}设的「我不在」`});MBP.push({t,to:MBOSS,fyi:true,key:'',title:`${MDEP}取消了替你设的「我不在」`,line:`之后${MDEPT}业务员的延期申请照常先发给你。已经发给他的不收回，你们谁批都行`})}
    else{MBLOG.push({t,text:'提前回来了，「我不在」结束'});MBP.push({t,to:MDEP,away:true,title:`${MBOSS}回来了`,line:`「我不在」结束了。之后${MDEPT}业务员的延期申请照常先发给他，过期了还没处理的事不再抄送给你。已经转给你的申请不收回，你们谁批都行`})}
    mPushSync();render();toast(dp?`已取消，之后的延期申请照常先发给${MBOSS}。已在企业微信里告诉他`:`「我不在」结束了。之后的延期申请照常先发给你，已在企业微信里告诉${MDEP}`,'ok',4000)},
  mBossHR:el=>{const s=M.sheet;s.reason=el.dataset.v;mRenderSheet()},
  mBossHD:el=>{const s=M.sheet;s.until=dstr(now()+el.dataset.n*D);mRenderSheet()},
  mBossHoldOk:()=>{
    const s=M.sheet, x=mBossAll().find(y=>y.key===s.id); if(!x)return A.mClose();
    if(!s.reason)return toast('选一个原因','warn');
    if(s.reason==='其他'&&!(s.note||'').trim())return toast('选了「其他」，写一下原因','warn');
    if(!/^\d{4}-\d\d-\d\d$/.test(s.until||'')||s.until<=dstr(now()))return toast('日期要选明天或以后','warn');
    if(s.until>dstr(now()+MBHMAX*D))return toast(`一次最长放 ${MBHMAX} 天，最晚选 ${mDateW(dstr(now()+MBHMAX*D))}。到日子还没办可以再放`,'warn',4000);
    const h={t:now(),reason:s.reason,note:(s.note||'').trim(),until:s.until}, n=MBHN[x.key]=(MBHN[x.key]||0)+1; MBH[x.key]=h;
    MBLOG.push({t:h.t,text:`${x.who}的 ${x.no} ${n>1?`再放一次（第 ${n} 次，`:'先放着（'}${mBossWhy(h)}），放到 ${s.until.slice(5)}`});
    M.sheet=null;M.todo.hl='';render();toast(`${n>1?'再放一次':'先放着'}，放到 ${mDateW(s.until)}。到那天还没办，回到列表里`,'ok',4500)},
  /* 不放了：当作这一次没放过 */
  mBossUnhold:el=>{const k=el.dataset.key;delete MBH[k];if(MBHN[k]>1)MBHN[k]--;else delete MBHN[k];render()},
});
/* 目录里看主管页面用的演示数据：让王磊也有三件过期没处理的。一张加工订货改成今天 09:20 到期，一张订单的交货日改成昨天，刚清点的那一车改成昨天下午清点的。离开时改回去 */
function mBossDemo(){
  if(Object.keys(MPDEMO).length||MPUNDO.length)return;
  const d0=mDay0(now()), j=actJobs().filter(x=>mMine(x)&&jobPhase(x)!=='ordered'&&jobExpire(x)-now()>24*H).sort((a,b)=>jobExpire(a)-jobExpire(b))[0];
  if(j)jobLocks(j).forEach(l=>{if(phase(l)!=='ordered'){MPDEMO[l.id]=l.expireAt;l.expireAt=d0+9*H+20*6e4}});
  const d=state.docs.find(x=>x.no==='XSDD20261130-002'); if(d){const v=d.dueDate;d.dueDate=dstr(now()-D);MPUNDO.push(()=>{d.dueDate=v})}
  const r=MCHKS.filter(x=>!x.void&&!x.w).pop();
  if(r){const t0=r.t, n0=r.no, t1=d0-D+15.5*H, n1=n0.replace(/^QD\d{8}/,'QD'+dstr(t1).replace(/-/g,'')), dc=state.docs.find(x=>x.no===r.doc);   /* 清点单号里带日期，跟着改成昨天的 */
    const mv=(a,b,t)=>{r.no=b;r.t=t;mDocPacks(r.doc).forEach(k=>{if(k.outNo===a){k.outNo=b;k.outT=t}});dc&&dc.log.forEach(g=>{if(g.chk&&g.text.includes(a)){g.text=g.text.replace(a,b);g.t=t}})};
    mv(n0,n1,t1);MPUNDO.push(()=>mv(n1,n0,t0))}
}
