/* ============ 提醒：到期和催办 ============ */
/* 四类：锁卷快到期、报价快过期（和刚过期还没成交的）、订单快到交货日还没发完、清点了还没过磅。
   全部从现有数据现算：事情办了（延期、下单、发完货、录了磅单），那一条自己消失，没有「已读」。
   提前多久、过期后跟几天、多久算紧急，都是原型先定的数，不是问来的；前三个可以在「提前多久」里改。
   只在应用里列出来，不往微信推送。 */
Object.assign(IC,{bell:'<svg viewBox="0 0 16 16"><path d="M8 1.5A4.5 4.5 0 003.5 6v2.6L2 11v1h12v-1l-1.5-2.4V6A4.5 4.5 0 008 1.5zM6.4 13a1.6 1.6 0 003.2 0z"/></svg>'});
const MME='王磊';                                        /* 当前登录的业务员：PC 原型右上角写死的就是他 */
const MTD0={lock:24,quote:1,due:2};                      /* 锁卷到期前（小时）、报价到期前（天）、交货日前（天） */
const MTD={...MTD0,mute:{}};                             /* mute：今天不再提醒的 */
const MTDQ=3, MTDW=2, MTDU=6;                            /* 报价过期后再跟 3 天；清点后 2 小时没过磅算紧急；锁卷、报价剩 6 小时内算紧急（和 PC「即将到期」一致） */
const MTK={lock:['锁卷','lock'],quote:['报价','pri'],due:['交货','ns'],wt:['过磅','ok']};
const MTDO={lock:[[6,'6 小时'],[12,'12 小时'],[24,'24 小时'],[48,'48 小时']],quote:[[1,'1 天'],[2,'2 天'],[3,'3 天']],due:[[0,'当天'],[1,'1 天'],[2,'2 天'],[3,'3 天']]};
const mMine=x=>(x.salesman||MME)===MME;
const mDayDiff=ds=>Math.round((Date.parse(ds)-Date.parse(dstr(now())))/D);
const mDueWord=n=>n<0?`已超期 ${-n} 天`:n===0?'今天交货':n===1?'明天交货':n===2?'后天交货':`${n} 天后交货`;
const mSpan=ms=>{const h=Math.floor(ms/H);return h>=24?`${Math.floor(h/24)} 天${h%24?` ${h%24} 小时`:''}`:h?`${h} 小时`:`${Math.max(1,Math.floor(ms/6e4))} 分钟`};
/* 这张订单还没发出去的：加工成品没发完的、现货没发完的、非现货（原型里没有到货数据，一律算没到） */
function mDocLeft(d){
  const outs=mDocOuts(d.no).filter(([l,p])=>{const g=mPackProg(l,p);return g.out<g.need}), spot=mSpotDue(d), ns=mNsLines(d);
  return {n:outs.length+spot.length+ns.length,outs,spot,ns};
}
function mTodoAll(){
  const a=[], t=now();
  actJobs().filter(j=>mMine(j)&&jobPhase(j)!=='ordered').forEach(j=>{
    const ex=jobExpire(j), left=ex-t; if(!ex||left>=MTD.lock*H)return;
    const ph=jobPhase(j), ls=jobLocks(j).filter(l=>phase(l)!=='ordered'), w=ls.reduce((s,l)=>s+srcWt(l),0);
    a.push({k:'lock',id:j.id,lv:left<MTDU*H?'bad':'warn',at:left,cust:j.customer,no:j.no,
      why:left<=0?'锁卷已到期':`锁卷${remainText(ex).replace('剩 ','还剩 ')}`,when:`${dtstr(ex)} 到期`,
      more:[`${j.type==='激光'?'激光切割':j.type} · ${ls.length} ${srcU(ls[0])} ${f3(w)} 吨 · ${ph==='empty'?'还没录加工明细':'明细录了，还没转订单'}`,'到期还没转订单，锁的货自动放回可用库存，别人就能卖'],
      acts:[['延期 24 小时','ext'],[ph==='empty'?'录明细':'去下单','job']]});
  });
  state.quotes.filter(q=>!q.link&&mMine(q)).forEach(q=>{
    const left=q.validTo-t; if(left>=MTD.quote*D||left<=-MTDQ*D)return;
    const exp=left<=0, last=q.sends&&q.sends[q.sends.length-1], sum=`${q.lines.length} 条明细 · ¥${fmt(q.totals.final)}${last?` · ${dtstr(last.t)} 发给客户`:' · 还没发给客户'}`;
    a.push({k:'quote',id:q.no,lv:!exp&&left<MTDU*H?'bad':'warn',at:exp?MTD.quote*D-left:left,cust:q.customer,no:q.no,
      why:exp?`报价已过期 ${mSpan(-left)}`:`报价${remainText(q.validTo).replace('剩 ','还剩 ')}`,when:`有效到 ${dtstr(q.validTo)}`,
      more:[sum,exp?'客户还没下单。还要接着谈，先和客户重新确认价格':'客户还没下单，过期后价格要重新确认'],
      acts:[['转下单','qorder'],['看报价','quote']]});
  });
  state.docs.filter(d=>d.type==='订单'&&d.dueDate&&mMine(d)).forEach(d=>{
    const lf=mDocLeft(d), n=mDayDiff(d.dueDate); if(!lf.n||n>MTD.due)return;
    const gap=mChkGap(d), wait=d.status!=='已审核', due=mChkDue(d.no).length, sp=mSpotDue(d).length, packs=mDocPacks(d.no).length;
    const can=[due&&`成品 ${due} 包`,sp&&`现货 ${sp} 条`].filter(Boolean).join('、');
    const more=[wait&&'订单还没审核，审核后才能安排发货',...gap.slice(0,2),gap.length>2&&`还有 ${gap.length-2} 项没齐`,
      wait?'':!gap.length?(can&&`货都在库：${can}还没发`):d.ship==='kit'?'订单要求整单齐套，没齐之前不发':can&&`在库的${can}可以先发${d.ship?'':'，要不要先发和客户确认'}`].filter(Boolean);
    a.push({k:'due',id:d.no,lv:n<=0?'bad':'warn',at:n*D,cust:d.customer,no:d.no,st:gap.length?'还没齐':wait?'待审核':'待发货',
      why:mDueWord(n),when:`交货日 ${d.dueDate.slice(5)}`,more,
      acts:gap.length||wait?[packs&&['复制进度','copy'],['看订单','doc']].filter(Boolean):[['看订单','doc'],['发货清点','chkgo']]});
  });
  MCHKS.filter(r=>!r.void).forEach(r=>{
    const d=state.docs.find(x=>x.no===r.doc); if(d&&!mMine(d))return;
    const n=r.packs.length+r.spot.length, base={k:'wt',id:r.no,cust:r.customer,no:r.no,when:`${dtstr(r.t)} 清点`,acts:[['看清点单','chk'],[r.w?'补录':'录磅单','wt']]};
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
  const a=mTodoList(), bad=a.some(x=>x.lv==='bad');
  return `<button class="hbtn q bell" data-act="mTodo" aria-label="提醒">${IC.bell}${a.length?`<i class="bdg ${bad?'':'am'}">${a.length}</i>`:''}</button>`;
}
function mTodoCard(x){
  const [tn,tc]=MTK[x.k];
  return `<div class="td ${x.lv}" data-key="${x.key}">
    <div class="r1"><span class="chip ${tc}">${tn}</span><b>${esc(cshort(x.cust))||'未指定客户'}</b><code>${x.no}</code></div>
    <div class="r2"><b>${x.why}</b>${x.st?`<span class="chip ${x.st==='待发货'?'ok':'warn'}">${x.st}</span>`:''}<span>${x.when}</span></div>
    <div class="r3">${x.more.map(t=>`<p>${esc(t)}</p>`).join('')}</div>
    <div class="r4"><a class="mu" data-act="mTodoMute" data-key="${x.key}">今天不提醒</a>${x.acts.map(([t,go],i,ar)=>`<button class="btn sm ${i===ar.length-1?'pri':''}" data-act="mTodoDo" data-go="${go}" data-id="${x.id}">${t}</button>`).join('')}</div></div>`;
}
const mTodoRule=()=>`锁卷到期前 ${MTD.lock} 小时 · 报价到期前 ${MTD.quote} 天 · 交货日前${MTD.due?` ${MTD.due} 天`:'当天'}`;
function mTodoPage(){
  const raw=mTodoAll(), all=raw.filter(x=>!x.mute), nm=raw.length-all.length, f=M.todo.f, cnt=k=>all.filter(x=>k==='all'||x.k===k).length;
  const list=all.filter(x=>f==='all'||x.k===f), bad=list.filter(x=>x.lv==='bad'), warn=list.filter(x=>x.lv!=='bad'), nb=all.filter(x=>x.lv==='bad').length;
  const pill=(k,t)=>`<button class="pill ${f===k?'on':''} ${k!=='all'&&!cnt(k)?'z':''}" data-act="mTodoF" data-k="${k}">${t} ${cnt(k)}</button>`;
  return {key:'todo',html:mHd('提醒',{back:'mTodoBack',sub:`${MME}的 · ${all.length?`${all.length} 条${nb?`，${nb} 条今天要办`:''}`:nm?'剩下的今天不提醒':'现在没有要催办的'}`,right:'<button class="hbtn" data-act="mSheet" data-k="todoSet">提前多久</button>'})
    +`<main class="bd" id="pgBody">
      <div class="pills">${pill('all','全部')}${Object.keys(MTK).map(k=>pill(k,MTK[k][0])).join('')}</div>
      ${bad.length?`<div class="sec tds"><b class="badc">今天要办</b><span>已经到期、今天到期，或者只剩几个小时</span></div>${bad.map(mTodoCard).join('')}`:''}
      ${warn.length?`<div class="sec tds"><b>快到了</b><span>${mTodoRule()}</span></div>${warn.map(mTodoCard).join('')}`:''}
      ${list.length?'':`<div class="empty">${IC.bell}${f==='all'?(nm?'剩下的都设了「今天不提醒」':'现在没有要催办的事'):`没有「${MTK[f][0]}」这一类的提醒`}<br><span class="xs">${mTodoRule()}</span></div>`}
      ${nm?`<div class="tdm">今天不再提醒的 ${nm} 条<a class="lnk" data-act="mTodoUnmute">恢复</a></div>`:''}
      <div class="tip">提醒是打开时现算的：延期了、下单了、货发完了、磅单录了，那一条自己消失。原型只在这里列出来，不会推送到微信。</div>
    </main>`};
}
MS.todoSet=()=>{
  const row=(k,t,tip)=>`<div class="bt">${t}</div><div class="seg2 sm">${MTDO[k].map(([v,n])=>`<button class="${MTD[k]===v?'on':''}" data-act="mTodoSet" data-k="${k}" data-v="${v}">${n}</button>`).join('')}</div><p class="tdn">${tip}</p>`;
  const n=mTodoList(), c=k=>n.filter(x=>x.k===k).length;
  return {title:'提前多久提醒',right:'<button class="hbtn" data-act="mTodoReset">恢复默认</button>',
    body:`${row('lock','锁卷到期前',`现在有 ${c('lock')} 张加工订货在这个范围里。剩 ${MTDU} 小时以内的算「今天要办」。`)}
      ${row('quote','报价到期前',`现在有 ${c('quote')} 张报价在这个范围里。过期后 ${MTDQ} 天内还没转合同 / 订单的也列出来，提醒跟进。`)}
      ${row('due','交货日前',`现在有 ${c('due')} 张订单在这个范围里。今天交货和已经超期的算「今天要办」。`)}
      <div class="bt">清点后没过磅</div><p class="tdn" style="margin-top:0">清点完成就列出来，超过 ${MTDW} 小时算「今天要办」。现在有 ${c('wt')} 条。这一项不能调。</p>
      <div class="tip">这几个数是原型先定的，不是问来的，正式用之前要按你们的习惯改。改了只影响这台手机上看到的提醒。</div>`,
    foot:'<button class="btn pri blk" data-act="mClose">好了</button>'};
};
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
  mTodoF:el=>{M.todo.f=el.dataset.k;M.scroll.todo=0;render()},
  mTodoSet:el=>{MTD[el.dataset.k]=+el.dataset.v;render()},
  mTodoReset:()=>{Object.assign(MTD,MTD0);render()},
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
