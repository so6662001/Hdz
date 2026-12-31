/* ---------- 发货清点：装车时对着一张销售订单，成品逐包扫、现货按卡号扫 ----------
 * 要拦的三件事：混进别家的货（成品库里同规格的板看上去一样，只有标签不同；现货同规格不同卡号也一样）、漏装、把不能发的装上车（次品、没入库、已经发过的）。
 * 应发 = 这张订单已入库的成品包 + 现货明细还没发的数量。非现货明细还没到货，不在这一车。
 * 成品一包一张标签，扫到就算一包。现货没有逐件的标签：扫卡号确认是订单占用的那一批，数量点了之后手填；整卷、单件的扫到就算。
 * 清点完成后：成品包记为已发货，现货记已发数量并减掉销售占用，订单的操作记录里留一条。
 * 成品包数据是演示另编的（见 m4b-pack.js）。正式版里清点结果和仓库的出库单应该是同一件事。 */
const MCHKS=[];
const mDocPacks=no=>MPACKS.filter(pk=>{const x=mPackCtx(pk);return x&&x.docNo===no});
const mChkDue=no=>mDocPacks(no).filter(pk=>pk.st==='in');
/* 现货明细：rem = 订单数量 − 已发；uw = 一件多重（按订单行上的重量摊） */
const mSpotLines=doc=>doc.lines.map((l,i)=>({l,i,it:item(l.itemId)})).filter(x=>x.l.type==='stock'&&x.it).map(x=>({...x,rem:x.l.qty-(x.l.shipQty||0),uw:x.l.qty?x.l.weight/x.l.qty:0}));
const mSpotDue=doc=>mSpotLines(doc).filter(x=>x.rem>0);
const mNsLines=doc=>doc.lines.filter(l=>l.type==='ns');
const mChkDocs=()=>state.docs.filter(d=>d.type==='订单'&&d.status==='已审核'&&(mChkDue(d.no).length||mSpotDue(d).length));
const mChkDoc=()=>M.chk&&M.chk.doc&&state.docs.find(d=>d.no===M.chk.doc);
const mSumWt=a=>r3(a.reduce((s,k)=>s+k.wt,0));
/* 这张订单现在还发不了的：加工成品没入库的、非现货没到货的 */
function mChkGap(doc){
  const a=mDocOuts(doc.no).map(([l,p])=>{const g=mPackProg(l,p),u=OUTU[jt(l)];
    return g.ready?'':`${mPackName(l,p)} 还差 ${g.need-g.inn-g.out} ${u}没入库（${[g.wait&&`${g.wait} ${u}待入库`,g.rem&&`${g.rem} ${u}没做`].filter(Boolean).join('，')}）`}).filter(Boolean);
  mNsLines(doc).forEach(l=>a.push(`非现货 ${l.name} ${l.spec} ${l.qty} ${l.unit}还没到货`));
  return a;
}
const mGapText=gap=>gap.join('；');
/* 进清点页时先说清楚：这张订单现在能不能发 */
function mChkGate(doc){
  const gap=mChkGap(doc), a=[];
  if(doc.status!=='已审核')a.push(['bad',`订单还是「${doc.status}」，审核通过之前不能发货。可以先扫着核对，完成不了。`]);
  if(gap.length){
    const t=mGapText(gap);
    if(doc.ship==='kit')a.push(['warn',`订单要求<b>整单齐套</b>，现在还没齐：${t}。没齐之前不该发；客户同意先发一部分的，完成时要勾选确认，会记到订单上。`]);
    else a.push(['',`${doc.ship==='sep'?'订单可分开发货':'订单没填发货要求，先发一部分要和客户确认'}。这一车是部分发货：${t}。`]);
  }
  if(/款到/.test(doc.settle||''))a.push(['',`结算方式是「${doc.settle}」：装车前确认货款已到。原型里没有收款数据，这里不判断。`]);
  return a;
}
const MCKK={other:'别家的货',wait:'还没入库',bad:'次品',out:'已经发过',card:'卡号不对',raw:'不在这张订单里',miss:'对不上的码'};
const mChkBuzz=ok=>{try{navigator.vibrate&&navigator.vibrate(ok?40:[120,60,120])}catch(e){}};
function mChkStop(no,k,t){
  const ck=M.chk; ck.stop=ck.stop.filter(x=>x.no!==no); ck.stop.unshift({no,k,t});
  ck.flash={ok:false,t:'不要装：'+MCKK[k]}; ck.last={ok:false,no,t}; mChkBuzz(false); render();
}
const mChkNote=(ok,fl,no,t)=>{const ck=M.chk;ck.flash={ok:ok!==false,t:fl};ck.last={ok,no,t};mChkBuzz(ok!==false);render()};
/* 扫到一个码。tg：手输时已经定位到的那一包 */
function mChkGot(code,tg){
  const ck=M.chk; if(!ck||ck.done)return;
  ck.cands=null; ck.dcands=null; ck.kw='';
  const pk=tg||mPackFind(code), it=pk?null:mScanFind(code);
  if(!pk&&!it){
    if(!ck.doc)return mChkNote(false,'对不上的码',String(code).slice(0,24),'系统里没有这个号。换一件再扫，或者在下面直接点订单。');
    return mChkStop(String(code).slice(0,24),'miss','系统里没有这个号：可能不是本公司的货，或者标签不对。先不要装');
  }
  if(!ck.doc){                                      /* 还没定订单：扫到的第一件是哪张订单的，就清点哪张 */
    if(pk){const x=mPackCtx(pk); if(!x||!x.doc)return mChkNote(false,'找不到订单',pk.no,'这一包还没有对应的销售订单，没法按订单清点'); ck.doc=x.docNo}
    else{
      const ds=mChkDocs().filter(d=>mSpotDue(d).some(s=>s.it.id===it.id));
      if(!ds.length)return mChkNote(false,'没有订单要发它',it.coilNo||it.card,`${it.sub} ${it.spec}：没有已审核的订单要发这个卡号。换一件再扫，或者在下面直接点订单。`);
      if(ds.length>1){ck.dcands=ds.map(d=>d.no);ck.pend=it.card;return mChkNote(null,it.card,it.card,`${it.sub} ${it.spec}：有 ${ds.length} 张订单要发这个卡号，点一张`)}
      ck.doc=ds[0].no;
    }
  }
  const doc=mChkDoc();
  if(it)return mChkSpot(it,doc);
  const x=mPackCtx(pk); if(!x)return;
  if(x.docNo!==ck.doc){
    const same=doc&&x.l.customer===doc.customer, spec=mDocOuts(ck.doc).some(([l,p])=>mPackName(l,p)===mPackName(x.l,x.p));
    return mChkStop(pk.no,'other',`${same?`是 ${cshort(x.l.customer)} 另一张订单 ${x.docNo} 的货，不在这一车`:`是 ${cshort(x.l.customer)} 的货（${x.docNo}）`}${spec?'。规格和这张订单的一样，最容易拿混':''}`);
  }
  if(pk.st==='wait')return mChkStop(pk.no,'wait',`刚下线还没入库（${pk.line.split(' · ')[0]}下料区），先让仓库扫码入库再装`);
  if(pk.st==='bad')return mChkStop(pk.no,'bad',`次品（${pk.why}），不能发给客户`);
  if(pk.st==='out')return mChkStop(pk.no,'out',`${dtstr(pk.outT)} 已经发过了（${pk.outNo}）。看看是不是标签贴重了，或者货退回来了`);
  if(ck.ok.includes(pk.no))return mChkNote(true,pk.no+' 扫过了',pk.no,'这一包已经扫过了，没有重复计数');
  ck.ok.unshift(pk.no); ck.stop=ck.stop.filter(s=>s.no!==pk.no);
  mChkNote(true,pk.no,pk.no,`${mPackName(x.l,x.p)} · ${pk.pcs} ${OUTU[x.j.type]} · ${f3(pk.wt)} 吨`);
}
/* 扫到的是库存里的货（卷号 / 卡号标签）：对这张订单的现货明细 */
function mChkSpot(it,doc){
  const ck=M.chk, ls=mSpotLines(doc), x=ls.find(s=>s.it.id===it.id);
  if(!x){
    const tw=ls.find(s=>s.rem>0&&s.it.sub===it.sub&&s.it.spec===it.spec&&s.it.material===it.material);
    if(tw)return mChkStop(it.coilNo||it.card,'card',`规格一样（${it.sub} ${it.spec}），但不是订单占用的那一批。订单占用的是卡号 ${tw.it.card}（${tw.it.origin} · ${tw.it.wh} ${tw.it.loc||''}），这是卡号 ${it.card}（${it.origin}）`);
    const src=doc.lines.some(l=>(l.type==='out'||l.type==='src')&&l.card===it.card);
    return mChkStop(srcName(it),'raw',src?`是这张订单加工用的原料（${it.sub} ${it.spec}），要发的是加工出来的成品`:`这张订单里没有这个卡号（${it.sub} ${it.spec} · 卡号 ${it.card}）`);
  }
  if(x.rem<=0)return mChkStop(srcName(it),'out',`订单上这一条 ${x.l.qty} ${x.l.unit}已经发完了`);
  ck.stop=ck.stop.filter(s=>s.no!==srcName(it));
  if(x.rem===1){                                     /* 整卷、单件：扫到就算 */
    const had=ck.spot[x.i]; ck.spot[x.i]={qty:1,manual:false};
    return mChkNote(true,srcName(it)+(had?' 扫过了':''),srcName(it),had?'这一条已经扫过了，没有重复计数':`现货 ${x.l.name} ${x.l.spec} · 1 ${x.l.unit} · ${f3(x.uw)} 吨`);
  }
  if(ck.spot[x.i])ck.spot[x.i].manual=false;          /* 先手工点过数、后来又扫到卡号：批次核对上了，去掉手工标记 */
  ck.qman=false; M.sheet={k:'chkQty',id:String(x.i)};
  mChkNote(null,it.card,'卡号 '+it.card,`现货 ${x.l.name} ${x.l.spec}：是这张订单占用的那一批，填这一车装了多少`);
}
/* 这一车的账：应发、已清点、还差。成品按包，现货按明细条数 */
function mChkSum(ck){
  const doc=mChkDoc(), due=mChkDue(ck.doc), got=due.filter(k=>ck.ok.includes(k.no)), left=due.filter(k=>!ck.ok.includes(k.no));
  const grp=mDocOuts(ck.doc).map(([l,p])=>{const d=due.filter(k=>k.plateId===p.id);return {l,p,u:OUTU[jt(l)],slit:jt(l)==='纵剪',due:d,got:d.filter(k=>ck.ok.includes(k.no))}});
  const sp=mSpotDue(doc).map(x=>{const c=ck.spot[x.i], q=c?Math.min(c.qty,x.rem):0;return {...x,qty:q,manual:!!(c&&c.manual),wt:r3(q*x.uw)}});
  const spGot=sp.filter(x=>x.qty>0), spLeft=sp.filter(x=>x.qty<x.rem);
  return {due,got,left,grp,sp,spGot,spLeft,ns:mNsLines(doc),wt:r3(mSumWt(got)+spGot.reduce((t,x)=>t+x.wt,0)),dueWt:r3(mSumWt(due)+sp.reduce((t,x)=>t+x.rem*x.uw,0)),
    total:due.length+sp.length,done:got.length+sp.filter(x=>x.qty===x.rem).length,n:got.length+spGot.length,lack:left.length+spLeft.length};
}
const mChkSims=ck=>{
  const doc=mChkDoc(), qr=pk=>{const x=mPackCtx(pk);return `${pk.no}|${outSpec(x.l,x.p)}|${pk.wt}|${pk.wo}`}, mine=mDocPacks(ck.doc), st=s=>mine.find(k=>k.st===s);
  const next=mine.filter(k=>k.st==='in'&&!ck.ok.includes(k.no)), oth=MPACKS.find(k=>{const x=mPackCtx(k);return x&&x.docNo!==ck.doc&&k.st==='in'});
  const sp=mSpotDue(doc), spn=sp.filter(x=>!ck.spot[x.i]), ids=new Set(mSpotLines(doc).map(x=>x.it.id)), like=(s,x)=>!ids.has(s.id)&&s.sub===x.it.sub&&s.spec===x.it.spec&&s.material===x.it.material;
  const tw=sp.map(x=>STOCK.find(s=>like(s,x)&&s.origin!==x.it.origin)).find(Boolean)||sp.map(x=>STOCK.find(s=>like(s,x))).find(Boolean);      /* 同规格、不是订单占用的那一批；优先挑产地也不同的 */
  const raw=STOCK.find(s=>s.isCoil&&s.availPcs>0&&!ids.has(s.id)&&!sp.some(x=>like(s,x)));
  return [next[0]&&[qr(next[0]),'这张订单的下一包',next[0].no], next.length>1&&['*','剩下的包全部扫完',`${next.length} 包 · 演示用`],
    ...spn.slice(0,2).map(x=>[x.it.coilNo||x.it.card,x.rem===1?'这张订单的现货卷':'这张订单的现货',x.it.coilNo||'卡号 '+x.it.card]), tw&&[tw.coilNo||tw.card,'同规格别的卡号',`卡号 ${tw.card} · ${tw.origin}`],
    oth&&[qr(oth),'别家的包',oth.no], st('wait')&&[qr(st('wait')),'还没入库的',st('wait').no], st('bad')&&[qr(st('bad')),'次品',st('bad').no], st('out')&&[qr(st('out')),'已经发过的',st('out').no],
    raw&&[raw.coilNo,'不在订单里的卷',raw.coilNo], ['H26B9999999','对不上的码','H26B9999999']].filter(Boolean);
};
const mChkSimHTML=a=>`<div class="simg">${a.map(([c,t,s])=>`<button class="simc" data-act="mChkSim" data-c="${esc(c)}"><b>${t}</b><small>${esc(s)}</small></button>`).join('')}</div>`;
const mChkView=(ck,tp)=>{const fl=ck.flash;return `<div class="scv sm"><div class="fr"><i></i><i></i><i></i><i></i><u class="ln"></u></div>${fl?`<span class="fl ${fl.ok?'ok':'no'}">${fl.ok?IC.check:IC.x}${esc(fl.t)}</span>`:''}<span class="tp">${tp}</span></div>
  ${ck.last?`<div class="cklast ${ck.last.ok===true?'ok':ck.last.ok===false?'no':''}"><code>${esc(ck.last.no)}</code><span>${esc(ck.last.t)}</span></div>`:''}`};
