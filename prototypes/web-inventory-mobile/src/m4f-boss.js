/* ============ 销售主管：过期了还没处理的 ============ */
/* 业务员过期了还没处理的事会抄送销售主管（规则见 m4e-remind.js）。这一页是主管点开抄送看到的：全部门抄送过、到现在还没处理的。
   原型登录的是业务员王磊，这一页换成主管的视角，是提醒页的另一种样子（M.todo.boss），所以点进单据再返回、定位到某一条都沿用提醒页那一套。
   · 王磊的几条从现有数据现算，和他自己提醒页里的是同一件事：他延期了、发完了、录了磅单，这里也跟着消失。
   · 其他业务员（张敏、陈浩）的几条是为了演示编的，不在数据里，点不进单据。都是前两天抄送的，所以今天的推送里没有它们。
   主管看哪些、能做什么，全是原型先定的，没有问过：只列抄送过的三类（锁卷到期、过了交货日没发完、清点了隔天没过磅）；能看单据、能催一下。 */
const mAt=s=>Date.parse(s+':00+08:00');
const MBX=[
  {k:'lock',who:'张敏',cust:'南京江宁重工设备有限公司',no:'JG261128-004',ex:mAt('2026-11-30T15:10'),more:['开平 · 1 卷 26.480 吨 · 明细录了，还没转订单']},
  {k:'wt',who:'张敏',cust:'常州天成钣金加工厂',no:'QD20261129-003',ct:mAt('2026-11-29T15:40'),more:['订单 XSDD20261127-002 · 4 项 · 清点重量 31.260 吨']},
  {k:'due',who:'陈浩',cust:'杭州恒力建设集团有限公司',no:'XSDD20261125-003',due:'2026-11-28',more:['开平板 8*1500*6000 还差 36 张没入库','订单要求整单齐套，没齐之前不发']},
];
const MBN0={'x:JG261128-004':[{t:mAt('2026-11-30T16:40'),to:'张敏'}]};          /* 演示：张敏那张锁卷昨天已经催过一次 */
function mBossReset(){Object.keys(MBN).forEach(k=>delete MBN[k]);Object.keys(MBN0).forEach(k=>{MBN[k]=MBN0[k].slice()})}
mBossReset();
/* 什么时候抄送给主管的：和推送的时间表是同一套。锁卷白天到期的当时，夜里到期的第二天早上；订单、过磅第二天早上 */
const mCcAt=x=>{
  if(x.k==='lock'){const d0=mDay0(x.ex), am=d0+MPUSHH*H, pm=d0+MOFFH*H; return x.ex<=am?am:x.ex<=pm?x.ex:am+D}
  return mDay0(x.k==='due'?Date.parse(x.due+'T12:00:00+08:00'):x.ct)+D+MPUSHH*H;
};
function mBossAll(t=now()){
  const d0=mDay0(t);
  const real=mTodoAll(t).filter(x=>x.k==='lock'?x.ex<=t:x.k==='due'?x.n<0:x.k==='wt'&&!x.hasW&&x.ct<d0).map(x=>({...x,who:MME,real:true,more:x.more.slice(0,x.k==='due'?3:1)}));
  const demo=MBX.map(x=>({...x,id:x.no,key:'x:'+x.no}));
  return [...real,...demo].map(x=>({...x,cc:mCcAt(x),ng:MBN[x.key]||[],
    why:x.k==='lock'?`锁卷已到期 ${mSpan(t-x.ex)}`:x.k==='due'?`交货已超期 ${-mDayDiff(x.due,t)} 天`:`清点完 ${mSpan(t-x.ct)}了，还没过磅`,
    when:x.k==='lock'?`${dtstr(x.ex)} 到期`:x.k==='due'?`交货日 ${x.due.slice(5)}`:`${dtstr(x.ct)} 清点`})).filter(x=>x.cc<=t).sort((a,b)=>a.cc-b.cc);
}
const MBSEE={lock:['看加工单','job'],due:['看订单','doc'],wt:['看清点单','chk']};
function mBossCard(x){
  const [tn,tc]=MTK[x.k], n=x.ng.length, see=MBSEE[x.k];
  return `<div class="td bad ${M.todo.hl===x.key?'hl':''}" data-key="${x.key}">
    <div class="r1"><span class="chip ${tc}">${tn}</span><b>${esc(cshort(x.cust))}</b><code>${x.no}</code></div>
    <div class="r2"><b>${x.why}</b><span>${x.when}</span></div>
    <div class="r3">${x.more.map(t=>`<p>${esc(t)}</p>`).join('')}<p class="cc">${mDayT(x.cc)} 抄送给你${n?` · 催过 ${n} 次，最近一次${mDaySp(x.ng[n-1].t)}`:''}</p></div>
    <div class="r4"><span class="mu">${x.who}</span><button class="btn sm" data-act="mBossSee" data-go="${see[1]}" data-id="${x.id}" data-real="${x.real?1:''}">${see[0]}</button><button class="btn sm pri" data-act="mBossNudge" data-key="${x.key}">${n?'再催一下':'催一下'}</button></div></div>`;
}
function mBossPage(){
  mPushSync(); const all=mBossAll(), f=M.todo.f, cnt=k=>all.filter(x=>k==='all'||x.k===k).length, list=all.filter(x=>f==='all'||x.k===f);
  const who=[...new Set(list.map(x=>x.who))].map(w=>[w,list.filter(x=>x.who===w)]).sort((a,b)=>b[1].length-a[1].length), np=new Set(all.map(x=>x.who)).size;
  const pill=(k,t)=>`<button class="pill ${f===k?'on':''} ${k!=='all'&&!cnt(k)?'z':''}" data-act="mTodoF" data-k="${k}">${t} ${cnt(k)}</button>`;
  return {key:'boss',after:mTodoAfter,html:mHd('过期了还没处理的',{back:'mTodoBack',sub:`${MDEPT} · ${all.length?`${all.length} 件，${np} 个人`:'现在没有'}`})
    +`<main class="bd" id="pgBody">
      <div class="tip role" style="margin-top:0">这一页是销售主管（${MBOSS}）看到的。原型登录的是业务员${MME}，这里换成主管的视角，用来确认主管收到抄送后看什么、能做什么。</div>
      <div class="pills" style="margin-top:10px">${pill('all','全部')}${['lock','due','wt'].map(k=>pill(k,MTK[k][0])).join('')}</div>
      ${who.map(([w,l])=>`<div class="sec tds"><b>${w}</b><span>${l.length} 件</span></div>${l.map(mBossCard).join('')}`).join('')}
      ${list.length?'':`<div class="empty">${IC.bell}${f==='all'?'现在没有过期了还没处理的事':`没有「${MTK[f][0]}」这一类`}</div>`}
      <div class="tip">这里列的是抄送过、到现在还没处理的：锁卷到期了没延期也没转订单、订单过了交货日还没发完、清点了到第二天还没过磅。业务员办了，那一条自己消失。报价过期不抄送，不在这里。</div>
    </main>`};
}
Object.assign(A,{
  /* 进主管的页面。从企业微信示意页进来的，返回时回到示意页；业务员自己的提醒页先收着，返回时还在 */
  mBoss:el=>{
    const key=el&&el.dataset&&el.dataset.key||'', cur=M.todo, prev=cur&&cur.boss?cur.prev:cur, wx=!!M.wx||!!(cur&&cur.boss&&cur.wx);
    M.todo={boss:true,f:'all',hl:'',hlDone:false,sig:null,away:false,back:{tab:state.tab,docView:state.docView,jobOpen:M.jobOpen,activeJob:state.activeJob},prev:prev||null,wx};
    M.wx=null;M.sheet=null;M.scroll.boss=0;
    if(key){if(mBossAll().some(x=>x.key===key))M.todo.hl=key;else toast('这件事已经办了，这里没有这一条了','',4000)}
    render()},
  mBossSee:el=>{
    if(!el.dataset.real)return toast(`这一条是为了演示编的，没有单据可以看。${MME}的几条可以点进去`,'',4000);
    A.mTodoDo(el)},
  /* 催一下：给业务员推一条企业微信消息。业务员设了「今天不提醒」的，主管催了就重新出现 */
  mBossNudge:el=>{
    const x=mBossAll().find(y=>y.key===el.dataset.key); if(!x)return render();
    const t=now(); (MBN[x.key]=MBN[x.key]||[]).push({t,to:x.who,title:`${MBOSS}催你处理`,line:x.real?mPushLine(x,t):''});
    if(x.real)delete MTD.mute[x.key];
    mPushSync();render();toast(`已在企业微信里催${x.who}${x.real?'，他点开消息会定位到这件事':''}`,'ok',4000)},
});
/* 目录里看主管页面用的演示数据：让王磊也有三件过期没处理的。一张加工订货改成今天 09:20 到期，一张订单的交货日改成昨天，刚清点的那一车改成昨天下午清点的。离开时改回去 */
function mBossDemo(){
  if(Object.keys(MPDEMO).length||MPUNDO.length)return;
  const d0=mDay0(now()), j=actJobs().filter(x=>mMine(x)&&jobPhase(x)!=='ordered'&&jobExpire(x)-now()>24*H).sort((a,b)=>jobExpire(a)-jobExpire(b))[0];
  if(j)jobLocks(j).forEach(l=>{if(phase(l)!=='ordered'){MPDEMO[l.id]=l.expireAt;l.expireAt=d0+9*H+20*6e4}});
  const d=state.docs.find(x=>x.no==='XSDD20261130-002'); if(d){const v=d.dueDate;d.dueDate=dstr(now()-D);MPUNDO.push(()=>{d.dueDate=v})}
  const r=MCHKS.filter(x=>!x.void&&!x.w).pop(); if(r){const v=r.t;r.t=d0-D+15.5*H;MPUNDO.push(()=>{r.t=v})}
}
