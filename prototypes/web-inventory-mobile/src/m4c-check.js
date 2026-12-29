/* ---------- 发货清点：装车时逐包扫成品标签，对着一张销售订单核对 ----------
 * 要拦的三件事：混进别家的货（成品库里同规格的板看上去一样，只有标签不同）、漏装、把不能发的装上车（次品、没入库、已经发过的）。
 * 应发 = 这张订单已入库的成品包。清点完成后这些包记为已发货，订单的操作记录里留一条。
 * 成品包数据是演示另编的（见 m4b-pack.js）。正式版里清点结果和仓库的出库单应该是同一件事。 */
const MCHKS=[];
const mDocPacks=no=>MPACKS.filter(pk=>{const x=mPackCtx(pk);return x&&x.docNo===no});
const mChkDue=no=>mDocPacks(no).filter(pk=>pk.st==='in');
const mChkDocs=()=>state.docs.filter(d=>d.type==='订单'&&mChkDue(d.no).length);
const mChkDoc=()=>M.chk&&M.chk.doc&&state.docs.find(d=>d.no===M.chk.doc);
const mPkU=pk=>jt(lockById(pk.lockId))==='纵剪'?'条':'包';
const mSumWt=a=>r3(a.reduce((s,k)=>s+k.wt,0));
/* 这张订单还没齐的加工成品：还差多少没入库 */
function mChkGap(doc){
  return mDocOuts(doc.no).map(([l,p])=>{const g=mPackProg(l,p);return g.ready?null:{name:mPackName(l,p),u:OUTU[jt(l)],lack:g.need-g.inn-g.out,wait:g.wait,rem:g.rem}}).filter(Boolean);
}
const mGapText=gap=>gap.map(x=>`${x.name} 还差 ${x.lack} ${x.u}没入库（${[x.wait&&`${x.wait} ${x.u}待入库`,x.rem&&`${x.rem} ${x.u}没做`].filter(Boolean).join('，')}）`).join('；');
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
const MCKK={other:'别家的货',wait:'还没入库',bad:'次品',out:'已经发过',raw:'不是成品',miss:'对不上的码'};
/* 扫到一个码。tg：手输时已经定位到的那一包 */
function mChkGot(code,tg){
  const ck=M.chk; if(!ck||ck.done)return;
  ck.cands=null; ck.kw='';
  const pk=tg||mPackFind(code), it=pk?null:mScanFind(code);
  const buzz=ok=>{try{navigator.vibrate&&navigator.vibrate(ok?40:[120,60,120])}catch(e){}};
  const stop=(no,k,t)=>{ck.stop=ck.stop.filter(x=>x.no!==no);ck.stop.unshift({no,k,t});ck.flash={ok:false,t:'不要装：'+MCKK[k]};ck.last={ok:false,no,t};buzz(false);render()};
  if(!pk){
    if(!ck.doc){ck.flash={ok:false,t:it?'这是原料，不是成品':'对不上的码'};ck.last={ok:false,no:it?srcName(it):String(code),t:it?'是原料，不是成品包。扫这一车上任意一包成品，才知道清点哪张订单。':'系统里没有这个号。换一包再扫，或者在下面直接点订单。'};buzz(false);return render()}
    return it?stop(srcName(it),'raw',`是原料（${it.sub} ${it.spec} · 卡号 ${it.card}），不是这张订单的成品包`)
      :stop(String(code).slice(0,24),'miss','系统里没有这个号：可能不是本公司的货，或者标签不对。先不要装');
  }
  const x=mPackCtx(pk); if(!x)return;
  if(!ck.doc){if(!x.doc){ck.flash={ok:false,t:'找不到订单'};ck.last={ok:false,no:pk.no,t:'这一包还没有对应的销售订单，没法按订单清点'};return render()}ck.doc=x.docNo}                        /* 还没定订单：扫到的第一包是哪张订单的，就清点哪张 */
  const doc=mChkDoc();
  if(x.docNo!==ck.doc){
    const same=doc&&x.l.customer===doc.customer, spec=mDocOuts(ck.doc).some(([l,p])=>mPackName(l,p)===mPackName(x.l,x.p));
    return stop(pk.no,'other',`${same?`是 ${cshort(x.l.customer)} 另一张订单 ${x.docNo} 的货，不在这一车`:`是 ${cshort(x.l.customer)} 的货（${x.docNo}）`}${spec?'。规格和这张订单的一样，最容易拿混':''}`);
  }
  if(pk.st==='wait')return stop(pk.no,'wait',`刚下线还没入库（${pk.line.split(' · ')[0]}下料区），先让仓库扫码入库再装`);
  if(pk.st==='bad')return stop(pk.no,'bad',`次品（${pk.why}），不能发给客户`);
  if(pk.st==='out')return stop(pk.no,'out',`${dtstr(pk.outT)} 已经发过了（${pk.outNo}）。看看是不是标签贴重了，或者货退回来了`);
  if(ck.ok.includes(pk.no)){ck.flash={ok:true,t:pk.no+' 扫过了'};ck.last={ok:true,no:pk.no,t:'这一包已经扫过了，没有重复计数'};buzz(true);return render()}
  ck.ok.unshift(pk.no); ck.stop=ck.stop.filter(s=>s.no!==pk.no);
  ck.flash={ok:true,t:pk.no}; ck.last={ok:true,no:pk.no,t:`${mPackName(x.l,x.p)} · ${pk.pcs} ${OUTU[x.j.type]} · ${f3(pk.wt)} 吨`}; buzz(true); render();
}
/* 这一车的账：应发、已扫、没扫到，按成品分组 */
function mChkSum(ck){
  const due=mChkDue(ck.doc), got=due.filter(k=>ck.ok.includes(k.no)), left=due.filter(k=>!ck.ok.includes(k.no));
  const grp=mDocOuts(ck.doc).map(([l,p])=>{const d=due.filter(k=>k.plateId===p.id);return {l,p,u:OUTU[jt(l)],slit:jt(l)==='纵剪',due:d,got:d.filter(k=>ck.ok.includes(k.no))}}).filter(g=>g.due.length);
  return {due,got,left,grp};
}
const mChkSims=ck=>{
  const qr=pk=>{const x=mPackCtx(pk);return `${pk.no}|${outSpec(x.l,x.p)}|${pk.wt}|${pk.wo}`}, mine=mDocPacks(ck.doc), st=s=>mine.find(k=>k.st===s);
  const next=mine.filter(k=>k.st==='in'&&!ck.ok.includes(k.no)), oth=MPACKS.find(k=>{const x=mPackCtx(k);return x&&x.docNo!==ck.doc&&k.st==='in'}), raw=STOCK.find(s=>s.isCoil&&s.availPcs>0);
  return [next[0]&&[qr(next[0]),'这张订单的下一包',next[0].no], next.length>1&&['*','剩下的全部扫完',`${next.length} 包 · 演示用`], oth&&[qr(oth),'别家的包',oth.no],
    st('wait')&&[qr(st('wait')),'还没入库的',st('wait').no], st('bad')&&[qr(st('bad')),'次品',st('bad').no], st('out')&&[qr(st('out')),'已经发过的',st('out').no],
    raw&&[raw.coilNo,'原料卷',raw.coilNo], ['H26B9999999','对不上的码','H26B9999999']].filter(Boolean);
};
const mChkSimHTML=a=>`<div class="simg">${a.map(([c,t,s])=>`<button class="simc" data-act="mChkSim" data-c="${esc(c)}"><b>${t}</b><small>${esc(s)}</small></button>`).join('')}</div>`;
const mChkView=(ck,tp)=>{const fl=ck.flash;return `<div class="scv sm"><div class="fr"><i></i><i></i><i></i><i></i><u class="ln"></u></div>${fl?`<span class="fl ${fl.ok?'ok':'no'}">${fl.ok?IC.check:IC.x}${esc(fl.t)}</span>`:''}<span class="tp">${tp}</span></div>
  ${ck.last?`<div class="cklast ${ck.last.ok===true?'ok':ck.last.ok===false?'no':''}"><code>${esc(ck.last.no)}</code><span>${esc(ck.last.t)}</span></div>`:''}`};
