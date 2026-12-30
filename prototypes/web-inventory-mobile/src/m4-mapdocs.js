/* ---------- 卷板对照 ---------- */
function mMapPage(){
  return {key:'map',root:true,after:renderMapBody,html:`<header class="hd srchd"><div class="srch">${IC.search}<input class="in" id="mapQ" data-mapq type="search" autocomplete="off" placeholder="卷号 / 卡号 / 客户 / 成品规格 / 单号" value="${esc(state.mapQ)}"><button class="scanb" data-act="mScan" aria-label="扫码">${IC.scan}</button></div>
      <button class="hbtn" data-act="mock" data-m="已导出卷板对照表（演示）">${IC.dl}导出</button>${mBell()}</header>
    <main class="bd" id="pgBody"><div class="seg2" style="margin-bottom:10px"><button class="${state.mapView==='coil'?'on':''}" data-act="mapView" data-v="coil">按原料看</button><button class="${state.mapView==='plate'?'on':''}" data-act="mapView" data-v="plate">按成品看</button></div>
      <div id="mapBody"></div></main>`};
}
function renderMapBody(){
  const el=$('#mapBody'); if(!el)return;
  const q=state.mapQ.trim().toLowerCase().replace(/\*/g,'×').replace(/(\d)x(?=\d)/g,'$1×'), act=actLocks();
  const hit=(l,p)=>{const c=item(l.coilId),j=jobOf(l);return !q||[c.coilNo,c.card,l.customer,c.material,j.no,j.type,l.docNo||'',p?outSpec(l,p):'',p&&p.docNo||''].join(' ').toLowerCase().includes(q)};
  let h='', n=0;
  if(state.mapView==='coil'){
    act.forEach(l=>{const c=item(l.coilId), j=jobOf(l), ps=l.plates.filter(p=>hit(l,p)); if(!hit(l)&&!ps.length)return; n++;
      h+=`<div class="mc"><div class="r1">${IC.lock}<b>${srcName(c)}</b>${typeChip(j)}<span class="sp"></span>${l.docNo?`<a class="lnk" data-act="viewDoc" data-no="${l.docNo}">${l.docNo}</a>`:phChip(phase(l))}</div>
        <div class="r2">${j.no} · ${esc(cshort(l.customer))} · ${j.settle==='src'?'按原料结算':'按成品结算'}<br>${c.material} ${tf(c)}×${c.width}${c.isCoil?` · 实厚 ${c.actThick.toFixed(2)}`:`×${c.lenM*1000} × ${l.qty} 张`} · ${c.origin} · 锁定价 ${f0(l.lockPrice)}</div>
        ${allocBar(l,true)}
        <div class="r2">原料 <b>${f3(srcWt(l))}</b> 吨 · 成品理重 ${f3(l.plates.reduce((s,p)=>s+outTheo(l,p),0))} · 耗料 ${f3(lockUsed(l))} · 余 ${f3(Math.max(0,lockRemain(l)))} 吨</div>
        ${l.plates.length?ps.map(p=>`<div class="ch"><div class="t"><i class="dot c${l.plates.indexOf(p)%6}"></i><b>${esc(outSpec(l,p))}</b>${outState(l,p)}</div>
            <div class="d">${p.qty} ${OUTU[j.type]} · 理重 ${f3(outTheo(l,p))} 吨 · 占料 ${(outUse(l,p)/srcWt(l)*100).toFixed(1)}% · ${j.settle==='out'?`${fmt(p.price)} ${outPU(l,p)}`:'随原料结算'} · 交货日 ${(p.due||'').slice(5)}</div></div>`).join('')
          :`<div class="ch muted">已锁定，还没录${j.type}明细${j.settle==='src'?'（按原料结算，可以先下单后补）':''}</div>`}
        <div class="go"><span class="${soon(l)?'badc b':'muted'}">${phase(l)==='ordered'?'锁定至发货':`<span data-exp="${l.expireAt}">${remainText(l.expireAt)}</span>`}</span><a class="lnk" data-act="goLock" data-id="${l.id}">加工明细 ›</a></div></div>`});
  }else{
    const g={}; act.forEach(l=>{const c=item(l.coilId),j=jobOf(l);l.plates.forEach(p=>{if(!hit(l,p))return;const sp=outSpec(l,p),k=[l.customer,j.type,c.material,sp].join('|');
      const x=g[k]=g[k]||{customer:l.customer,type:j.type,mat:c.material,spec:sp,src:[],qty:0,theo:0,docs:new Set(),due:p.due};
      x.src.push({l,c,p});x.qty+=p.qty;x.theo+=outTheo(l,p);const no=p.docNo||l.docNo;if(no)x.docs.add(no);if(p.due>x.due)x.due=p.due})});
    const byC={}; Object.values(g).forEach(x=>(byC[x.customer]=byC[x.customer]||[]).push(x));
    Object.entries(byC).forEach(([cn,arr])=>{n++;
      h+=`<div class="cuh">${esc(cn)}<small>${arr.length} 种成品 · ${f3(arr.reduce((s,x)=>s+x.theo,0))} 吨 · 来自 ${new Set(arr.flatMap(x=>x.src.map(s=>s.c.id))).size} 个卷 / 板</small></div>`;
      arr.sort((a,b)=>a.type.localeCompare(b.type)||a.spec.localeCompare(b.spec)).forEach(x=>{h+=`<div class="mc"><div class="r1"><b>${esc(x.spec)}</b><span class="tag ${TYC[x.type]}">${OUTN[x.type]}</span><span class="sp"></span>
          ${x.docs.size?[...x.docs].map(no=>`<a class="lnk" data-act="viewDoc" data-no="${no}">${no}</a>`).join(' '):x.src.some(s=>s.p.inCart||s.l.inCart)?'<span class="chip pri">已入清单</span>':'<span class="chip">待下单</span>'}</div>
        <div class="r2">${x.mat} · <b>${x.qty}</b> ${OUTU[x.type]} · 理重 ${f3(x.theo)} 吨 · 最晚交货日 ${(x.due||'').slice(5)}</div>
        <div class="srcs">${x.src.map(s=>`<span class="src" data-act="goLock" data-id="${s.l.id}">${IC.lock}${srcName(s.c)} × ${s.p.qty} ${OUTU[x.type]}</span>`).join('')}</div></div>`});
    });
  }
  el.innerHTML=n?h:`<div class="empty">${IC.box}没有匹配的锁定原料或加工成品</div>`;
}