const mChkRow=(pk,o={})=>{const x=mPackCtx(pk);return `<div class="ckr ${o.cls||''}" ${o.plain?'':`data-act="mPack" data-id="${pk.no}"`}><i class="ckm">${o.ok?IC.check:''}</i><div><code>${pk.no}</code><span>${esc(mPackName(x.l,x.p))} · ${pk.pcs} ${OUTU[x.j.type]} · ${f3(pk.wt)} 吨</span></div>
  ${o.del?`<button class="xb t" data-act="mChkDel" data-id="${pk.no}">移出</button>`:`<span class="loc">${esc(pk.loc||'')}</span>`}</div>`};
/* 现货的一行。x：mChkSum 里的 sp 项；o.got 已清点的样子，o.plain 不能点 */
const mChkSRow=(x,o={})=>{const {l,it}=x, short=x.rem-x.qty;
  return `<div class="ckr sp ${o.got?'got':''}" ${o.plain?'':`data-act="mChkQOpen" data-i="${x.i}"`}><i class="ckm">${o.got?IC.check:''}</i><div><code>${l.coilNo||'卡号 '+l.card}<em class="tag">现货</em></code>
    <span>${esc(l.name)} ${esc(l.spec)} · ${o.got?`这一车 ${x.qty} / ${x.rem} ${l.unit} · ${f3(x.wt)} 吨`:`${x.qty?`还差 ${short}`:x.rem} ${l.unit}${x.qty?'':` · ${f3(x.rem*x.uw)} 吨`}`}</span>
    ${o.got&&(short||x.manual)?`<span class="warnc">${[short&&`少装 ${short} ${l.unit}`,x.manual&&'手工点数，没扫卡号'].filter(Boolean).join(' · ')}</span>`:''}</div>
  ${o.del?`<button class="xb t" data-act="mChkQDel" data-i="${x.i}">移出</button>`:`<span class="loc">${esc(it.wh)} ${esc(it.loc||'')}</span>`}</div>`};