const mChkRow=(pk,o={})=>{const x=mPackCtx(pk);return `<div class="ckr ${o.cls||''}" ${o.plain?'':`data-act="mPack" data-id="${pk.no}"`}><i class="ckm">${o.ok?IC.check:''}</i><div><code>${pk.no}</code><span>${esc(mPackName(x.l,x.p))} · ${pk.pcs} ${OUTU[x.j.type]} · ${f3(pk.wt)} 吨</span></div>
  ${o.del?`<button class="xb t" data-act="mChkDel" data-id="${pk.no}">移出</button>`:`<span class="loc">${esc(pk.loc||'')}</span>`}</div>`};
/* 还没定清点哪张订单：扫一包，或者直接点订单 */
function mChkPickPage(ck){
  const ds=mChkDocs(), sims=ds.map(d=>{const pk=mChkDue(d.no)[0], x=mPackCtx(pk);return [`${pk.no}|${outSpec(x.l,x.p)}|${pk.wt}|${pk.wo}`,cshort(d.customer)+'的一包',pk.no]});
  return {key:'chk',html:mHd('发货清点',{back:'mChkBack',sub:'先定清点哪张订单'})+`<main class="bd" id="pgBody">
    ${mChkView(ck,'扫这一车上任意一包，按它所在的订单清点')}
    <div class="sim"><h6>原型演示：这里没有接摄像头，点一张示例标签当作扫到</h6>${mChkSimHTML(sims)}</div>
    <div class="sec"><b>或者直接点订单</b><span>有成品已入库、可以发的</span></div>
    ${ds.map(d=>{const due=mChkDue(d.no), gap=mChkGap(d);
      return `<div class="sl" data-act="mChkPick" data-no="${d.no}"><div class="sl-1"><b>${esc(cshort(d.customer))}</b>${d.ship?`<span class="chip ${d.ship==='kit'?'warn':''}">${shipName(d.ship)}</span>`:''}${gap.length?'<span class="chip">部分入库</span>':'<span class="chip ok">已齐</span>'}</div>
        <div class="sl-2">${d.no} · 交货 ${d.dueDate} · ${d.delivery}</div><div class="sl-2">已入库可发 ${due.length} 包 / ${f3(mSumWt(due))} 吨</div></div>`}).join('')||'<div class="tip">现在没有已入库、等着发的成品。</div>'}
  </main>`};
}
function mChkPage(){
  const ck=M.chk; if(ck.done)return mChkResPage(ck.done);
  const doc=mChkDoc(); if(!doc)return mChkPickPage(ck);
  const s=mChkSum(ck), n=s.got.length, all=s.due.length&&!s.left.length, gate=mChkGate(doc);
  const cnt=a=>a.length, pcs=a=>a.reduce((t,k)=>t+k.pcs,0);
  return {key:'chkrun',html:mHd('发货清点',{back:'mChkBack',sub:`${esc(cshort(doc.customer))} · ${doc.no}`,right:n||ck.stop.length?'':'<button class="hbtn" data-act="mChkSwap">换订单</button>'})
    +`<main class="bd" id="pgBody">
      ${mChkView(ck,'扫到一包响一下，接着扫下一包')}
      <div class="card ckc ${all?'all':''}"><div class="ckn"><b>${n}</b><span>/ ${cnt(s.due)} 包已扫</span><em>${f3(mSumWt(s.got))} / ${f3(mSumWt(s.due))} 吨</em></div>
        <div class="abar sm"><div class="c1" style="width:${s.due.length?n/s.due.length*100:0}%"></div></div>
        ${s.grp.map(g=>`<div class="ckg"><span>${esc(mPackName(g.l,g.p))}</span><b class="${g.got.length===g.due.length?'okc':''}">${cnt(g.got)}/${cnt(g.due)} ${g.slit?'条':'包'}${g.slit?'':` · ${pcs(g.got)}/${pcs(g.due)} ${g.u}`}</b></div>`).join('')}
        ${s.due.length?'':'<div class="tip bad">这张订单现在没有已入库的成品包，没有可以装的。</div>'}
        ${gate.map(([c,t])=>`<div class="tip ${c}">${t}</div>`).join('')}</div>
      <div class="sim"><h6>原型演示：点一张示例标签当作扫到</h6>${mChkSimHTML(mChkSims(ck))}</div>
      <div class="scin"><input class="in" id="chkKw" autocomplete="off" autocapitalize="characters" enterkeyhint="search" placeholder="看不清？输标签号后 4 位" value="${esc(ck.kw||'')}"><button class="btn" data-act="mChkGo">查</button></div>
      ${ck.cands?`<div class="sec"><b>对得上的有 ${ck.cands.length} 包</b><span>点一包</span></div>${ck.cands.map(no=>{const pk=MPACKS.find(k=>k.no===no), x=mPackCtx(pk);return `<div class="ckr" data-act="mChkPk" data-id="${no}"><i class="ckm"></i><div><code>${no}</code><span>${esc(cshort(x.l.customer))} · ${esc(mPackName(x.l,x.p))}</span></div><span class="chip ${MPST[pk.st][0]}">${MPST[pk.st][1]}</span></div>`}).join('')}`:''}
      ${ck.stop.length?`<div class="sec"><b class="badc">拦下 ${ck.stop.length} 包，不要装</b><span>卸下来放回原处</span></div>${ck.stop.map(x=>`<div class="ckr stop" ${MPACKS.some(k=>k.no===x.no)?`data-act="mPack" data-id="${x.no}"`:''}><i class="ckm">${IC.x}</i><div><code>${esc(x.no)}</code><span>${esc(x.t)}</span></div><span class="chip bad">${MCKK[x.k]}</span></div>`).join('')}`:''}
      ${s.left.length?`<div class="sec"><b>还没扫到 ${s.left.length} 包</b><span>右边是库位</span></div>${s.left.map(k=>mChkRow(k)).join('')}`:''}
      ${n?`<div class="sec"><b>已扫到 ${n} 包</b><span>装错卸下来的点「移出」</span></div>${ck.ok.map(no=>s.got.find(k=>k.no===no)).filter(Boolean).map(k=>mChkRow(k,{ok:true,del:true,cls:'got'})).join('')}`:''}
    </main><footer class="ft selbar"><span class="st">${all?'<b class="okc">应发的都扫到了</b>':n?`还差 <b>${s.left.length}</b> 包`:'还没扫'}<small>${ck.stop.length?`拦下 ${ck.stop.length} 包`:n?`${f3(mSumWt(s.got))} 吨`:'扫一包记一包'}</small></span>
      <button class="btn pri" data-act="mSheet" data-k="chkDone" ${n?'':'disabled'}>完成清点</button></footer>`};
}
/* 完成前再看一眼：装了多少、哪些没装、拦下的是不是都卸了 */
MS.chkDone=()=>{
  const ck=M.chk, doc=mChkDoc(); if(!ck||ck.done||!doc)return null;
  const s=mChkSum(ck), gap=mChkGap(doc), part=s.left.length||gap.length, need=doc.ship==='kit'&&part, blocked=doc.status!=='已审核';
  const by={}; ck.stop.forEach(x=>by[x.k]=(by[x.k]||0)+1);
  return {title:'完成清点',body:`<div class="ckn"><b>${s.got.length}</b><span>包装车</span><em>标签重量合计 ${f3(mSumWt(s.got))} 吨</em></div>
      ${s.grp.filter(g=>g.got.length).map(g=>`<div class="ckg"><span>${esc(mPackName(g.l,g.p))}</span><b>${g.got.length} ${g.slit?'条':'包'}${g.slit?'':` · ${g.got.reduce((t,k)=>t+k.pcs,0)} ${g.u}`} · ${f3(mSumWt(g.got))} 吨</b></div>`).join('')}
      ${s.left.length?`<div class="sec"><b class="warnc">库里还有 ${s.left.length} 包没扫到</b><span>是装不下，还是漏了？</span></div>${s.left.map(k=>mChkRow(k,{plain:true})).join('')}`:'<div class="tip ok">这张订单已入库的包都扫到了，没有漏的。</div>'}
      ${ck.stop.length?`<div class="tip bad">拦下过 ${ck.stop.length} 包（${Object.keys(by).map(k=>`${MCKK[k]} ${by[k]}`).join('、')}）。确认都已经卸下来，没有跟车走。</div>`:''}
      ${gap.length?`<div class="tip ${doc.ship==='kit'?'warn':''}">订单还有没入库的：${mGapText(gap)}。</div>`:''}
      ${blocked?`<div class="tip bad">订单还是「${doc.status}」，审核通过之前不能发货。</div>`:''}
      ${need&&!blocked?`<label class="ck card ckag"><input type="checkbox" data-act="mChkAgree" ${ck.agree?'checked':''}>订单要求整单齐套。客户已同意这一车先发，不等齐</label>`:''}
      <div class="tip">确认后：这 ${s.got.length} 包记为已发货，订单的操作记录里留一条清点记录。标签重量合计可以和过磅重量对一下。</div>`,
    foot:`<button class="btn blk" data-act="mClose">继续扫</button><button class="btn pri blk" data-act="mChkDone" ${blocked||(need&&!ck.agree)?'disabled':''}>确认，这一车就这些</button>`};
};
function mChkText(r){
  const doc=state.docs.find(d=>d.no===r.doc), gap=doc?mChkGap(doc):[], packs=r.packs.map(no=>MPACKS.find(k=>k.no===no)).filter(Boolean);
  const lines=mDocOuts(r.doc).map(([l,p])=>{const a=packs.filter(k=>k.plateId===p.id);if(!a.length)return '';const slit=jt(l)==='纵剪';
    return `${mPackName(l,p)} ${item(l.coilId).material}：${a.length} ${slit?'条':'包'}${slit?'':` ${a.reduce((t,k)=>t+k.pcs,0)} ${OUTU[jt(l)]}`} ${f3(mSumWt(a))} 吨（${a.map(k=>k.no).join('、')}）`}).filter(Boolean);
  return [`【发货清点】${r.customer} 销售订单 ${r.doc}`,`清点单 ${r.no} · ${dtstr(r.t)} · ${r.who}`,`本车 ${packs.length} 包，标签重量合计 ${f3(r.wt)} 吨`,...lines.map((x,i)=>`${i+1}. ${x}`),
    r.left.length?`已入库还没装：${r.left.length} 包（${r.left.join('、')}）`:'',gap.length?`订单还没入库的：${mGapText(gap)}`:(!r.left.length?'这张订单的加工成品已全部发完':''),r.agree?'订单要求整单齐套，客户已同意先发':''].filter(Boolean).join('\n');
}
function mChkResPage(r){
  const doc=state.docs.find(d=>d.no===r.doc), gap=doc?mChkGap(doc):[], packs=r.packs.map(no=>MPACKS.find(k=>k.no===no)).filter(Boolean);
  const left=r.left.map(no=>MPACKS.find(k=>k.no===no)).filter(Boolean);
  return {key:'chkres',html:mHd('清点完成',{back:'mChkBack',sub:`${esc(cshort(r.customer))} · ${r.doc}`,right:'<span class="chip ok">已记录</span>'})+`<main class="bd" id="pgBody">
    <div class="card ckc all"><div class="ckn"><b>${packs.length}</b><span>包已装车</span><em>标签重量合计 ${f3(r.wt)} 吨</em></div>
      <div class="kvg" style="margin-top:8px">${mKv('清点单',r.no)}${mKv('清点人 · 时间',`${esc(r.who)} · ${dtstr(r.t)}`)}${mKv('没装的',left.length?`${left.length} 包`:'没有')}${mKv('拦下的',r.stop.length?`${r.stop.length} 包`:'没有')}</div>
      ${r.agree?'<div class="tip warn">订单要求整单齐套，客户已同意先发。已记到订单的操作记录里。</div>':''}
      ${gap.length?`<div class="tip">订单还没入库的：${mGapText(gap)}。</div>`:left.length?'':'<div class="tip ok">这张订单的加工成品已全部发完。</div>'}</div>
    <div class="sec"><b>这一车装的</b><span>过磅后和标签重量对一下</span></div>${packs.map(k=>mChkRow(k,{ok:true,cls:'got'})).join('')}
    ${left.length?`<div class="sec"><b>已入库还没装</b><span>下一车</span></div>${left.map(k=>mChkRow(k)).join('')}`:''}
    ${r.stop.length?`<div class="sec"><b>清点时拦下的</b><span>没有跟车走</span></div>${r.stop.map(x=>`<div class="ckr stop"><i class="ckm">${IC.x}</i><div><code>${esc(x.no)}</code><span>${esc(x.t)}</span></div><span class="chip bad">${MCKK[x.k]}</span></div>`).join('')}`:''}
  </main><footer class="ft"><button class="btn" data-act="mChkCopy">${IC.share}复制清点结果</button><button class="btn" data-act="mChkDocView">看订单</button><button class="btn pri blk" data-act="mChkBack">完成</button></footer>`};
}
/* 订单详情里的一张卡：加工成品发到哪了，从这里进清点 */
function mDocPackCard(d){
  if(d.type!=='订单')return ''; const outs=mDocOuts(d.no); if(!outs.length||!mDocPacks(d.no).length)return '';
  const due=mChkDue(d.no), rd=mDocReady(d);
  return `<div class="card"><h4>加工成品 · 发货<span class="muted">按成品标签统计</span></h4>
    ${outs.map(([l,p])=>{const g=mPackProg(l,p),u=OUTU[jt(l)];return `<div class="ckd"><b>${esc(mPackName(l,p))} × ${g.need} ${u}</b><span>${[g.out&&`已发货 ${g.out}`,g.inn&&`已入库 ${g.inn}`,g.wait&&`待入库 ${g.wait}`,g.rem&&`还没做 ${g.rem}`].filter(Boolean).join(' · ')||'还没开始做'}${g.bad?` · <span class="badc">次品 ${g.bad} ${u}，不算</span>`:''}</span></div>`}).join('')}
    <div class="tip ${rd[0]}">${rd[1]}</div>
    <button class="btn pri blk ckgo" data-act="mChk" data-no="${d.no}" ${due.length?'':'disabled'}>${IC.scan}${due.length?`发货清点 · 可发 ${due.length} 包 / ${f3(mSumWt(due))} 吨`:'现在没有已入库可发的包'}</button></div>`;
}
Object.assign(A,{
  mChk:el=>{const ds=el&&el.dataset||{};M.chk={doc:ds.no||'',ok:[],stop:[],flash:null,last:null,agree:false,done:null,cands:null,kw:''};M.sheet=null;
    if(ds.pk)mChkGot(ds.pk);else render()},                /* 从刚扫到的一包进来：这一包直接算进去 */
  mChkPick:el=>{M.chk.doc=el.dataset.no;M.chk.last=null;M.chk.flash=null;render()},
  mChkSwap:()=>{Object.assign(M.chk,{doc:'',last:null,flash:null});render()},
  mChkSim:el=>{const c=el.dataset.c, ck=M.chk; if(c!=='*')return mChkGot(c);
    mChkDue(ck.doc).filter(k=>!ck.ok.includes(k.no)).forEach(k=>mChkGot(k.no))},
  mChkPk:el=>mChkGot('',MPACKS.find(k=>k.no===el.dataset.id)),
  mChkDel:(el,e)=>{e&&e.stopPropagation();const ck=M.chk;ck.ok=ck.ok.filter(x=>x!==el.dataset.id);ck.last={ok:null,no:el.dataset.id,t:'已移出，不算在这一车里'};ck.flash=null;render()},
  mChkAgree:el=>{M.chk.agree=el.checked;mRenderSheet()},
  mChkGo:()=>{const el=$('#chkKw'), raw=(el?el.value:'').trim(), q=mNz(raw), ck=M.chk; if(!ck)return;
    if(q.length<4){toast('至少输 4 位','warn');el&&el.focus();return}
    const hit=mPackFind(raw); if(hit)return mChkGot(raw,hit);
    let c=MPACKS.filter(k=>mPackCtx(k)&&mNz(k.no).endsWith(q)); if(!c.length)c=MPACKS.filter(k=>mPackCtx(k)&&mNz(k.no).includes(q));
    if(c.length===1)return mChkGot(raw,c[0]);
    if(!c.length)return mChkGot(raw);
    Object.assign(ck,{kw:raw,cands:c.slice(0,6).map(k=>k.no),flash:null,last:null});render()},
  mChkDone:()=>{
    const ck=M.chk, doc=mChkDoc(); if(!ck||!doc||ck.done)return;
    const s=mChkSum(ck), gap=mChkGap(doc); if(!s.got.length)return;
    if(doc.status!=='已审核')return toast('订单还没审核通过，不能发货','warn');
    if(doc.ship==='kit'&&(s.left.length||gap.length)&&!ck.agree)return toast('订单要求整单齐套：先勾选「客户已同意这一车先发」','warn');
    const t=now(), no=`QD${dstr(t).replace(/-/g,'')}-${String(MCHKS.length+1).padStart(3,'0')}`, who=state.ch.salesman;
    const r={no,doc:doc.no,customer:doc.customer,t,who,packs:s.got.map(k=>k.no).sort(),wt:mSumWt(s.got),left:s.left.map(k=>k.no),stop:ck.stop.slice(),agree:doc.ship==='kit'&&ck.agree};
    s.got.forEach(k=>{k.st='out';k.outNo=no;k.outT=t;k.chk=true});
    doc.log.push({t,who,chk:true,text:`发货清点 ${no}：装车 ${r.packs.length} 包 / ${f3(r.wt)} 吨${r.left.length?`，已入库还有 ${r.left.length} 包没装`:''}${r.stop.length?`，拦下 ${r.stop.length} 包`:''}${r.agree?'；订单要求整单齐套，客户同意先发':''}`});
    MCHKS.push(r); ck.done=r; M.sheet=null; render(); toast(`清点完成，${r.packs.length} 包记为已发货`,'ok')},
  mChkCopy:()=>{const r=M.chk&&M.chk.done;if(!r)return;copyText(mChkText(r));toast('已复制清点结果，可以粘贴到微信发给客户、司机或仓库','ok',4000)},
  mChkDocView:()=>{const r=M.chk&&M.chk.done;if(!r)return;M.chk=null;M.scan=null;A.viewDoc({dataset:{no:r.doc}})},
  mChkBack:()=>{const ck=M.chk; if(!ck)return;
    if(ck.done||!ck.ok.length&&!ck.stop.length){M.chk=null;return render()}
    confirmBox('退出清点？',`已经扫了 ${ck.ok.length} 包${ck.stop.length?`、拦下 ${ck.stop.length} 包`:''}，还没点「完成清点」。退出后这次扫的不保留。`,()=>{M.chk=null;closeModal();render()},'退出','danger')},
});
window.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='chkKw'){e.stopPropagation();e.preventDefault();A.mChkGo()}},true);
