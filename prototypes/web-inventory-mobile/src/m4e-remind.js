/* ============ 提醒：到期和催办 ============ */
/* 四类：锁卷快到期、报价快过期（和刚过期还没成交的）、订单快到交货日还没发完、清点了还没过磅。
   全部从现有数据现算：事情办了（延期、下单、发完货、录了磅单），那一条自己消失，没有「已读」。
   已确认的规则（2026-12-29）：锁卷到期前 24 小时、报价到期前 1 天并在过期后再跟 3 天、交货日前 2 天开始提醒；只提醒业务员自己的单；
   这几个数公司统一定，业务员只能看；推到企业微信，每天早上推一次汇总，变成「今天要办」的当时再推一次。
   还是原型先定的：剩 6 小时算「今天要办」、清点后 2 小时没过磅算「今天要办」、早上 8:30 推汇总。
   原型发不了企业微信消息：推送只做了「会收到什么」的示意页，消息内容是按同一套规则生成的。 */
Object.assign(IC,{bell:'<svg viewBox="0 0 16 16"><path d="M8 1.5A4.5 4.5 0 003.5 6v2.6L2 11v1h12v-1l-1.5-2.4V6A4.5 4.5 0 008 1.5zM6.4 13a1.6 1.6 0 003.2 0z"/></svg>'});
const MME='王磊';                                        /* 当前登录的业务员：PC 原型右上角写死的就是他 */
const MTD0={lock:24,quote:1,due:2};                      /* 锁卷到期前（小时）、报价到期前（天）、交货日前（天） */
const MTD={...MTD0,mute:{}};                             /* mute：今天不再提醒的 */
const MTDQ=3, MTDW=2, MTDU=6;                            /* 报价过期后再跟 3 天；清点后 2 小时没过磅算紧急；锁卷、报价剩 6 小时内算紧急（和 PC「即将到期」一致） */
const MTK={lock:['锁卷','lock'],quote:['报价','pri'],due:['交货','ns'],wt:['过磅','ok']};
const MPUSHH=8.5, MPUSHT='8:30';                         /* 每天早上几点推汇总：原型先定的 */
const mDaySp=(ts,ref)=>{const d=mDayT(ts,ref);return (/^\d/.test(d)?' ':'')+d};
const mMine=x=>(x.salesman||MME)===MME;
const mDayDiff=(ds,t=now())=>Math.round((Date.parse(ds)-Date.parse(dstr(t)))/D);
/* 推送里的时间写成「今天 14:00」这种，不写「还剩多久」：消息可能过几个小时才看到 */
const mDayT=(ts,ref=now())=>{const n=mDayDiff(dstr(ts),ref), s=dtstr(ts);return (n===0?'今天':n===1?'明天':n===-1?'昨天':s.slice(0,5))+' '+s.slice(6)};
const mDueWord=n=>n<0?`已超期 ${-n} 天`:n===0?'今天交货':n===1?'明天交货':n===2?'后天交货':`${n} 天后交货`;
const mSpan=ms=>{const h=Math.floor(ms/H);return h>=24?`${Math.floor(h/24)} 天${h%24?` ${h%24} 小时`:''}`:h?`${h} 小时`:`${Math.max(1,Math.floor(ms/6e4))} 分钟`};
/* 这张订单还没发出去的：加工成品没发完的、现货没发完的、非现货（原型里没有到货数据，一律算没到） */
function mDocLeft(d){
  const outs=mDocOuts(d.no).filter(([l,p])=>{const g=mPackProg(l,p);return g.out<g.need}), spot=mSpotDue(d), ns=mNsLines(d);
  return {n:outs.length+spot.length+ns.length,outs,spot,ns};
}
function mTodoAll(t=now()){
  const a=[];
  actJobs().filter(j=>mMine(j)&&jobPhase(j)!=='ordered').forEach(j=>{
    const ex=jobExpire(j), left=ex-t; if(!ex||left>=MTD.lock*H)return;
    const ph=jobPhase(j), ls=jobLocks(j).filter(l=>phase(l)!=='ordered'), w=ls.reduce((s,l)=>s+srcWt(l),0);
    a.push({k:'lock',id:j.id,lv:left<MTDU*H?'bad':'warn',at:left,cust:j.customer,no:j.no,urgAt:ex-MTDU*H,pt:`锁卷还有 ${MTDU} 小时到期`,
      pl:ref=>`锁卷${left<=0?'已到期':mDaySp(ex,ref)+' 到期'}，${ph==='empty'?'还没录明细':'还没转订单'}`,
      why:left<=0?'锁卷已到期':`锁卷${remainText(ex).replace('剩 ','还剩 ')}`,when:`${dtstr(ex)} 到期`,
      more:[`${j.type==='激光'?'激光切割':j.type} · ${ls.length} ${srcU(ls[0])} ${f3(w)} 吨 · ${ph==='empty'?'还没录加工明细':'明细录了，还没转订单'}`,'到期还没转订单，锁的货自动放回可用库存，别人就能卖'],
      acts:[['延期 24 小时','ext'],[ph==='empty'?'录明细':'去下单','job']]});
  });
  state.quotes.filter(q=>!q.link&&mMine(q)).forEach(q=>{
    const left=q.validTo-t; if(left>=MTD.quote*D||left<=-MTDQ*D)return;
    const exp=left<=0, last=q.sends&&q.sends[q.sends.length-1], sum=`${q.lines.length} 条明细 · ¥${fmt(q.totals.final)}${last?` · ${dtstr(last.t)} 发给客户`:' · 还没发给客户'}`;
    a.push({k:'quote',id:q.no,lv:!exp&&left<MTDU*H?'bad':'warn',at:exp?MTD.quote*D-left:left,cust:q.customer,no:q.no,urgAt:exp?null:q.validTo-MTDU*H,pt:`报价还有 ${MTDU} 小时过期`,
      pl:ref=>`报价有效到${mDaySp(q.validTo,ref)}，${exp?'已过期，':''}客户还没下单`,
      why:exp?`报价已过期 ${mSpan(-left)}`:`报价${remainText(q.validTo).replace('剩 ','还剩 ')}`,when:`有效到 ${dtstr(q.validTo)}`,
      more:[sum,exp?'客户还没下单。还要接着谈，先和客户重新确认价格':'客户还没下单，过期后价格要重新确认'],
      acts:[['转下单','qorder'],['看报价','quote']]});
  });
  state.docs.filter(d=>d.type==='订单'&&d.dueDate&&mMine(d)).forEach(d=>{
    const lf=mDocLeft(d), n=mDayDiff(d.dueDate,t); if(!lf.n||n>MTD.due)return;
    const gap=mChkGap(d), wait=d.status!=='已审核', due=mChkDue(d.no).length, sp=mSpotDue(d).length, packs=mDocPacks(d.no).length;
    const can=[due&&`成品 ${due} 包`,sp&&`现货 ${sp} 条`].filter(Boolean).join('、');
    const more=[wait&&'订单还没审核，审核后才能安排发货',...gap.slice(0,2),gap.length>2&&`还有 ${gap.length-2} 项没齐`,
      wait?'':!gap.length?(can&&`货都在库：${can}还没发`):d.ship==='kit'?'订单要求整单齐套，没齐之前不发':can&&`在库的${can}可以先发${d.ship?'':'，要不要先发和客户确认'}`].filter(Boolean);
    a.push({k:'due',id:d.no,lv:n<=0?'bad':'warn',at:n*D,cust:d.customer,no:d.no,st:gap.length?'还没齐':wait?'待审核':'待发货',urgAt:null,
      pl:()=>`${mDueWord(n)}（${d.dueDate.slice(5)}），${gap.length?'还没齐':wait?'还没审核':'货都在库还没发'}`,
      why:mDueWord(n),when:`交货日 ${d.dueDate.slice(5)}`,more,
      acts:gap.length||wait?[packs&&['复制进度','copy'],['看订单','doc']].filter(Boolean):[['看订单','doc'],['发货清点','chkgo']]});
  });
  MCHKS.filter(r=>!r.void).forEach(r=>{
    const d=state.docs.find(x=>x.no===r.doc); if(d&&!mMine(d))return;
    const n=r.packs.length+r.spot.length, base={k:'wt',id:r.no,cust:r.customer,no:r.no,when:`${dtstr(r.t)} 清点`,urgAt:r.w?null:r.t+MTDW*H,pt:`清点完 ${MTDW} 小时了，还没过磅`,
      pl:ref=>`${mDayT(r.t,ref)} 清点，${r.w?'按磅计价的货还没单独过磅，结算重量待补':'还没过磅'}`,acts:[['看清点单','chk'],[r.w?'补录':'录磅单','wt']]};
    if(!r.w){const age=t-r.t;
      a.push({...base,lv:age>MTDW*H?'bad':'warn',at:-age,why:age>MTDW*H?`清点完 ${mSpan(age)}了，还没过磅`:'清点了，还没过磅',
        more:[`订单 ${r.doc} · ${n} 项 · 清点重量 ${f3(r.wt)} 吨`,'磅单没录：多装、少装发现不了，按磅计价的货也定不了结算重量']})}
    else{const c=mWtCalc(r,r.w.v); if(!c.p.mixed||c.bNet!=null)return;
      a.push({...base,lv:'warn',at:r.w.t-t,why:'结算重量待补',
        more:[`订单 ${r.doc} · 整车磅重 ${f3(c.net)} 吨已录`,`按磅计价的货（${c.p.names.join('、')}）${f3(c.p.bW)} 吨和理计的货混装，还没单独过磅，结算金额定不了`]})}
  });
  a.forEach(x=>{x.key=x.k+':'+x.id;x.mute=!!MTD.mute[x.key]});
  return a.sort((x,y)=>(y.lv==='bad')-(x.lv==='bad')||x.at-y.at);
}
const mTodoList=()=>mTodoAll().filter(x=>!x.mute);
function mBell(){
  mPushSync(); const a=mTodoList(), bad=a.some(x=>x.lv==='bad');
  return `<button class="hbtn q bell" data-act="mTodo" aria-label="提醒">${IC.bell}${a.length?`<i class="bdg ${bad?'':'am'}">${a.length}</i>`:''}</button>`;
}
function mTodoCard(x){
  const [tn,tc]=MTK[x.k];
  return `<div class="td ${x.lv} ${M.todo&&M.todo.hl===x.key?'hl':''}" data-key="${x.key}">
    <div class="r1"><span class="chip ${tc}">${tn}</span><b>${esc(cshort(x.cust))||'未指定客户'}</b><code>${x.no}</code></div>
    <div class="r2"><b>${x.why}</b>${x.st?`<span class="chip ${x.st==='待发货'?'ok':'warn'}">${x.st}</span>`:''}<span>${x.when}</span></div>
    <div class="r3">${x.more.map(t=>`<p>${esc(t)}</p>`).join('')}</div>
    <div class="r4"><a class="mu" data-act="mTodoMute" data-key="${x.key}">今天不提醒</a>${x.acts.map(([t,go],i,ar)=>`<button class="btn sm ${i===ar.length-1?'pri':''}" data-act="mTodoDo" data-go="${go}" data-id="${x.id}">${t}</button>`).join('')}</div></div>`;
}
const mTodoRule=()=>`锁卷到期前 ${MTD.lock} 小时 · 报价到期前 ${MTD.quote} 天 · 交货日前${MTD.due?` ${MTD.due} 天`:'当天'}`;
function mTodoPage(){
  mPushSync(); const raw=mTodoAll(), all=raw.filter(x=>!x.mute), nm=raw.length-all.length, f=M.todo.f, cnt=k=>all.filter(x=>k==='all'||x.k===k).length;
  const list=all.filter(x=>f==='all'||x.k===f), bad=list.filter(x=>x.lv==='bad'), warn=list.filter(x=>x.lv!=='bad'), nb=all.filter(x=>x.lv==='bad').length;
  const pill=(k,t)=>`<button class="pill ${f===k?'on':''} ${k!=='all'&&!cnt(k)?'z':''}" data-act="mTodoF" data-k="${k}">${t} ${cnt(k)}</button>`;
  return {key:'todo',after:mTodoAfter,html:mHd('提醒',{back:'mTodoBack',sub:`${MME}的 · ${all.length?`${all.length} 条${nb?`，${nb} 条今天要办`:''}`:nm?'剩下的今天不提醒':'现在没有要催办的'}`,right:'<button class="hbtn" data-act="mSheet" data-k="todoRule">提醒规则</button>'})
    +`<main class="bd" id="pgBody">
      <div class="pills">${pill('all','全部')}${Object.keys(MTK).map(k=>pill(k,MTK[k][0])).join('')}</div>
      ${bad.length?`<div class="sec tds"><b class="badc">今天要办</b><span>已经到期、今天到期，或者只剩几个小时</span></div>${bad.map(mTodoCard).join('')}`:''}
      ${warn.length?`<div class="sec tds"><b>快到了</b><span>${mTodoRule()}</span></div>${warn.map(mTodoCard).join('')}`:''}
      ${list.length?'':`<div class="empty">${IC.bell}${f==='all'?(nm?'剩下的都设了「今天不提醒」':'现在没有要催办的事'):`没有「${MTK[f][0]}」这一类的提醒`}<br><span class="xs">${mTodoRule()}</span></div>`}
      ${nm?`<div class="tdm">今天不再提醒的 ${nm} 条<a class="lnk" data-act="mTodoUnmute">恢复</a></div>`:''}
      <div class="tip">提醒是打开时现算的：延期了、下单了、货发完了、磅单录了，那一条自己消失。</div>
      <div class="tip wxe" data-act="mWx">${IC.share}<span><b>企业微信也会收到</b>每天 ${MPUSHT} 推一条汇总；白天有事情变成「今天要办」，当时再推一条。</span><a class="lnk">看收到的样子</a></div>
    </main>`};
}
/* 规则是公司统一定的，业务员只能看：这里不能改 */
MS.todoRule=()=>{
  const ok='<i class="chip ok">已确认</i>', as='<i class="chip">原型先定</i>', row=(t,v,tag,tip)=>`<div class="tr"><span>${t}</span><div><b>${v}</b>${tag}${tip?`<small>${tip}</small>`:''}</div></div>`;
  return {title:'提醒规则',
    body:`<div class="tip" style="margin-top:0">这些规则由公司统一定，每个业务员都一样，这里只能看，不能改。</div>
      <div class="bt">什么时候开始提醒</div>
      ${row('锁卷',`到期前 ${MTD.lock} 小时`,ok,'还没转订单的加工订货')}
      ${row('报价',`到期前 ${MTD.quote} 天，过期后再跟 ${MTDQ} 天`,ok,'还没转合同 / 订单的报价')}
      ${row('交货',`交货日前 ${MTD.due} 天`,ok,'还有货没发出去的订单')}
      ${row('过磅','清点完成就提醒',as,'还没录磅单，或按磅计价的货没单独过磅')}
      <div class="bt">什么算「今天要办」</div>
      ${row('锁卷、报价',`剩 ${MTDU} 小时以内`,as,'和 PC 锁卷页的「即将到期」是同一个数')}
      ${row('交货','今天交货，或已经超期',as)}
      ${row('过磅',`清点完超过 ${MTDW} 小时`,as)}
      <div class="bt">谁收到、怎么收到</div>
      ${row('谁收到','业务员本人，只有自己的单',ok)}
      ${row('企业微信',`每天早上推一条汇总；变成「今天要办」的，当时再推一条`,ok,`早上几点推是原型先定的：${MPUSHT}。没有要办的事那天不推`)}
      <div class="tip">标「原型先定」的不是问来的，正式用之前要再确认。</div>`,
    foot:'<button class="btn" data-act="mWx">看企业微信收到的样子</button><button class="btn pri blk" data-act="mClose">知道了</button>'};
};
/* ---------- 企业微信推送：会收到什么（示意） ----------
   MWX 是已经「发出去」的消息，发出去就不变了：事情后来办了，消息还在，点开时提醒页里已经没有那一条。
   早上的汇总在打开原型时按 8:30 那一刻的数据生成一次；之后每次进提醒页、画铃铛时看有没有新变成「今天要办」的，有就补一条。 */