/* ---------- 销售单据：列表 ---------- */
function mDocCard(d){
  return `<div class="dc" data-act="viewDoc" data-no="${d.no}"><div class="r1"><b>${d.no}</b><span class="chip ${d.type==='合同'?'pri':'ok'}">销售${d.type}</span><span class="chip ${d.status==='已审核'?'ok':'warn'}">${d.status}</span></div>
    <div class="r2">${esc(d.customer)}</div>
    <div class="r3">${d.date.slice(5)} · ${d.lines.length} 条 · ${f3(d.totals.wt)} 吨 · ${d.settle}${d.lines.some(l=>l.type==='out'||l.type==='src')?' <span class="tag pl">含加工</span>':''}${d.lines.some(l=>l.type==='ns')?' <span class="tag ns">含非现货</span>':''}${d.ship==='kit'?' <span class="tag">齐套</span>':''}
      ${d.link?`<br>关联${d.type==='合同'?'订单':'合同'} <a class="lnk" data-act="viewDoc" data-no="${d.link}">${d.link}</a>`:''}</div>
    <div class="r4"><b class="amt">¥${fmt(d.totals.final)}</b><button class="btn sm" data-act="paperDoc" data-no="${d.no}">${IC.doc}打印预览</button>${d.type==='合同'&&!d.link?`<button class="btn sm pri" data-act="pushOrder" data-no="${d.no}">下推订单</button>`:''}</div></div>`;
}
function mQuoteCard(q){
  const st=qStat(q);
  return `<div class="dc" data-act="quoteView" data-no="${q.no}"><div class="r1"><b>${q.no}</b><span class="chip ${st[0]}">${st[1]}</span></div>
    <div class="r2">${esc(q.customer)||'<span class="muted">未指定客户</span>'}</div>
    <div class="r3">${dtstr(q.t)} 报价 · ${q.lines.length} 条 · ${f3(q.totals.wt)} 吨${q.lines.some(l=>l.type==='out'||l.type==='src')?' <span class="tag pl">含加工</span>':''}${q.lines.some(l=>l.type==='ns')?' <span class="tag ns">含非现货</span>':''}
      <br>有效到 ${dtstr(q.validTo)} · ${[...new Set(q.sends.map(x=>QCH[x.ch]))].join('、')} ${q.sends.length} 次${q.link?`<br>关联单据 <a class="lnk" data-act="viewDoc" data-no="${q.link}">${q.link}</a>`:''}</div>
    <div class="r4"><b class="amt">¥${fmt(q.totals.final)}</b>${q.link?'':`<button class="btn sm ${st[0]==='pri'?'pri':''}" data-act="quoteOrder" data-no="${q.no}">转下单</button>`}</div></div>`;
}
function mDocsPage(){
  const n=state.cart.length, qs=state.docSeg==='quotes';
  return {key:'docs',root:true,html:mHd('销售单据',{right:`<button class="hbtn" data-act="genDoc" data-type="合同">${IC.plus}合同</button><button class="hbtn" data-act="genDoc" data-type="订单">${IC.plus}订单</button>${mBell()}`})
    +`<main class="bd" id="pgBody"><div class="seg2" style="margin-bottom:10px"><button class="${qs?'':'on'}" data-act="docSeg" data-k="docs">合同 / 订单 ${state.docs.length}</button><button class="${qs?'on':''}" data-act="docSeg" data-k="quotes">报价记录${state.quotes.length?' '+state.quotes.length:''}</button></div>
      ${!qs&&n?`<div class="alert lk" data-act="mTab" data-tab="cart">${IC.cart}<span>暂存清单里有 <b>${n}</b> 条还没生成单据</span><em style="font-style:normal">去清单 ›</em></div>`:''}
      ${qs?(state.quotes.length?state.quotes.map(mQuoteCard).join(''):`<div class="empty">${IC.box}还没有报价记录<br>在暂存清单底部点「报价」</div>`)
        :(state.docs.length?state.docs.map(mDocCard).join(''):`<div class="empty">${IC.box}还没有单据</div>`)}</main>`};
}