const mChkHead=s=>{const sp=s.sp.length, pk=s.due.length;
  return `<div class="ckn"><b>${sp?s.done:s.got.length}</b><span>/ ${s.total} ${sp?'项已清点':'包已扫'}</span><em>${f3(s.wt)} / ${f3(s.dueWt)} 吨</em></div>
    ${sp&&pk?`<div class="muted xs" style="margin:-2px 0 4px">成品 ${s.got.length}/${pk} 包 · 现货 ${s.sp.filter(x=>x.qty===x.rem).length}/${sp} 条</div>`:''}`};
/* 还没定清点哪张订单：扫一件，或者直接点订单 */
function mChkPickPage(ck){
  const ds=mChkDocs(), sims=ds.map(d=>{const pk=mChkDue(d.no)[0], sp=mSpotDue(d)[0], x=pk&&mPackCtx(pk);
    return pk?[`${pk.no}|${outSpec(x.l,x.p)}|${pk.wt}|${pk.wo}`,cshort(d.customer)+'的一包',pk.no]:[sp.it.coilNo||sp.it.card,cshort(d.customer)+'的现货',sp.it.coilNo||'卡号 '+sp.it.card]});
  const row=d=>{const due=mChkDue(d.no), sp=mSpotDue(d), gap=mChkGap(d), wt=r3(mSumWt(due)+sp.reduce((t,x)=>t+x.rem*x.uw,0));
    return `<div class="sl" data-act="mChkPick" data-no="${d.no}"><div class="sl-1"><b>${esc(cshort(d.customer))}</b>${d.ship?`<span class="chip ${d.ship==='kit'?'warn':''}">${shipName(d.ship)}</span>`:''}${gap.length?'<span class="chip">部分可发</span>':'<span class="chip ok">已齐</span>'}</div>
      <div class="sl-2">${d.no} · 交货日 ${(d.dueDate||'').slice(5)} · ${d.delivery}</div><div class="sl-2">可发：${[due.length&&`成品 ${due.length} 包`,sp.length&&`现货 ${sp.length} 条`].filter(Boolean).join(' · ')} / ${f3(wt)} 吨</div></div>`};
  return {key:'chk',html:mHd('发货清点',{back:'mChkBack',sub:'先定清点哪张订单'})+`<main class="bd" id="pgBody">
    ${mChkView(ck,'扫这一车上任意一件，按它所在的订单清点')}
    ${ck.dcands?`<div class="sec"><b>这个卡号有 ${ck.dcands.length} 张订单要发</b><span>点一张</span></div>${ck.dcands.map(no=>state.docs.find(d=>d.no===no)).filter(Boolean).map(row).join('')}`:`
    <div class="sim"><h6>原型演示：这里没有接摄像头，点一张示例标签当作扫到</h6>${mChkSimHTML(sims)}</div>
    <div class="sec"><b>或者直接点订单</b><span>已审核、有货可以发的</span></div>
    ${ds.map(row).join('')||'<div class="tip">现在没有已审核、有货等着发的订单。</div>'}`}
  </main>`};
}
function mChkPage(){
  const ck=M.chk; if(ck.done)return mChkResPage(ck.done);
  const doc=mChkDoc(); if(!doc)return mChkPickPage(ck);
  const s=mChkSum(ck), n=s.n, all=s.total&&!s.lack, gate=mChkGate(doc), any=n||ck.stop.length;
  const cnt=a=>a.length, pcs=a=>a.reduce((t,k)=>t+k.pcs,0), spot=s.sp.length;
  const gotRows=[...ck.ok.map(no=>s.got.find(k=>k.no===no)).filter(Boolean).map(k=>mChkRow(k,{ok:true,del:true,cls:'got'})),...s.spGot.map(x=>mChkSRow(x,{got:true,del:true}))];
  const leftRows=[...s.left.map(k=>mChkRow(k)),...s.spLeft.filter(x=>!x.qty).map(x=>mChkSRow(x))];
  return {key:'chkrun',html:mHd('发货清点',{back:'mChkBack',sub:`${esc(cshort(doc.customer))} · ${doc.no}`,right:any?'':'<button class="hbtn" data-act="mChkSwap">换订单</button>'})
    +`<main class="bd" id="pgBody">
      ${mChkView(ck,spot?'成品扫标签，现货扫卡号':'扫到一包响一下，接着扫下一包')}
      <div class="card ckc ${all?'all':''}">${mChkHead(s)}
        <div class="abar sm"><div class="c1" style="width:${s.total?(spot?s.done:s.got.length)/s.total*100:0}%"></div></div>
        ${s.grp.map(g=>`<div class="ckg"><span>${esc(mPackName(g.l,g.p))}</span>${g.due.length?`<b class="${g.got.length===g.due.length?'okc':''}">${cnt(g.got)}/${cnt(g.due)} ${g.slit?'条':'包'}${g.slit?'':` · ${pcs(g.got)}/${pcs(g.due)} ${g.u}`}</b>`:'<b class="muted">没有已入库的</b>'}</div>`).join('')}
        ${s.sp.map(x=>`<div class="ckg"><span><em class="tag">现货</em>${esc(x.l.name)} ${esc(x.l.spec)}</span><b class="${x.qty===x.rem?'okc':''}">${x.qty}/${x.rem} ${x.l.unit}</b></div>`).join('')}
        ${s.ns.map(l=>`<div class="ckg"><span><em class="tag ns">非现货</em>${esc(l.name)} ${esc(l.spec)}</span><b class="muted">${l.qty} ${l.unit} · 还没到货</b></div>`).join('')}
        ${s.total?'':'<div class="tip bad">这张订单现在没有可以装的：成品没有已入库的，现货也没有还没发的。</div>'}
        ${gate.map(([c,t])=>`<div class="tip ${c}">${t}</div>`).join('')}</div>
      <div class="sim"><h6>原型演示：点一张示例标签当作扫到</h6>${mChkSimHTML(mChkSims(ck))}</div>
      <div class="scin"><input class="in" id="chkKw" autocomplete="off" autocapitalize="characters" enterkeyhint="search" placeholder="看不清？输标签号${spot?' / 卡号':''}后 4 位" value="${esc(ck.kw||'')}"><button class="btn" data-act="mChkGo">查</button></div>
      ${ck.cands?`<div class="sec"><b>对得上的有 ${ck.cands.length} 条</b><span>点一条</span></div>${ck.cands.map(c=>{
        if(c.k==='s'){const it=item(c.id);return `<div class="ckr" data-act="mChkPk" data-k="s" data-id="${c.id}"><i class="ckm"></i><div><code>${it.coilNo||'卡号 '+it.card}</code><span>${esc(it.sub)} ${esc(it.spec)} · ${esc(it.material)} · ${esc(it.origin)}</span></div><span class="chip">库存</span></div>`}
        const pk=MPACKS.find(k=>k.no===c.id), x=mPackCtx(pk);return `<div class="ckr" data-act="mChkPk" data-k="p" data-id="${c.id}"><i class="ckm"></i><div><code>${c.id}</code><span>${esc(cshort(x.l.customer))} · ${esc(mPackName(x.l,x.p))}</span></div><span class="chip ${MPST[pk.st][0]}">${MPST[pk.st][1]}</span></div>`}).join('')}`:''}
      ${ck.stop.length?`<div class="sec"><b class="badc">拦下 ${ck.stop.length} ${spot?'件':'包'}，不要装</b><span>卸下来放回原处</span></div>${ck.stop.map(x=>`<div class="ckr stop" ${MPACKS.some(k=>k.no===x.no)?`data-act="mPack" data-id="${x.no}"`:''}><i class="ckm">${IC.x}</i><div><code>${esc(x.no)}</code><span>${esc(x.t)}</span></div><span class="chip bad">${MCKK[x.k]}</span></div>`).join('')}`:''}
      ${leftRows.length?`<div class="sec"><b>还没扫到 ${leftRows.length} ${spot?'项':'包'}</b><span>${spot?'右边是库位；现货没标签的，点一下手工点数':'右边是库位'}</span></div>${leftRows.join('')}`:''}
      ${gotRows.length?`<div class="sec"><b>已扫到 ${gotRows.length} ${spot?'项':'包'}</b><span>装错卸下来的点「移出」${s.spGot.length?'，现货点一下改数量':''}</span></div>${gotRows.join('')}`:''}
    </main><footer class="ft selbar"><span class="st">${all?'<b class="okc">应发的都扫到了</b>':n?`还差 <b>${s.lack}</b> ${spot?'项':'包'}`:'还没扫'}<small>${ck.stop.length?`拦下 ${ck.stop.length} ${spot?'件':'包'}`:n?`${f3(s.wt)} 吨`:spot?'扫一件记一件':'扫一包记一包'}</small></span>
      <button class="btn pri" data-act="mSheet" data-k="chkDone" ${n?'':'disabled'}>完成清点</button></footer>`};
}
/* 现货这一条这一车装多少 */
MS.chkQty=sh=>{
  const ck=M.chk, doc=mChkDoc(); if(!ck||ck.done||!doc)return null;
  const x=mSpotDue(doc).find(v=>v.i===+sh.id); if(!x)return null;
  const cur=ck.spot[x.i], q=cur?cur.qty:x.rem, {l,it}=x, man=cur?cur.manual:ck.qman;
  return {title:'现货 · 这一车装多少',body:`<div class="it-h"><div><b>${esc(l.name)} ${esc(l.spec)}</b><div class="muted xs">${esc(l.material)} · ${esc(l.origin)} · 卡号 ${l.card}${l.coilNo?' · '+l.coilNo:''}</div><div class="muted xs">${esc(it.wh)} ${esc(it.loc||'')}</div></div></div>
      <div class="kvg">${mKv('订单数量',`${l.qty} ${l.unit}`)}${mKv('已经发过',`${l.shipQty||0} ${l.unit}`)}</div>
      <div class="ckq"><button class="btn" data-act="mChkQ" data-d="-1" aria-label="减一">−</button><input class="in" id="ckQty" inputmode="numeric" autocomplete="off" data-max="${x.rem}" data-uw="${x.uw}" value="${q}"><span>${l.unit}</span><button class="btn" data-act="mChkQ" data-d="1" aria-label="加一">+</button><button class="btn" data-act="mChkQ" data-v="${x.rem}">全部 ${x.rem}</button></div>
      <div class="xs ckqw" id="ckQtyW">${mChkQWT(String(q),x.rem,x.uw)}</div>
      ${man?'<div class="tip warn">这一条不是扫卡号进来的，是手工点数。没有核对过是不是订单占用的那一批，清点结果里会注明。</div>':'<div class="tip ok">卡号对上了，是订单占用的那一批。</div>'}
      <div class="tip">这一车最多 ${x.rem} ${l.unit}。现货没有逐件的标签，数量点了之后填。重量按订单上的件重算，过磅的以磅单为准。</div>`,
    foot:`${cur?`<button class="btn danger" data-act="mChkQDel" data-i="${x.i}">这一条不装</button>`:''}<button class="btn blk" data-act="mClose">取消</button><button class="btn pri blk" data-act="mChkQOk" data-i="${x.i}">确认</button>`};
};
const mChkQWT=(raw,mx,uw)=>{const v=Math.floor(num(raw));
  return !/^\d+$/.test(raw)||v<1?'<span class="badc">填这一车装的数量，整数，至少 1</span>':v>mx?`<span class="badc">超过了：这一条这一车最多 ${mx}</span>`:`约 ${f3(v*uw)} 吨${v<mx?` · 订单上这一条还剩 ${mx-v} 没装`:' · 这一条装完'}`};