const MWX=[], MWXS={};
const mPushLine=(x,ref)=>`${cshort(x.cust)||'未指定客户'} ${x.no}：${x.pl(ref)}`;
function mPushInit(){
  MWX.length=0; Object.keys(MWXS).forEach(k=>delete MWXS[k]);
  const t=Date.parse(dstr(now())+'T00:00:00+08:00')+MPUSHH*H; if(t>now())return mPushSync();
  const a=mTodoAll(t), bad=a.filter(x=>x.lv==='bad'), warn=a.filter(x=>x.lv!=='bad');
  if(a.length)MWX.push({k:'sum',t,title:`今天的提醒：${a.length} 条${bad.length?`，${bad.length} 条今天要办`:''}`,
    groups:[['今天要办',bad],['快到了',warn]].filter(g=>g[1].length).map(([n,l])=>[n,l.slice(0,5).map(x=>mPushLine(x,t)),l.length>5?`还有 ${l.length-5} 条`:''])});
  mPushSync();
}
function mPushSync(){
  const t=now(); let n=0;
  mTodoAll(t).forEach(x=>{
    if(x.lv!=='bad'||x.urgAt==null||x.mute)return;             /* 交货日按天算：今天交货和超期的在早上的汇总里，不单独推；设了今天不提醒的不推 */
    const k=x.key+'@'+x.urgAt; if(MWXS[k])return; MWXS[k]=1; n++;
    const pt=Math.min(t,x.urgAt); MWX.push({k:'now',t:pt,key:x.key,kind:x.k,title:x.pt,groups:[['',[mPushLine(x,pt)],'']]});
  });
  if(n)MWX.sort((a,b)=>a.t-b.t);
}
function mWxPage(){
  mPushSync();
  const msg=m=>`<div class="wxt">${mDayT(m.t)}</div><div class="wxm" data-act="mWxOpen" data-key="${m.key||''}"><i>${IC.bell}</i><div class="wxc">
      <b>${esc(m.title)}</b>${m.groups.map(([n,ls,more])=>`${n?`<h6>${n}</h6>`:''}${ls.map(l=>`<p>${esc(l)}</p>`).join('')}${more?`<p class="muted">${more}</p>`:''}`).join('')}
      <div class="wxf"><span>${m.k==='sum'?'打开提醒':'打开处理'}</span>${IC.back}</div></div></div>`;
  return {key:'wx',after:()=>{const b=$('#pgBody');if(b)b.scrollTop=b.scrollHeight},html:mHd('销售工作台',{back:'mWxBack',sub:'企业微信 · 应用消息（示意）'})
    +`<main class="bd wxp" id="pgBody">
      <div class="tip" style="margin-top:0">这一页不是应用里的页面，是示意业务员在企业微信里会收到什么。原型发不了真的消息，内容是按同一套规则生成的。应用叫什么名字、消息用哪种卡片，是原型先定的。</div>
      ${MWX.length?MWX.map(msg).join(''):`<div class="empty">${IC.bell}今天还没有推送<br><span class="xs">每天 ${MPUSHT} 有要办的事才推汇总</span></div>`}
      <div class="wxn">消息里的时间写「今天 14:00」，不写「还剩几小时」，因为可能过一阵才看到。<br>消息发出去就不变；点开时事情已经办了的，提醒页里不会再有那一条。</div>
    </main>`};
}
function mTodoAfter(){
  const t=M.todo, el=t&&t.hl&&$(`.td[data-key="${t.hl}"]`); if(!el)return;
  if(!t.hlDone){t.hlDone=true;el.scrollIntoView({block:'center'})}
}
/* 从提醒点进订单、加工单之后按返回，回到提醒页；走到别的主页面去了，提醒页不再留 */
const mTodoSig=()=>`${state.tab}|${M.jobOpen}|${JSON.stringify(state.docView)}`;
function mTodoShow(){
  const t=M.todo; if(!t)return false;
  if(!t.away&&t.sig!=null&&t.sig!==mTodoSig())t.away=true;
  if(t.away)return false;
  t.sig=mTodoSig(); return true;
}
function mTodoRet(){
  const t=M.todo; if(!t||!t.away)return false;
  t.away=false;t.sig=null;state.tab=t.back.tab;state.docView=t.back.docView;M.jobOpen=t.back.jobOpen;state.activeJob=t.back.activeJob;render();return true;
}
Object.assign(A,{
  mTodo:()=>{M.todo={f:'all',sig:null,away:false,back:{tab:state.tab,docView:state.docView,jobOpen:M.jobOpen,activeJob:state.activeJob}};M.sheet=null;M.scroll.todo=0;render()},
  mTodoBack:()=>{M.todo=null;render()},
  mTodoF:el=>{M.todo.f=el.dataset.k;M.todo.hl='';M.scroll.todo=0;render()},
  mWx:()=>{if(!M.todo)A.mTodo();M.sheet=null;M.wx={};M.scroll.wx=0;render()},
  mWxBack:()=>{M.wx=null;render()},
  mWxOpen:el=>{
    const key=el.dataset.key; M.wx=null; if(!M.todo)A.mTodo(); Object.assign(M.todo,{f:'all',hl:'',hlDone:false});
    if(key){const x=mTodoAll().find(y=>y.key===key);
      if(x&&!x.mute)M.todo.hl=key;
      else toast(x?'这一条设了「今天不提醒」，在页面底部可以恢复':'这件事已经办了，提醒里没有这一条了','',4000)}
    render()},
  mTodoMute:el=>{MTD.mute[el.dataset.key]=1;render();toast('这一条今天不再提醒。事情没办的话，明天还会出现','',3500)},
  mTodoUnmute:()=>{MTD.mute={};render()},
  mTodoDo:el=>{
    const {go,id}=el.dataset, ds={dataset:{no:id,id}};
    if(go==='ext'){const a=state.activeJob;state.activeJob=id;A.lockExtend();state.activeJob=a;return render()}
    if(go==='job'){state.tab='lock';return A.pickJob(ds)}
    if(go==='quote')return A.quoteView(ds);
    if(go==='qorder')return A.quoteOrder(ds);
    if(go==='doc')return A.viewDoc(ds);
    if(go==='copy'){const pk=mDocPacks(id)[0];return pk&&A.mPackCopy({dataset:{id:pk.no}})}
    if(go==='chkgo')return A.mChk(ds);
    if(go==='chk')return A.mChkOpen(ds);
    if(go==='wt'){A.mChkOpen(ds);return mChkRec(id)&&A.mSheet({dataset:{k:'chkWt',id}})}     /* 补录的带出上次填的 */
  },
});
mWrap('docBack',(o,el)=>{if(!(M.todo&&M.todo.away))return o(el);const d=drafting()&&state.cart.length;mTodoRet();if(d)toast('明细仍保留在暂存清单中，可稍后继续开单')});
mWrap('mJobBack',(o,el)=>{if(!mTodoRet())o(el)});