/* ---------- 销售单据：详情 ---------- */
function mDocShip(d){
  const o=d.type==='订单'?d:state.docs.find(x=>x.no===d.link), n=o?new Set(o.lines.filter(l=>l.jobId&&(l.jt==='开平'||l.jt==='纵剪')).map(l=>l.jobId)).size:0;
  return `${shipSeg(d.ship,'docShip',`data-no="${d.no}"`)}<em>${!o?'下推销售订单时带到订单上。'
    :n>1?`${o===d?'这张订单':'订单 '+o.no+' '}有 ${n} 张开平 / 纵剪加工单，生产排程按这里填的算整单时间${d.ship?'':'（没填按可分开发货）'}。加工单已经进排程的，要到 PC 端「进度跟踪」里改。`
    :'发货和仓库备货按这里填的；这张单没有两张以上的开平 / 纵剪加工单，不影响排产。'}</em>`;
}
function mDocActs(d){
  const isO=d.type==='订单', hasPl=d.lines.some(l=>l.type==='out'||l.type==='src'), hasNs=d.lines.some(l=>l.type==='ns'), a=[];
  if(d.status==='待审核')a.push(['docApprove','审核通过（演示）']);
  if(!isO&&!d.link)a.push(['pushOrder','下推销售订单']);
  if(isO)a.push(['mock','下推出库通知单','已下推出库通知单到仓库（演示）']);
  if(isO&&hasPl)a.push(['apsPushDoc','下推加工单']);
  if(isO&&hasNs)a.push(['mock','生成采购订货需求','非现货明细已生成采购订货需求（演示）']);
  return a;
}
function mDocViewPage(d){
  const c=cust(d.customer)||{}, t=d.totals, isO=d.type==='订单', cur=d.status==='已审核'?2:1, acts=mDocActs(d), a0=acts[0];
  return {key:'docview',html:mHd(`销售${d.type} ${d.no}`,{back:'docBack',sub:esc(cshort(d.customer)),right:`<span class="chip ${d.status==='已审核'?'ok':'warn'}">${d.status}</span>`})
    +`<main class="bd" id="pgBody">${stepsHTML(d.type,cur)}
      <div class="card"><h4>基本信息</h4><div class="kvg">${mKv('客户',esc(d.customer),'w2')}${mKv('单据日期',d.date)}${mKv('业务员',esc(d.salesman))}${mKv('结算方式',d.settle)}${mKv('交货方式',d.delivery)}${mKv('交货日期',d.dueDate)}${mKv('联系人',esc(c.contact))}
        ${mKv('收货地址',esc(c.addr),'w2')}${mKv('关联'+(isO?'合同':'订单'),d.link?`<a class="lnk" data-act="viewDoc" data-no="${d.link}">${d.link}</a>`:'')}${mKv('备注',esc(d.note))}</div>
        <div class="bt">发货要求</div><div class="dp-ship">${mDocShip(d)}</div></div>
      <div class="card"><h4>${d.type}明细<span class="muted">${d.lines.length} 条</span></h4>
        ${d.lines.map((l,i)=>`<div class="dl"><div class="t"><b><span class="tag ${l.tag[1]}">${l.tag[0]}</span>${esc(l.name)} ${esc(l.spec)}</b><b class="amt">¥${fmt(l.amount)}</b></div>
          <div class="d">${l.type==='fee'||!l.qty?'':`${l.qty} ${l.unit} · `}${l.type==='fee'?'':`${f3(l.weight)} 吨 · `}${l.mode}${l.mode==='过磅'&&l.coef!==1?'×'+l.coef:''} ${l.mode==='点数'?l.pq:f3(l.pq)} ${l.pqu} × ${fmt(l.deal)}${l.deal!==l.price?` <span class="muted">（原价 ${fmt(l.price)}）</span>`:''}</div>
          <div class="e">${esc([l.material,l.origin].filter(Boolean).join(' · '))}${l.material||l.origin?' · ':''}${esc(l.src)}${l.name2&&l.name2!==(l.name+' '+l.spec).trim()?`<br>开单品名：${esc(l.name2)}`:''}${l.desc?`<br>加工说明：${esc(l.desc)}`:''}</div></div>`).join('')}</div>
      ${mDocPackCard(d)}
      <div class="card sumc"><div>数量合计<b>${f0(t.qty)}</b></div><div>重量合计（吨）<b>${f3(t.wt)}</b></div><div>货款（折前）<b>${fmt(t.gross)}</b></div><div>折扣合计<b>${t.disc?'-'+fmt(t.disc):'0.00'}</b></div>
        <div>整单优惠<b>${t.od?'-'+fmt(t.od):'0.00'}</b></div><div>运费<b>${fmt(t.fr)}</b></div><div class="tot">应收合计（元）<b>${fmt(t.final)}</b></div>
        <div class="muted xs" style="justify-content:flex-start">${isO?'现货明细已占用对应卡号库存':'合同不占库存，下推销售订单后占用'}</div></div>
      <div class="card"><h4>操作记录</h4><div class="log">${(d.log||[]).map(x=>`<div><span class="muted">${dtstr(x.t)}</span><b>${esc(x.who)}</b>${esc(x.text)}</div>`).join('')||'<span class="muted">-</span>'}</div></div></main>
    <footer class="ft"><button class="btn" data-act="docPreview">${IC.doc}打印预览</button>${acts.length>1?`<button class="btn" data-act="mSheet" data-k="docMore" data-id="${d.no}">更多</button>`:''}
      ${a0?`<button class="btn pri blk" data-act="${a0[0]}" data-no="${d.no}" ${a0[2]?`data-m="${a0[2]}"`:''}>${a0[1]}</button>`:'<span class="sp"></span>'}</footer>`};
}
MS.docMore=s=>{
  const d=state.docs.find(x=>x.no===s.id); if(!d)return null;
  return {title:`销售${d.type} ${d.no}`,body:mDocActs(d).map(a=>`<button class="opt" data-act="mDo" data-do="${a[0]}" data-no="${d.no}" ${a[2]?`data-m="${a[2]}"`:''}>${a[1]}</button>`).join('')
    +`<button class="opt" data-act="mDo" data-do="docPreview">${IC.doc}打印预览 / 发微信</button>`};
};
mWrap('viewDoc',(o,el)=>{state.qt=null;M.paper=null;M.sheet=null;o(el)});