function mChkQW(){const el=$('#ckQty'), w=$('#ckQtyW'); if(el&&w)w.innerHTML=mChkQWT(el.value.trim(),+el.dataset.max,+el.dataset.uw)}
/* 完成前再看一眼：装了多少、哪些没装、拦下的是不是都卸了 */
MS.chkDone=()=>{
  const ck=M.chk, doc=mChkDoc(); if(!ck||ck.done||!doc)return null;
  const s=mChkSum(ck), gap=mChkGap(doc), part=s.lack||gap.length, need=doc.ship==='kit'&&part, blocked=doc.status!=='已审核', spot=s.sp.length;
  const by={}; ck.stop.forEach(x=>by[x.k]=(by[x.k]||0)+1);
  const man=s.spGot.filter(x=>x.manual).length;
  return {title:'完成清点',body:`<div class="ckn"><b>${s.n}</b><span>${spot?`项装车${s.got.length&&s.spGot.length?`（成品 ${s.got.length} 包、现货 ${s.spGot.length} 条）`:''}`:'包装车'}</span><em>${spot?'重量合计':'标签重量合计'} ${f3(s.wt)} 吨</em></div>
      ${s.grp.filter(g=>g.got.length).map(g=>`<div class="ckg"><span>${esc(mPackName(g.l,g.p))}</span><b>${g.got.length} ${g.slit?'条':'包'}${g.slit?'':` · ${g.got.reduce((t,k)=>t+k.pcs,0)} ${g.u}`} · ${f3(mSumWt(g.got))} 吨</b></div>`).join('')}
      ${s.spGot.map(x=>`<div class="ckg"><span><em class="tag">现货</em>${esc(x.l.name)} ${esc(x.l.spec)}</span><b>${x.qty} ${x.l.unit} · ${f3(x.wt)} 吨</b></div>`).join('')}
      ${s.lack?`<div class="sec"><b class="warnc">${spot?`还有 ${s.lack} 项没清点完`:`库里还有 ${s.lack} 包没扫到`}</b><span>是装不下，还是漏了？</span></div>${s.left.map(k=>mChkRow(k,{plain:true})).join('')}${s.spLeft.map(x=>mChkSRow(x,{plain:true})).join('')}`
        :`<div class="tip ok">${spot?'这张订单现在能发的都清点到了，没有漏的。':'这张订单已入库的包都扫到了，没有漏的。'}</div>`}
      ${man?`<div class="tip warn">有 ${man} 条现货是手工点数，没有扫卡号核对批次。</div>`:''}
      ${ck.stop.length?`<div class="tip bad">拦下过 ${ck.stop.length} ${spot?'件':'包'}（${Object.keys(by).map(k=>`${MCKK[k]} ${by[k]}`).join('、')}）。确认都已经卸下来，没有跟车走。</div>`:''}
      ${gap.length?`<div class="tip ${doc.ship==='kit'?'warn':''}">订单还有发不了的：${mGapText(gap)}。</div>`:''}
      ${blocked?`<div class="tip bad">订单还是「${doc.status}」，审核通过之前不能发货。</div>`:''}
      ${need&&!blocked?`<label class="ck card ckag"><input type="checkbox" data-act="mChkAgree" ${ck.agree?'checked':''}>订单要求整单齐套。客户已同意这一车先发，不等齐</label>`:''}
      <div class="tip">确认后：${[s.got.length&&`这 ${s.got.length} 包成品记为已发货`,s.spGot.length&&'现货记已发数量、减掉销售占用'].filter(Boolean).join('，')}，订单的操作记录里留一条清点记录。${spot?'重量合计里成品按标签、现货按订单上的件重。':''}重车过磅后，在清点单上录磅单，和这里的重量对比。</div>`,
    foot:`<button class="btn blk" data-act="mClose">继续扫</button><button class="btn pri blk" data-act="mChkDone" ${blocked||(need&&!ck.agree)?'disabled':''}>确认，这一车就这些</button>`};
};
function mChkText(r){
  const doc=state.docs.find(d=>d.no===r.doc), gap=doc?mChkGap(doc):[], packs=r.packs.map(no=>MPACKS.find(k=>k.no===no)).filter(Boolean);
  const lines=mDocOuts(r.doc).map(([l,p])=>{const a=packs.filter(k=>k.plateId===p.id);if(!a.length)return '';const slit=jt(l)==='纵剪';
    return `${mPackName(l,p)} ${item(l.coilId).material}：${a.length} ${slit?'条':'包'}${slit?'':` ${a.reduce((t,k)=>t+k.pcs,0)} ${OUTU[jt(l)]}`} ${f3(mSumWt(a))} 吨（${a.map(k=>k.no).join('、')}）`}).filter(Boolean);
  r.spot.forEach(x=>lines.push(`现货 ${x.name} ${x.spec} ${x.material} ${x.origin}：${x.qty} ${x.unit} ${f3(x.wt)} 吨（${x.coilNo||'卡号 '+x.card}${x.manual?'，手工点数':''}）`));
  const done=!r.left.length&&!r.spotLeft.length&&!gap.length;
  return [`【发货清点】${r.customer} 销售订单 ${r.doc}`,`清点单 ${r.no} · ${dtstr(r.t)} · ${r.who}`,
    `本车 ${[packs.length&&`${r.spot.length?'成品 ':''}${packs.length} 包`,r.spot.length&&`现货 ${r.spot.length} 条`].filter(Boolean).join('、')}，${r.spot.length?'重量合计':'标签重量合计'} ${f3(r.wt)} 吨`,...lines.map((x,i)=>`${i+1}. ${x}`),...mWtText(r),
    r.left.length?`已入库还没装：${r.left.length} 包（${r.left.join('、')}）`:'',r.spotLeft.length?`现货还没发完：${r.spotLeft.map(x=>`${x.name} ${x.spec} 还差 ${x.lack} ${x.unit}`).join('；')}`:'',
    gap.length?`订单还${r.spot.length||mNsLines(doc).length?'发不了的':'没入库的'}：${mGapText(gap)}`:'',done&&r.spot.length?'这张订单已全部发完':'',r.agree?'订单要求整单齐套，客户已同意先发':''].filter(Boolean).join('\n');
}
const mChkSRec=x=>`<div class="ckr sp got"><i class="ckm">${IC.check}</i><div><code>${x.coilNo||'卡号 '+x.card}<em class="tag">现货</em></code><span>${esc(x.name)} ${esc(x.spec)} · ${x.qty} ${x.unit} · ${f3(x.wt)} 吨</span>${x.manual?'<span class="warnc">手工点数，没扫卡号</span>':''}</div><span class="loc">${esc(x.loc)}</span></div>`;
function mChkResPage(r){
  const doc=state.docs.find(d=>d.no===r.doc), gap=doc?mChkGap(doc):[], packs=r.packs.map(no=>MPACKS.find(k=>k.no===no)).filter(Boolean);
  const left=r.left.map(no=>MPACKS.find(k=>k.no===no)).filter(Boolean), nl=left.length+r.spotLeft.length, n=packs.length+r.spot.length, sp=r.spot.length||r.spotLeft.length;
  return {key:'chkres',html:mHd('清点完成',{back:'mChkBack',sub:`${esc(cshort(r.customer))} · ${r.doc}`,right:'<span class="chip ok">已记录</span>'})+`<main class="bd" id="pgBody">
    <div class="card ckc all"><div class="ckn"><b>${n}</b><span>${sp?`项已装车${packs.length&&r.spot.length?`（成品 ${packs.length} 包、现货 ${r.spot.length} 条）`:''}`:'包已装车'}</span><em>${sp?'重量合计':'标签重量合计'} ${f3(r.wt)} 吨</em></div>
      <div class="kvg" style="margin-top:8px">${mKv('清点单',r.no)}${mKv('清点人 · 时间',`${esc(r.who)} · ${dtstr(r.t)}`)}${mKv('没装的',nl?`${nl} ${sp?'项':'包'}`:'没有')}${mKv('拦下的',r.stop.length?`${r.stop.length} ${sp?'件':'包'}`:'没有')}</div>
      ${r.agree?'<div class="tip warn">订单要求整单齐套，客户已同意先发。已记到订单的操作记录里。</div>':''}
      ${gap.length?`<div class="tip">订单还${sp||mNsLines(doc).length?'发不了的':'没入库的'}：${mGapText(gap)}。</div>`:nl?'':`<div class="tip ok">${sp?'这张订单已全部发完。':'这张订单的加工成品已全部发完。'}</div>`}</div>
    ${mWtCard(r)}
    <div class="sec"><b>这一车装的</b><span>${sp?'成品按标签重量，现货按订单件重':'重量是标签上的'}</span></div>${packs.map(k=>mChkRow(k,{ok:true,cls:'got'})).join('')}${r.spot.map(mChkSRec).join('')}
    ${nl?`<div class="sec"><b>${sp?'能发还没装':'已入库还没装'}</b><span>下一车</span></div>${left.map(k=>mChkRow(k)).join('')}${r.spotLeft.map(x=>`<div class="ckr sp"><i class="ckm"></i><div><code>${x.coilNo||'卡号 '+x.card}<em class="tag">现货</em></code><span>${esc(x.name)} ${esc(x.spec)} · 还差 ${x.lack} ${x.unit}</span></div><span class="loc">${esc(x.loc)}</span></div>`).join('')}`:''}
    ${r.stop.length?`<div class="sec"><b>清点时拦下的</b><span>没有跟车走</span></div>${r.stop.map(x=>`<div class="ckr stop"><i class="ckm">${IC.x}</i><div><code>${esc(x.no)}</code><span>${esc(x.t)}</span></div><span class="chip bad">${MCKK[x.k]}</span></div>`).join('')}`:''}
  </main><footer class="ft"><button class="btn" data-act="mChkCopy">${IC.share}复制清点结果</button><button class="btn" data-act="mChkDocView">看订单</button><button class="btn pri blk" data-act="mChkBack">完成</button></footer>`};
}
/* 订单详情里的一张卡：这张订单发到哪了，从这里进清点 */
function mDocPackCard(d){
  if(d.type!=='订单')return ''; const outs=mDocOuts(d.no), sp=mSpotLines(d), ns=mNsLines(d); if(!outs.length&&!sp.length)return '';
  const due=mChkDue(d.no), spd=sp.filter(x=>x.rem>0), rd=mDocReady(d), wt=r3(mSumWt(due)+spd.reduce((t,x)=>t+x.rem*x.uw,0)), can=due.length||spd.length;
  const noPack=outs.filter(([l,p])=>jt(l)!=='激光'&&!MPACKS.some(k=>k.plateId===p.id)).length, recs=MCHKS.filter(r=>r.doc===d.no&&!r.void);
  return `<div class="card"><h4>发货进度<span class="muted">${outs.length?'成品按标签统计':'现货按清点记录'}</span></h4>
    ${outs.map(([l,p])=>{const g=mPackProg(l,p),u=OUTU[jt(l)];return `<div class="ckd"><b>${esc(mPackName(l,p))} × ${g.need} ${u}</b><span>${[g.out&&`已发货 ${g.out}`,g.inn&&`已入库 ${g.inn}`,g.wait&&`待入库 ${g.wait}`,g.rem&&`还没做 ${g.rem}`].filter(Boolean).join(' · ')||'还没开始做'}${g.bad?` · <span class="badc">次品 ${g.bad} ${u}，不算</span>`:''}</span></div>`}).join('')}
    ${sp.map(x=>`<div class="ckd"><b><em class="tag">现货</em>${esc(x.l.name)} ${esc(x.l.spec)} × ${x.l.qty} ${x.l.unit}</b><span>${x.l.shipQty?`已发货 ${x.l.shipQty}${x.rem?` · 还没发 ${x.rem}`:''}`:'在库，还没发'} · 卡号 ${x.l.card}</span></div>`).join('')}
    ${ns.map(l=>`<div class="ckd"><b><em class="tag ns">非现货</em>${esc(l.name)} ${esc(l.spec)} × ${l.qty} ${l.unit}</b><span>还没到货</span></div>`).join('')}
    <div class="tip ${rd[0]}">${rd[1]}</div>
    <button class="btn pri blk ckgo" data-act="mChk" data-no="${d.no}" ${can?'':'disabled'}>${IC.scan}${can?`发货清点 · 可发 ${[due.length&&`${spd.length?'成品 ':''}${due.length} 包`,spd.length&&`现货 ${spd.length} 条`].filter(Boolean).join('、')} / ${f3(wt)} 吨`:'现在没有可以发的'}</button>
    ${noPack&&d.status==='已审核'?`<button class="btn blk ckdemo" data-act="mPackDemo" data-no="${d.no}">原型演示：模拟车间已生产、仓库已入库</button>`:''}
    ${recs.length?`<div class="sec ckrs"><b>清点记录</b><span>点开看这一车装了什么、录磅单</span></div>${recs.map(r=>`<div class="ckd ckrec" data-act="mChkOpen" data-no="${r.no}"><b>${r.no} · ${dtstr(r.t)}</b>
      <span>${[r.packs.length&&`${r.spot.length?'成品 ':''}${r.packs.length} 包`,r.spot.length&&`现货 ${r.spot.length} 条`].filter(Boolean).join('、')} / ${f3(r.wt)} 吨 · ${mWtBrief(r)}</span></div>`).join('')}`:''}</div>`;
}
Object.assign(A,{
  mChk:el=>{const ds=el&&el.dataset||{};M.chk={doc:ds.no||'',ok:[],spot:{},stop:[],flash:null,last:null,agree:false,done:null,cands:null,dcands:null,pend:'',qman:false,kw:''};M.sheet=null;
    if(ds.pk)mChkGot(ds.pk);else render()},                /* 从刚扫到的一包进来：这一包直接算进去 */
  mChkPick:el=>{const ck=M.chk, p=ck.pend;Object.assign(ck,{doc:el.dataset.no,last:null,flash:null,dcands:null,pend:''});if(p)mChkGot(p);else render()},
  mChkSwap:()=>{Object.assign(M.chk,{doc:'',last:null,flash:null});render()},
  mChkSim:el=>{const c=el.dataset.c, ck=M.chk; if(c!=='*')return mChkGot(c);
    mChkDue(ck.doc).filter(k=>!ck.ok.includes(k.no)).forEach(k=>mChkGot(k.no))},
  mChkPk:el=>el.dataset.k==='s'?mChkGot(item(el.dataset.id).card):mChkGot('',MPACKS.find(k=>k.no===el.dataset.id)),
  mChkDel:(el,e)=>{e&&e.stopPropagation();const ck=M.chk;ck.ok=ck.ok.filter(x=>x!==el.dataset.id);ck.last={ok:null,no:el.dataset.id,t:'已移出，不算在这一车里'};ck.flash=null;render()},
  /* 现货：点一条手工点数 / 改数量 */
  mChkQOpen:el=>{const ck=M.chk;ck.qman=true;M.sheet={k:'chkQty',id:el.dataset.i};mRenderSheet();mChkQW();mDesk()},
  mChkQ:el=>{const inp=$('#ckQty'); if(!inp)return; const mx=+inp.dataset.max, d=el.dataset;
    inp.value=d.v?d.v:Math.min(mx,Math.max(1,(Math.floor(num(inp.value))||0)+(+d.d))); mChkQW()},
  mChkQOk:el=>{const ck=M.chk, doc=mChkDoc(), x=mSpotDue(doc).find(v=>v.i===+el.dataset.i), inp=$('#ckQty'); if(!x||!inp)return;
    const raw=inp.value.trim(), v=Math.floor(num(raw));
    if(!/^\d+$/.test(raw)||v<1){toast('数量填整数，至少 1','warn');inp.focus();return}
    if(v>x.rem){toast(`这一条这一车最多 ${x.rem} ${x.l.unit}（订单 ${x.l.qty}，已发 ${x.l.shipQty||0}）`,'warn',4000);inp.focus();return}
    const cur=ck.spot[x.i]; ck.spot[x.i]={qty:v,manual:cur?cur.manual:ck.qman}; M.sheet=null;
    mChkNote(true,x.l.card,x.l.coilNo||'卡号 '+x.l.card,`现货 ${x.l.name} ${x.l.spec} · ${v} ${x.l.unit} · ${f3(v*x.uw)} 吨${v<x.rem?`，订单上还剩 ${x.rem-v} ${x.l.unit}没装`:''}`)},
  mChkQDel:(el,e)=>{e&&e.stopPropagation();const ck=M.chk, doc=mChkDoc(), x=mSpotLines(doc).find(v=>v.i===+el.dataset.i);delete ck.spot[el.dataset.i];M.sheet=null;
    ck.last={ok:null,no:x?x.l.coilNo||'卡号 '+x.l.card:'',t:'已移出，不算在这一车里'};ck.flash=null;render()},
  mChkAgree:el=>{M.chk.agree=el.checked;mRenderSheet()},
  mChkGo:()=>{const el=$('#chkKw'), raw=(el?el.value:'').trim(), q=mNz(raw), ck=M.chk; if(!ck)return;
    if(q.length<4){toast('至少输 4 位','warn');el&&el.focus();return}
    const go=c=>c.k==='p'?mChkGot(raw,MPACKS.find(k=>k.no===c.id)):mChkGot(item(c.id).card);
    const hit=mScanResolve(raw); if(hit)return go(hit);
    const doc=mChkDoc(), mine=new Set(doc?mSpotLines(doc).map(x=>x.it.id):[]), sk=s=>({k:'s',id:s.id,keys:[mNz(s.coilNo),mNz(s.card)].filter(Boolean)});
    /* 手输：先在成品包和这张订单的现货卡号里找；都没有再到全部库存里找，找到的多半是拿错的货，交给上面的规则去拦 */
    const find=pool=>{const has=f=>pool.filter(x=>x.keys.some(f)), a=has(x=>x.endsWith(q));return a.length?a:has(x=>x.includes(q))};
    let c=find([...MPACKS.filter(mPackCtx).map(k=>({k:'p',id:k.no,keys:[mNz(k.no)]})),...STOCK.filter(s=>mine.has(s.id)).map(sk)]);
    if(!c.length)c=find(STOCK.filter(s=>!mine.has(s.id)).map(sk));
    const own=x=>x.k==='s'?mine.has(x.id):mPackCtx(MPACKS.find(k=>k.no===x.id)).docNo===ck.doc; c=[...c.filter(own),...c.filter(x=>!own(x))];      /* 这张订单的排前面 */
    if(c.length===1)return go(c[0]);
    if(!c.length)return mChkGot(raw);
    Object.assign(ck,{kw:raw,cands:c.slice(0,6).map(x=>({k:x.k,id:x.id})),flash:null,last:null});render()},
  mChkDone:()=>{
    const ck=M.chk, doc=mChkDoc(); if(!ck||!doc||ck.done)return;
    const s=mChkSum(ck), gap=mChkGap(doc); if(!s.n)return;
    if(doc.status!=='已审核')return toast('订单还没审核通过，不能发货','warn');
    if(doc.ship==='kit'&&(s.lack||gap.length)&&!ck.agree)return toast('订单要求整单齐套：先勾选「客户已同意这一车先发」','warn');
    const t=now(), no=`QD${dstr(t).replace(/-/g,'')}-${String(MCHKS.length+1).padStart(3,'0')}`, who=state.ch.salesman, loc=x=>`${x.it.wh} ${x.it.loc||''}`.trim();
    const r={no,doc:doc.no,customer:doc.customer,t,who,packs:s.got.map(k=>k.no).sort(),wt:s.wt,left:s.left.map(k=>k.no),stop:ck.stop.slice(),agree:doc.ship==='kit'&&ck.agree,
      spot:s.spGot.map(x=>({i:x.i,itemId:x.it.id,card:x.l.card,coilNo:x.l.coilNo,name:x.l.name,spec:x.l.spec,material:x.l.material,origin:x.l.origin,qty:x.qty,unit:x.l.unit,wt:x.wt,manual:x.manual,loc:loc(x)})),
      spotLeft:s.spLeft.map(x=>({card:x.l.card,coilNo:x.l.coilNo,name:x.l.name,spec:x.l.spec,lack:x.rem-x.qty,unit:x.l.unit,loc:loc(x)}))};
    s.got.forEach(k=>{k.st='out';k.outNo=no;k.outT=t;k.chk=true});
    s.spGot.forEach(x=>{x.l.shipQty=(x.l.shipQty||0)+x.qty;x.it.reservedPcs=Math.max(0,x.it.reservedPcs-x.qty)});      /* 货出了库：已发数量加上，销售占用减掉 */
    const nl=r.left.length+r.spotLeft.length, sp=s.sp.length;
    doc.log.push({t,who,chk:true,text:`发货清点 ${no}：装车 ${[r.packs.length&&`${r.packs.length} 包`,r.spot.length&&`现货 ${r.spot.length} 条`].filter(Boolean).join(' + ')} / ${f3(r.wt)} 吨${nl?(sp?`，能发的还有 ${nl} 项没装完`:`，已入库还有 ${nl} 包没装`):''}${r.stop.length?`，拦下 ${r.stop.length} ${sp?'件':'包'}`:''}${r.spot.some(x=>x.manual)?'，有现货是手工点数':''}${r.agree?'；订单要求整单齐套，客户同意先发':''}`});
    MCHKS.push(r); ck.done=r; M.sheet=null; render(); toast(`清点完成，${r.packs.length+r.spot.length} ${sp?'项':'包'}记为已发货`,'ok')},
  mChkCopy:()=>{const r=M.chk&&M.chk.done;if(!r)return;copyText(mChkText(r));toast('已复制清点结果，可以粘贴到微信发给客户、司机或仓库','ok',4000)},
  mChkDocView:()=>{const r=M.chk&&M.chk.done;if(!r)return;M.chk=null;M.scan=null;A.viewDoc({dataset:{no:r.doc}})},
  mChkBack:()=>{const ck=M.chk; if(!ck)return; const n=ck.ok.length+Object.keys(ck.spot).length, sp=Object.keys(ck.spot).length;
    if(ck.done||!n&&!ck.stop.length){M.chk=null;return render()}
    confirmBox('退出清点？',`已经扫了 ${n} ${sp?'项':'包'}${ck.stop.length?`、拦下 ${ck.stop.length} ${sp?'件':'包'}`:''}，还没点「完成清点」。退出后这次扫的不保留。`,()=>{M.chk=null;closeModal();render()},'退出','danger')},
  mPackDemo:el=>{const d=state.docs.find(x=>x.no===el.dataset.no); if(!d)return; const n=mPackMake(d); render(); toast(n?`演示：已模拟 ${n} 包成品下线入库，可以扫码、清点了`:'这张订单没有需要模拟的加工成品','ok',4000)},
});
/* 演示清点发掉的货放回去（目录跳转前用） */
function mChkUndoAll(){
  if(!MCHKS.length)return;
  MCHKS.filter(r=>!r.void).forEach(r=>{const d=state.docs.find(x=>x.no===r.doc); r.spot.forEach(x=>{const l=d&&d.lines[x.i], it=item(x.itemId); if(l)l.shipQty=Math.max(0,(l.shipQty||0)-x.qty); if(it)it.reservedPcs+=x.qty})});
  MCHKS.length=0; MPACKS.length=0; mPackSeed(); state.docs.forEach(d=>{d.log=(d.log||[]).filter(x=>!x.chk)});
}
window.addEventListener('keydown',e=>{const id=e.target&&e.target.id; if(e.key!=='Enter'||id!=='chkKw'&&id!=='ckQty')return; e.stopPropagation(); e.preventDefault();
  if(id==='chkKw')A.mChkGo();else{const b=$('#sheet [data-act="mChkQOk"]');b&&A.mChkQOk(b)}},true);
window.addEventListener('input',e=>{if(e.target&&e.target.id==='ckQty')mChkQW()},true);
