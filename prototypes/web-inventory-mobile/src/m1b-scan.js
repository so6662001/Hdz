/* ---------- 扫码：在仓库对着标签扫，直接打开这一卷 / 这一包 ----------
 * 原料（卷、板、型材的标签）扫一个：出货品详情，当场锁卷 / 加入清单 / 去录明细。
 * 成品（开平板、纵剪条报工时贴的标签）：出这一包是哪张订单的、哪个卷出的、这种成品做到哪了，见 m4b-pack.js。
 * 连续扫：扫到的自动选上，扫完一起锁卷（多卷合并成一张加工单）或加入清单；追加锁卷时也能用。
 * 原型没有接摄像头，用「示例标签」代替；认码、判断、后面的动作都是真的。 */
IC.scan='<svg viewBox="0 0 16 16"><path d="M1.5 1.5h4V3H3v2.5H1.5zM10.5 1.5h4v4H13V3h-2.5zM1.5 10.5H3V13h2.5v1.5h-4zM13 10.5h1.5v4h-4V13H13zM1 7.25h14v1.5H1z"/></svg>';
const mNz=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'');
/* 标签上读出来的可能只是卷号 / 卡号，也可能是钢厂的一长串（卷号|材质|规格|重量）：拆开逐段去库存里对 */
function mScanFind(code){
  for(const t of String(code).toUpperCase().split(/[\s|,;，；]+/).filter(Boolean)){
    const it=STOCK.find(s=>s.coilNo.toUpperCase()===t||s.card.toUpperCase()===t); if(it)return it;
  }
  return null;
}
function mScanStat(it){
  const st=statusOf(it), l=lockOf(it.id);
  if(state.sel.has(it.id))return ['pri','已选上'];
  if(st==='lock')return ['lock',`已被 ${esc(cshort(l.customer))} 锁定`];
  if(st==='transit')return ['warn',it.isCoil?'在途 · 可预锁':'在途'];
  if(st==='zero')return ['','无可用'];
  return ['ok',canLock(it)?'可售 · 可锁卷':canCut(it)?'可售 · 可切割':'可售'];
}
/* 连续扫时这一条为什么选不上 */
function mScanWhy(it,aj){
  const l=lockOf(it.id);
  if(l)return `已被 ${cshort(l.customer)} 锁定（${jobOf(l).no}），没有选上`;
  if(aj)return canLock(it)?'':`加工单 ${aj.no} 只能追加热轧卷，没有选上`;
  return selectable(it)?'':'没有可用库存，没有选上';
}
/* 码对上的是什么：成品包（p）还是库存里的货（s）。成品标签号带生产加工单号，和卷号、卡号不会重 */
function mScanResolve(code){
  const pk=mPackFind(code); if(pk)return {k:'p',id:pk.no};
  const it=mScanFind(code); return it?{k:'s',id:it.id}:null;
}
/* 扫到一个码之后。tg：手输时已经定位到的那一条；不传就按码去找 */
function mScanGot(code,tg){
  const sc=M.scan; if(!sc)return;
  if(tg===undefined)tg=mScanResolve(code);
  sc.cands=null; sc.miss=''; sc.kw='';
  try{navigator.vibrate&&navigator.vibrate(tg?40:[60,60,60])}catch(e){}
  if(!tg){sc.miss=String(code);sc.flash={ok:false,t:'库存和成品里都没有这个号'};return render()}
  const put=id=>{const i=sc.log.findIndex(x=>x.id===id), e=i>=0?sc.log.splice(i,1)[0]:{id,k:tg.k,rej:'',note:''};sc.log.unshift(e);return e};
  if(tg.k==='p'){
    const x=mPackCtx(MPACKS.find(k=>k.no===tg.id)); put(tg.id); sc.flash={ok:true,t:tg.id};
    if(!sc.multi){M.sheet={k:'pack',id:tg.id};return render()}
    render(); return toast(`${tg.id} 是成品（${esc(cshort(x.l.customer))} · ${x.docNo}），不参与锁卷和加入清单。点开看详情`,'warn',4000);
  }
  const it=item(tg.id);
  sc.flash={ok:true,t:srcName(it)};
  const ent=put(it.id);
  if(!sc.multi){M.sheet={k:'item',id:it.id};return render()}
  if(state.sel.has(it.id)){render();return toast(`${srcName(it)} 已经扫过了`,'warn')}
  const aj=state.appendJob&&jobById(state.appendJob);
  ent.note=''; ent.rej=mScanWhy(it,aj);
  if(ent.rej){sc.flash={ok:false,t:srcName(it)+' 没有选上'};render();return toast(`${srcName(it)}：${ent.rej}`,'warn',4000)}
  const base=aj?item(jobLocks(aj)[0].coilId):[...state.sel].map(item).find(x=>x&&x.isCoil);
  if(base&&base.isCoil&&it.isCoil&&(base.material!==it.material||base.spec!==it.spec))
    ent.note=`和${aj?'这张加工单的卷':'前面扫的卷'}规格不一样（${base.material} ${base.spec.replace('*C','')}），${aj?'追加':'合并锁卷'}前确认一下`;
  state.sel.add(it.id); render();
}
/* 离开扫码页：连续扫选上的带回库存页，保持勾选 */
function mScanEnd(){ if(M.scan&&M.scan.multi&&state.sel.size)M.multi=true; M.scan=null }
function mScanSims(){
  const cs=STOCK.filter(s=>s.isCoil&&s.availPcs>0&&canLock(s)).slice(0,3), lk=STOCK.find(s=>s.isCoil&&lockOf(s.id)), tr=STOCK.find(s=>s.isCoil&&s.availPcs<=0&&s.transitPcs>0&&canLock(s)),
    pl=STOCK.find(canCut), sec=STOCK.find(s=>s.cat==='型材'&&canCart(s)), c4=STOCK.filter(s=>s.isCoil&&s.availPcs>0&&canLock(s))[3];
  return [...cs.map(c=>[c.coilNo,'可售的卷',c.coilNo]), lk&&[lk.coilNo,'已锁的卷',lk.coilNo], tr&&[tr.coilNo,'在途的卷',tr.coilNo], pl&&[pl.card,'板材 · 卡号标签',pl.card], sec&&[sec.card,'型材 · 卡号标签',sec.card],
    c4&&[`${c4.coilNo}|${c4.material}|${c4.spec.replace('*C','')}|${c4.weight}`,'钢厂标签 · 一长串',c4.coilNo+'|'+c4.material+'|…']].filter(Boolean);
}
/* 成品标签的示例：二维码内容按车间报工贴的标签来，「标签号|规格|重量|生产加工单」 */
function mScanPackSims(){
  const qr=pk=>{const x=mPackCtx(pk);return `${pk.no}|${outSpec(x.l,x.p)}|${pk.wt}|${pk.wo}`}, has=(f,t)=>{const pk=MPACKS.find(f);return pk&&mPackCtx(pk)&&[qr(pk),t,pk.no]};
  const kp=pk=>jt(lockById(pk.lockId))==='开平', kit=pk=>{const x=mPackCtx(pk);return x&&x.doc&&x.doc.ship==='kit'};
  return [has(pk=>kp(pk)&&pk.st==='in'&&kit(pk),'开平板 · 已入库'),has(pk=>!kp(pk)&&pk.st==='in','纵剪条 · 已入库'),has(pk=>pk.st==='wait'&&!kit(pk),'开平板 · 刚下线'),
    has(pk=>pk.st==='out','开平板 · 已发货'),has(pk=>pk.st==='bad','开平板 · 次品'),['H26B9999999','哪里都对不上的码','H26B9999999']].filter(Boolean);
}
function mScanBar(aj){
  const ids=[...state.sel].map(item).filter(Boolean), forCart=ids.filter(canCart), forLock=ids.filter(canLock), forCut=ids.filter(canCut);
  if(!ids.length)return `<span class="jt">连续扫：扫到的自动选上，扫完在这里一起${aj?'追加到加工单':'锁卷或加入清单'}</span>`;
  const w=ids.reduce((s,x)=>s+(x.availPcs>0?availWt(x):x.pieceWt*x.transitPcs),0);
  return `<span class="st">已选 <b>${ids.length}</b> 条<small>${f3(w)} 吨</small></span>
    ${aj?'':`<button class="btn pri" data-act="addSel" ${forCart.length?'':'disabled'}>${IC.cart}加入清单${forCart.length?' '+forCart.length:''}</button>`}
    ${forLock.length||!forCut.length?`<button class="btn lock" data-act="lockSel" data-k="coil" ${forLock.length?'':'disabled'}>${IC.lock}${aj?'追加锁卷':forLock.length>1?'合并锁卷':'快速锁卷'}${forLock.length?' '+forLock.length:''}</button>`:''}
    ${forCut.length&&!aj?`<button class="btn lock" data-act="lockSel" data-k="plate">${IC.lock}切割 ${forCut.length}</button>`:''}`;
}
function mScanPage(){
  const sc=M.scan, aj=state.appendJob&&jobById(state.appendJob), n=state.cart.length, fl=sc.flash;
  const row=(it,e)=>{const s=mScanStat(it), on=sc.multi&&state.sel.has(it.id);
    return `<div class="sl ${e&&e.rej?'rej':''}" data-act="${e?'mItem':'mScanPick'}" data-k="s" data-id="${it.id}"><div class="sl-1"><b>${esc(it.sub)} ${esc(it.spec)}</b><span class="chip ${s[0]}">${s[1]}</span></div>
      <div class="sl-2">${esc(it.material)} · ${esc(it.origin)} · ${it.coilNo?it.coilNo+' · ':''}卡号 ${it.card}</div>
      <div class="sl-2">${it.availPcs>0?`${it.availPcs} ${it.unit} / ${f3(availWt(it))} 吨`:it.transitPcs?`在途 ${it.transitPcs} ${it.unit}`:'无可用'} · ${esc(it.wh)}${it.loc?' '+esc(it.loc):''} · ${mP(it.price)} 元/吨</div>
      ${e&&e.rej?`<div class="sl-3 badc">${esc(e.rej)}</div>`:e&&e.note&&on?`<div class="sl-3 warnc">${esc(e.note)}</div>`:''}
      ${on?`<button class="xb t" data-act="mScanDel" data-id="${it.id}">移出</button>`:''}</div>`};
  const prow=(id,cand)=>{const x=mPackCtx(MPACKS.find(k=>k.no===id)); if(!x)return '';
    return `<div class="sl" data-act="${cand?'mScanPick':'mPack'}" data-k="p" data-id="${id}"><div class="sl-1"><b>${esc(mPackName(x.l,x.p))}</b><span class="chip ${MPST[x.pk.st][0]}">${MPST[x.pk.st][1]}</span></div>
      <div class="sl-2">成品标签 ${id} · ${x.pk.pcs} ${OUTU[x.j.type]} · ${f3(x.pk.wt)} 吨</div><div class="sl-2">${esc(cshort(x.l.customer))} · ${x.docNo} · 来源 ${srcName(x.c)}</div>
      ${sc.multi&&!cand?'<div class="sl-3 muted">成品已经属于订单，不参与锁卷和加入清单</div>':''}</div>`};
  const any=(e,cand)=>e.k==='p'?prow(e.id,cand):item(e.id)?row(item(e.id),cand?null:e):'';
  const simg=a=>`<div class="simg">${a.map(([c,t,s])=>`<button class="simc" data-act="mScanSim" data-c="${esc(c)}"><b>${t}</b><small>${esc(s)}</small></button>`).join('')}</div>`;
  const log=sc.log.map(e=>any(e)).filter(Boolean);
  return {key:'scan',html:mHd('扫码',{back:'mScanBack',sub:aj?`给 ${aj.no}（${esc(cshort(aj.customer))}）追加锁卷`:'对准原料标签或成品标签上的码',
      right:n?`<button class="hbtn" data-act="mTab" data-tab="cart">${IC.cart}清单 ${n}</button>`:''})
    +`<main class="bd" id="pgBody">
      <div class="scv"><div class="fr"><i></i><i></i><i></i><i></i><u class="ln"></u></div>${fl?`<span class="fl ${fl.ok?'ok':'no'}">${fl.ok?IC.check:IC.x}${esc(fl.t)}</span>`:''}<span class="tp">${sc.multi?'扫到一卷响一下，接着扫下一卷':'扫到就打开这一卷 / 这一包'}</span></div>
      <div class="seg2" style="margin-bottom:10px"><button class="${sc.multi?'':'on'}" data-act="mScanMode" data-v="0">扫一个看详情</button><button class="${sc.multi?'on':''}" data-act="mScanMode" data-v="1">连续扫多个</button>${aj?'':'<button data-act="mChk">发货清点</button>'}</div>
      <div class="sim"><h6>原型演示：这里没有接摄像头，点一张示例标签当作扫到</h6><h5>原料标签</h5>${simg(mScanSims())}<h5>成品标签（车间报工时贴的）</h5>${simg(mScanPackSims())}</div>
      <div class="scin"><input class="in" id="scanKw" autocomplete="off" autocapitalize="characters" enterkeyhint="search" placeholder="看不清？输卷号 / 卡号 / 标签号后 4 位" value="${esc(sc.kw||'')}"><button class="btn" data-act="mScanGo">查</button></div>
      ${sc.cands?`<div class="sec"><b>对得上的有 ${sc.candN} 条</b><span>${sc.candN>sc.cands.length?`只列前 ${sc.cands.length} 条，多输几位更准；`:''}点一条</span></div>${sc.cands.map(e=>any(e,true)).join('')}`:''}
      ${sc.miss?`<div class="card miss"><b>库存和成品里都没有这个号</b><code>${esc(sc.miss)}</code><div>原料：可能还没办入库、不是本公司的货，或者标签上的号和系统里录的不一样。成品：可能车间还没报工。换一张标签再扫，或者在上面手输。</div></div>`:''}
      ${log.length?`<div class="sec"><b>本次扫到 ${log.length} 条</b><span>点一条看详情</span></div>${log.join('')}`:''}
    </main>${sc.multi?`<footer class="ft selbar jf">${mScanBar(aj)}</footer>`:''}`};
}
Object.assign(A,{
  mScan:()=>{const aj=state.appendJob&&jobById(state.appendJob), tab=state.tab==='map'&&!aj?'map':'stock';
    M.scan={tab,ret:'',multi:M.multi||!!(aj&&aj.type!=='激光'),log:[...state.sel].filter(item).map(id=>({id,rej:'',note:''})),miss:'',cands:null,candN:0,flash:null,kw:''};M.sheet=null;state.tab=tab;render()},
  mScanBack:()=>{mScanEnd();render()},
  mScanMode:el=>{M.scan.multi=el.dataset.v==='1';M.scan.flash=null;render()},
  mScanSim:el=>mScanGot(el.dataset.c),
  mScanPick:el=>mScanGot('',{k:el.dataset.k,id:el.dataset.id}),
  mScanDel:el=>{state.sel.delete(el.dataset.id);M.scan.log=M.scan.log.filter(x=>x.id!==el.dataset.id);render()},
  /* 手输：整号直接对；不是整号就按后几位找，只有一条直接当作扫到，多条列出来挑 */
  mScanGo:()=>{const el=$('#scanKw'), raw=(el?el.value:'').trim(), q=mNz(raw), sc=M.scan; if(!sc)return;
    if(q.length<4){toast('至少输 4 位','warn');el&&el.focus();return}
    const hit=mScanResolve(raw); if(hit)return mScanGot(raw,hit);
    const pool=[...STOCK.map(x=>({k:'s',id:x.id,keys:[mNz(x.coilNo),mNz(x.card)]})),...MPACKS.filter(mPackCtx).map(x=>({k:'p',id:x.no,keys:[mNz(x.no)]}))], has=f=>pool.filter(x=>x.keys.some(f));
    let c=has(x=>x.endsWith(q)); if(!c.length)c=has(x=>x.includes(q));
    if(c.length===1)return mScanGot(raw,c[0]);
    if(!c.length)return mScanGot(raw,null);
    Object.assign(sc,{kw:raw,cands:c.slice(0,6).map(x=>({k:x.k,id:x.id})),candN:c.length,miss:'',flash:null});render()},
});
window.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='scanKw'){e.stopPropagation();e.preventDefault();A.mScanGo()}},true);
