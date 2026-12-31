/* ---------- 锁卷 · 加工订货：列表 ---------- */
const mJobFilter=(j,k)=>k==='all'||(k==='soon'?jobSoon(j):['开平','纵剪','激光'].includes(k)?j.type===k:jobPhase(j)===k);
function mJobCard(j){
  const ls=jobLocks(j), ph=jobPhase(j), w=ls.reduce((s,l)=>s+srcWt(l),0), n=ls.reduce((s,l)=>s+l.plates.length,0), q=ls.reduce((s,l)=>s+l.plates.reduce((a,p)=>a+p.qty,0),0), ex=jobExpire(j), c0=item(ls[0].coilId);
  return `<div class="jc" data-act="pickJob" data-id="${j.id}">
    <div class="r1">${IC.lock}<b>${j.no}</b>${typeChip(j)}${jobSoon(j)?'<span class="chip bad">即将到期</span>':''}${phChip(ph)}</div>
    <div class="r2"><span>${esc(cshort(j.customer))} · ${ls.length>1?`<b class="lockc">${ls.length} ${srcU(ls[0])}合并</b>`:srcName(c0)} · ${f3(w)} 吨</span><span>${j.settle==='src'?'按原料结算':'按成品结算'}</span></div>
    ${ls.map(l=>allocBar(l,true)).join('')}
    <div class="r3"><span>${c0.material} ${tf(c0)}×${c0.width||''} · ${n} 种${OUTN[j.type]} / ${q} ${OUTU[j.type]}</span>
      <span class="${jobSoon(j)?'badc b':''}">${ph==='ordered'?'锁定至发货':`<span data-exp="${ex}">${remainText(ex)}</span>`}</span></div></div>`;
}
function mLockPage(){
  const jobs=actJobs(), act=actLocks(), fl=state.lkFilter, cnt=k=>jobs.filter(j=>mJobFilter(j,k)).length;
  const w=act.reduce((s,l)=>s+srcWt(l),0), used=act.reduce((s,l)=>s+lockUsed(l),0);
  const list=jobs.filter(j=>mJobFilter(j,fl)).sort((a,b)=>(jobPhase(a)==='ordered')-(jobPhase(b)==='ordered')||jobExpire(a)-jobExpire(b));
  const fc=(k,t)=>`<button class="pill lk ${fl===k?'on':''}" data-act="lkFilter" data-k="${k}">${t}</button>`;
  return {key:'lock',root:true,html:mHd('锁卷 · 加工订货',{right:`<button class="hbtn lockc" data-act="goCoils">${IC.bolt}快速锁卷</button><button class="hbtn" data-act="openDemand">${IC.layers}配卷</button>${mBell()}`})
    +`<main class="bd" id="pgBody"><div class="stats">
        <div class="stat"><span>加工订货单</span><b>${jobs.length} <small>单 / ${f3(w)} 吨</small></b></div>
        <div class="stat"><span>待录明细</span><b class="${cnt('empty')?'warnc':''}">${cnt('empty')} <small>单</small></b></div>
        <div class="stat"><span>6 小时内到期</span><b class="${cnt('soon')?'badc':''}">${cnt('soon')} <small>单</small></b></div>
        <div class="stat w2"><span>开平 / 纵剪 / 激光切割</span><b>${cnt('开平')} / ${cnt('纵剪')} / ${cnt('激光')} <small>单</small></b></div>
        <div class="stat"><span>已排耗料</span><b>${f3(used)} <small>吨</small></b></div></div>
      <div class="pills">${fc('all','全部 '+jobs.length)}${fc('soon','即将到期 '+cnt('soon'))}${fc('empty','待录明细 '+cnt('empty'))}${fc('开平','开平 '+cnt('开平'))}${fc('纵剪','纵剪 '+cnt('纵剪'))}${fc('激光','激光切割 '+cnt('激光'))}${fc('ordered','已转订单 '+cnt('ordered'))}</div>
      ${list.length?list.map(mJobCard).join(''):`<div class="empty">${IC.box}没有符合条件的加工订货<br>在「库存」里勾选热轧卷点「快速锁卷」，或在板材上点「切割」</div>`}</main>`};
}

/* ---------- 加工订货单：来源卷 / 板 + 加工明细 ---------- */
function mJobSum(j){
  const ls=jobLocks(j), W=ls.reduce((s,l)=>s+srcWt(l),0), used=ls.reduce((s,l)=>s+lockUsed(l),0), rem=ls.reduce((s,l)=>s+lockRemain(l),0), theo=ls.reduce((s,l)=>s+l.plates.reduce((a,p)=>a+outTheo(l,p),0),0);
  const amtOut=ls.reduce((s,l)=>s+l.plates.reduce((a,p)=>a+outAmt(l,p),0),0), amtSrc=ls.reduce((s,l)=>s+srcWt(l)*l.lockPrice,0), fee=j.type==='激光'?feeBase(j)*j.fee:W*j.fee;
  const diff=ls.reduce((s,l)=>s+(item(l.coilId).price-l.lockPrice)*srcWt(l),0), over=ls.filter(lockOver), u=srcU(ls[0]);
  return `<div class="nums"><div>来源${u==='卷'?'卷':'板'}<b>${ls.reduce((s,l)=>s+l.qty,0)} ${u} / ${f3(W)} 吨</b></div><div>已排耗料（吨）<b>${f3(used)}</b></div><div>余量（吨）<b class="${over.length?'badc':'okc'}">${f3(rem)}</b></div>
      <div>原料利用率<b>${(used/W*100).toFixed(1)}%</b></div><div>${OUTN[j.type]}${j.type==='纵剪'?'重量':'理重'}（吨）<b>${f3(theo)}</b></div>
      ${j.settle==='src'?`<div>原料货款（元）<b>${fmt(amtSrc)}</b></div><div>加工费（元）<b>${fmt(fee)}</b></div>`:`<div>${OUTN[j.type]}金额（元）<b>${fmt(amtOut)}</b></div>`}
      <div>锁价价差 × 重量<b class="${diff>=0?'up':''}">${diff>=0?'+':''}${f0(diff)}</b></div></div>
    ${ls.map(l=>{const c=item(l.coilId);return `<div class="srow ${l.id===state.activeLock?'on':''}" data-act="pickSrc" data-id="${l.id}"><span class="rd"></span><div class="si"><b>${srcName(c)}</b>
        <span>${c.isCoil?`实厚 ${c.actThick.toFixed(2)} · ${f3(c.weight)} 吨`:`${c.sub} ${c.spec} × ${l.qty} 张 · ${f3(srcWt(l))} 吨`} · ${c.origin} · 锁定价 ${f0(l.lockPrice)}</span>
        ${allocBar(l)}<div class="sr"><span>${lockOver(l)?`<b class="badc">超 ${f3(-lockRemain(l))} 吨</b>`:`余 <b>${f3(lockRemain(l))}</b> 吨`}</span>
          <span>${l.docNo?`<a class="lnk" data-act="viewDoc" data-no="${l.docNo}">${l.docNo}</a>`:l.inCart?'<span class="chip pri">已入清单</span>':phChip(phase(l))}${ls.length>1&&phase(l)!=='ordered'&&!l.inCart?`　<a class="lnk" data-act="srcRemove" data-id="${l.id}">移出</a>`:''}</span></div></div></div>`}).join('')}
    <div class="lg"><span><i class="dot"></i>${lossName(ls[0])}</span>${ls.length>1?`<span>${ls.length} ${u}合并加工：点一下选中，新加的明细排在选中的${u}上</span>`:''}</div>
    ${over.length?`<div class="errm">${over.map(l=>srcName(item(l.coilId))).join('、')} 已排明细超出可用${j.type==='纵剪'?'卷宽':'重量'}，请减少数量${ls.length>1?'、把部分明细的来源改到其他'+u:''}，或追加锁${u}</div>`:''}`;
}
function mOutCard(j,l,p){
  const c=item(l.coilId), t=j.type, ok=outValid(l,p);
  return `<div class="oc" data-prow="${p.id}" data-act="mOut" data-id="${p.id}"><div class="oc-1"><i class="dot c${l.plates.indexOf(p)%6}"></i><b>${esc(outSpec(l,p))}</b><span class="sp"></span>${outState(l,p)}</div>
    <div class="oc-2">${ok?`<b>${p.qty}</b> ${OUTU[t]} · ${t==='纵剪'?'重量':'理重'} ${f3(outTheo(l,p))} 吨 · ${t==='纵剪'?`占宽 ${p.w*p.qty} mm`:t==='激光'?`切割 ${p.cutM} 米/件`:`耗卷 ${f3(outUse(l,p))} 吨`}`:'<span class="warnc">尺寸或数量还没填，点开补上</span>'}</div>
    <div class="oc-2 muted">${jobLocks(j).length>1?`来源 ${srcName(c)} · `:''}交货日 ${(p.due||'').slice(5)}${p.note?' · '+esc(p.note):''}</div>
    <div class="oc-3">${j.settle==='out'?`<span>${p.mode} · ${fmt(p.price)} ${outPU(l,p)}</span><b>¥${fmt(outAmt(l,p))}</b>`:'<span class="muted">随原料结算，不单独计价</span>'}</div></div>`;
}
function mJobOuts(j){
  const outs=jobLocks(j).flatMap(l=>l.plates.map(p=>[l,p]));
  return outs.length?outs.map(([l,p])=>mOutCard(j,l,p)).join('')
    :`<div class="empty" style="padding:26px 16px">${IC.layers}原料已锁定，还没录${j.type}明细<br>点下面的${j.type==='开平'?'定尺长度':j.type==='纵剪'?'条宽':'零件'}开始排${j.settle==='src'?'；按原料结算也可以先下单、后补明细':'；到期前没录明细会自动释放'}</div>`;
}
function mJobAdd(j){
  const ls=jobLocks(j), l=lockById(state.activeLock)||ls[0], c=item(l.coilId), rem=lockRemain(l), dis=phase(l)==='ordered'&&j.settle==='out'?'disabled':'', cur=`<b class="lockc">${srcName(c)}</b>`;
  const chip=(v,t,n)=>`<button class="lenchip" data-act="outAdd" data-v="${v}" ${dis}>${t}<small>${n}</small></button>`, cus=t=>`<button class="lenchip c" data-act="outAdd" data-v="0" ${dis}>${t}</button>`;
  if(j.type==='纵剪')return `${IC.plus} 向 ${cur} 加纵剪条（点条宽）<div class="lens">${SLITW.filter(w=>w<c.width).map(w=>chip(w,w,'可分 '+maxQty(l,{w},rem))).join('')}${cus('自定义条宽')}</div>
    <div class="muted xs" style="margin-top:8px">卷宽 ${c.width}，${lossName(l)}；条重 = 卷重 × 条宽 ÷ 卷宽</div>`;
  if(j.type==='激光')return `${IC.plus} 向 ${cur} 加切割件<div class="lens">${PARTS.map((x,i)=>chip(i+1,`${x[0]} ${x[1]}×${x[2]}`,'可切 '+maxQty(l,{len:x[1],w:x[2]},rem))).join('')}${cus('自定义零件')}</div>
    <div class="muted xs" style="margin-top:8px">板厚 ${tf(c)}，${lossName(l)}；正式版可导入 DXF 图纸带出外形与切割长度</div>`;
  return `${IC.plus} 向 ${cur} 加开平板（点定尺长度）<div class="lens">${LENS.map(n=>chip(n,n,'可开 '+maxQty(l,{len:n},rem))).join('')}${cus('自定义长度')}</div>
    ${ls.length>1?`<div class="xsp">多卷自动分配：长 <input class="in num" inputmode="numeric" data-xs="len" value="${state.xs.len}"> 张数 <input class="in num" inputmode="numeric" data-xs="qty" value="${state.xs.qty}"><button class="btn sm lock" data-act="outSpread">${IC.bolt}跨卷排板</button></div>`:''}
    <div class="muted xs" style="margin-top:8px">板厚、板宽由卷决定：${tf(c)} × ${c.width}，可开张数按实厚 ${c.actThick.toFixed(2)} 算</div>`;
}
function mJobFoot(j){
  const ls=jobLocks(j), over=ls.some(lockOver);
  if(j.settle==='src'){
    const pend=ls.filter(l=>!l.docNo&&!l.inCart).length, inC=ls.filter(l=>l.inCart).length, needFee=inC&&!j.feeInCart&&!j.feeDoc&&j.fee>0;
    return `<span class="jt">按原料结算：待下单 <b>${pend}</b> ${srcU(ls[0])}${inC?` · 已入清单 <b>${inC}</b> ${srcU(ls[0])}`:''} · 开单按原料重量 × 锁定价，${j.type}加工费单列一行</span>
      <button class="btn lg pri blk" data-act="jobToCart" ${(pend||needFee)&&!over?'':'disabled'}>${IC.cart}原料 + 加工费加入清单</button>`;
  }
  if(over)return `<span class="jt badc b">${ls.filter(lockOver).map(l=>srcName(item(l.coilId))).join('、')} 排超了，改好才能加入清单</span><button class="btn lg pri blk" disabled>${IC.cart}${OUTN[j.type]}加入清单</button>`;
  const all=ls.flatMap(l=>l.plates.map(p=>[l,p])), pend=all.filter(([l,p])=>!p.docNo&&!p.inCart&&outValid(l,p)).length, inC=all.filter(([l,p])=>p.inCart).length;
  return `<span class="jt">待下单 <b>${pend}</b> 种${OUTN[j.type]}${inC?` · 已入清单 <b>${inC}</b> 种`:''} · 加入清单后可和现货、非现货一起开合同 / 订单</span>
    <button class="btn lg pri blk" data-act="jobToCart" ${pend&&!over?'':'disabled'}>${IC.cart}${OUTN[j.type]}加入清单</button>`;
}
function mJobPage(j){
  const ls=jobLocks(j); if(!ls.some(l=>l.id===state.activeLock))state.activeLock=(ls.find(l=>phase(l)!=='ordered')||ls[0]).id;
  const ph=jobPhase(j), ex=jobExpire(j), c0=item(ls[0].coilId), u=srcU(ls[0]), W=ls.reduce((s,l)=>s+srcWt(l),0), dep=ls.reduce((s,l)=>s+l.deposit,0);
  const fixed=!!j.feeDoc||ls.some(l=>l.docNo||l.plates.some(p=>p.docNo)), on=k=>j.settle===k?'on':'', pn=j.type==='激光'?'切割':j.type;
  return {key:'job',html:mHd(j.no,{back:'mJobBack',sub:`${esc(cshort(j.customer))} · ${j.type==='激光'?'激光切割':j.type} · ${PH[ph][1]}`,right:`<button class="hbtn" data-act="mSheet" data-k="jobMore" aria-label="更多操作">${IC.more}</button>`})
    +`<main class="bd" id="pgBody">
      <div class="card"><h4>${typeChip(j)}${phChip(ph)}${ls.some(l=>item(l.coilId).availPcs<=0&&item(l.coilId).transitPcs)?'<span class="chip warn">含在途预锁</span>':''}${jobSoon(j)?'<span class="chip bad">即将到期</span>':''}</h4>
        <div class="kvg">${mKv('客户',esc(j.customer),'w2')}${mKv('来源',`${ls.reduce((s,l)=>s+l.qty,0)} ${u} / ${f3(W)} 吨`)}${mKv('材质规格',`${c0.material} ${tf(c0)}×${c0.width}${c0.isCoil?'':'×'+c0.lenM*1000}`)}
          ${mKv('锁定时间',dtstr(ls[0].lockedAt))}${mKv('到期',ph==='ordered'?'已转订单，锁定至发货':`${dtstr(ex)}<br><span class="${jobSoon(j)?'badc b':'muted'}" style="font-size:12px" data-exp="${ex}">${remainText(ex)}</span>${(q=>q?`<br><span class="askst">${q.no?`${mByN(q.no.by)}没同意延期`:mAskDep(q)?`已请${MBOSS}延期，转给${MDEP}了，等处理`:`已请${MBOSS}延期，等他处理`}</span>`:'')(!canExtend(j)&&mAsk(j))}`)}
          ${mKv('结算',`${j.settle==='src'?'按原料':'按成品'} · ${pn}费 ${j.fee} ${FEEU[j.type]}`)}${dep?mKv('定金','¥'+fmt(dep)):''}${mKv('业务员',j.salesman)}${j.note?mKv('备注',esc(j.note),'w2'):''}</div></div>
      <div class="sec"><b>来源${u==='卷'?'卷':'板'}与排产占用</b></div><div class="card" id="lkSum">${mJobSum(j)}</div>
      <div class="sec"><b>${j.type==='激光'?'切割':j.type}明细</b><span>点一条可以改</span></div><div id="lkOuts">${mJobOuts(j)}</div>
      <div class="addb" id="lkAdd">${mJobAdd(j)}</div>
      <div class="sec"><b>结算与发货</b><span>锁卷时定的，没开单前可以改</span></div><div class="card"><div class="bt">结算方式</div><span class="seg2"><button class="${on('out')}" data-act="jobSettle" data-k="out" ${fixed?'disabled':''}>按成品结算</button><button class="${on('src')}" data-act="jobSettle" data-k="src" ${fixed?'disabled':''}>按原料结算（卖${u}代${pn}）</button></span>
        <div class="muted xs" style="margin-top:6px">${j.settle==='src'?`开单按原${u}重量 × 锁定价结算，加工费单列；成品和余料全部交给客户`:`成品单价默认 = 锁定价 + 加工费${j.type==='激光'?'（按切割米数折到每件）':''}，余料归我方`}</div>
        <div class="fg"><label class="fld"><span>${pn}加工费（${FEEU[j.type]}）</span><input class="in num" inputmode="decimal" data-job="fee" value="${j.fee}" ${fixed?'disabled':''}></label></div>
        <div class="bt">发货要求</div>${shipSeg(j.ship,'jobShip','',ph==='ordered')}
        <div class="muted xs" style="margin-top:6px">${ph==='ordered'?'已转订单，以订单上的发货要求为准':'客户要一次送货选「整单齐套」，加入清单时带过去'}</div></div></main>
    <footer class="ft jf" id="lkFoot">${mJobFoot(j)}</footer>`};
}
function patchJob(j){
  const set=(id,h)=>{const e=$(id);if(e)e.innerHTML=h};
  set('#lkSum',mJobSum(j)); set('#lkAdd',mJobAdd(j)); set('#lkFoot',mJobFoot(j));
}
function mOutPatch(j,l,p,skip){
  const sh=$(`#sheet [data-osh="${p.id}"]`);
  if(sh){const set=(k,v)=>{const e=$(`[data-r="${k}"]`,sh);if(e)e.textContent=v};
    set('u',j.type==='纵剪'?f3(unitTheo(l,p)):fmt(unitTheo(l,p)*1000,1)); set('theo',f3(outTheo(l,p))); set('x',j.type==='纵剪'?p.w*p.qty:f3(outUse(l,p)));
    set('mx',maxQty(l,p,lockRemain(l)+outUse(l,p)));
    const ov=$('[data-r="ov"]',sh); if(ov)ov.hidden=!lockOver(l);
    if(j.settle==='out'){set('amt',fmt(outAmt(l,p)));const pe=$('[data-field="price"]',sh);if(pe&&pe!==skip)pe.value=p.price}}
  const card=$(`.oc[data-prow="${p.id}"]`); if(card)card.outerHTML=mOutCard(j,l,p);
  const tt=$('#sheet [data-r="ospec"]'); if(tt&&sh)tt.textContent=outSpec(l,p);
}
/* 规则和 PC 的 plateInput 一样，只是改完以后更新的是卡片和弹层 */
function plateInput(t){
  const l=plateLock(t.dataset.plate); if(!l)return; const p=l.plates.find(x=>x.id===t.dataset.plate), j=jobOf(l), f=t.dataset.field;
  if(f==='src'){const to=lockById(t.value); if(to&&to!==l){l.plates=l.plates.filter(x=>x!==p);to.plates.push(p);syncPrice(to,p);syncCartOut(to,p);state.activeLock=to.id} return render()}
  if(['len','w','qty'].includes(f))p[f]=Math.max(0,Math.floor(num(t.value)));
  else if(f==='cutM')p.cutM=Math.max(0,num(t.value));
  else if(f==='price'){p.price=Math.max(0,num(t.value));p.auto=false}
  else if(f==='mode'){p.mode=t.value;p.auto=true}
  else p[f]=t.value;
  syncPrice(l,p); syncCartOut(l,p);
  if(f==='mode')return render();
  mOutPatch(j,l,p,t); patchJob(j); mTabbar();
}
function jobFeeInput(t){
  const j=curJob(); if(!j)return; j.fee=Math.max(0,num(t.value));
  jobLocks(j).forEach(l=>l.plates.forEach(p=>{syncPrice(l,p);syncCartOut(l,p)}));
  state.cart.forEach(x=>{if(x.type==='fee'&&x.jobId===j.id){x.price=j.fee;x.basePrice=j.fee;x.amtFix=null}});
  const o=$('#lkOuts'); if(o)o.innerHTML=mJobOuts(j); patchJob(j);
}
MS.out=s=>{
  const l=plateLock(s.id); if(!l)return null;
  const p=l.plates.find(x=>x.id===s.id), j=jobOf(l), c=item(l.coilId), ls=jobLocks(j), t=j.type, dis=p.docNo?'disabled':'', at=`data-plate="${p.id}"`, ms=outModes(l);
  const inp=(f,lab,v,o={})=>`<label class="fld ${o.w2?'w2':''}"><span>${lab}${o.em?`<em>${o.em}</em>`:''}</span><input class="in ${o.txt?'':'num'}" ${o.txt?'':`inputmode="${o.dec?'decimal':'numeric'}"`} ${at} data-field="${f}" value="${v}" placeholder="${o.ph||''}" ${dis}></label>`;
  const fill=p.docNo?'':`最多 <b data-r="mx">${maxQty(l,p,lockRemain(l)+outUse(l,p))}</b> · <a class="lnk" data-act="outFill" data-id="${p.id}">排满</a>`;
  const quick=(arr,f)=>p.docNo?'':`<div class="lens w2" style="margin-top:-2px">${arr.map(v=>`<button class="lenchip c" data-act="mOutSet" data-id="${p.id}" data-f="${f}" data-v="${v}">${v}</button>`).join('')}</div>`;
  let size;
  if(t==='纵剪')size=inp('w','条宽（mm）',p.w||'',{ph:'条宽'})+inp('qty','条数',p.qty,{em:fill})+quick(SLITW.filter(w=>w<c.width),'w')
    +`<div class="fld"><span>单条重（吨）</span><b class="ro" data-r="u">${f3(unitTheo(l,p))}</b></div><div class="fld"><span>重量（吨）</span><b class="ro" data-r="theo">${f3(outTheo(l,p))}</b></div><div class="fld"><span>占宽（mm）</span><b class="ro" data-r="x">${p.w*p.qty}</b></div>`;
  else if(t==='激光')size=inp('name','零件名称 / 图号',esc(p.name),{txt:1,w2:1,ph:'零件名称 / 图号'})+inp('len','长（mm）',p.len||'')+inp('w','宽（mm）',p.w||'')+inp('qty','件数',p.qty,{em:fill})+inp('cutM','切割长度（米/件）',p.cutM,{dec:1})
    +`<div class="fld"><span>单件净重（kg）</span><b class="ro" data-r="u">${fmt(unitTheo(l,p)*1000,1)}</b></div><div class="fld"><span>净重（吨）</span><b class="ro" data-r="theo">${f3(outTheo(l,p))}</b></div>`;
  else size=inp('len','长度（mm）',p.len||'',{ph:'定尺长度',em:`厚宽 ${tf(c)}×${c.width}`})+inp('qty','张数',p.qty,{em:fill})+quick(LENS,'len')
    +`<div class="fld"><span>单张理重（kg）</span><b class="ro" data-r="u">${fmt(unitTheo(l,p)*1000,1)}</b></div><div class="fld"><span>理重（吨）</span><b class="ro" data-r="theo">${f3(outTheo(l,p))}</b></div><div class="fld"><span>耗卷（吨）</span><b class="ro" data-r="x">${f3(outUse(l,p))}</b></div>`;
  return {title:`<i class="dot c${l.plates.indexOf(p)%6}"></i><span data-r="ospec">${esc(outSpec(l,p))}</span>`,
    body:`<div data-osh="${p.id}">${p.docNo?`<div class="tip">已转订单 ${p.docNo}，不能再改。</div>`:''}<div class="fg">
      ${ls.length>1&&!p.docNo?`<label class="fld w2"><span>来源${srcU(l)}</span><select class="in" ${at} data-field="src">${ls.map(x=>`<option value="${x.id}" ${x.id===l.id?'selected':''}>${srcName(item(x.coilId))}（余 ${f3(lockRemain(x))} 吨）</option>`).join('')}</select></label>`:`<div class="fld w2"><span>来源${srcU(l)}</span><b class="ro" style="justify-content:flex-start">${srcName(c)}</b></div>`}
      ${size}
      <div class="errm w2" data-r="ov" ${lockOver(l)?'':'hidden'}>${srcName(c)} 已经排超了：减少数量、点「排满」${ls.length>1?'、把来源换到别的'+srcU(l):''}，或者追加锁${srcU(l)}</div>
      ${j.settle==='out'?`<label class="fld"><span>计价方式</span><select class="in" ${at} data-field="mode" ${p.docNo||ms.length<2?'disabled':''}>${ms.map(m=>`<option ${m===p.mode?'selected':''}>${m}</option>`).join('')}</select></label>
        ${inp('price',`单价（${outPU(l,p)}）`,p.price,{dec:1})}<div class="fld w2"><span>金额（元）</span><b class="ro" data-r="amt">${fmt(outAmt(l,p))}</b></div>`:'<div class="fld w2"><span>结算</span><b class="ro" style="justify-content:flex-start">随原料结算，不单独计价</b></div>'}
      <label class="fld"><span>交货日期</span><input class="in" type="date" ${at} data-field="due" value="${p.due}" ${dis}></label>
      ${inp('note','备注',esc(p.note),{txt:1,ph:'包装 / 公差等'})}</div></div>`,
    foot:`${p.docNo?'':`<button class="btn danger" data-act="outDel" data-id="${p.id}">删除</button>`}<button class="btn pri blk" data-act="mClose">完成</button>`};
};
MS.jobMore=()=>{
  const j=curJob(); if(!j)return null; const ph=jobPhase(j), u=srcU(jobLocks(j)[0]), dis=ph==='ordered'?'disabled':'', ex=jobExpire(j), ce=ph==='ordered'||canExtend(j), q=!ce&&mAsk(j);
  return {title:j.no,body:`<button class="opt" data-act="mDo" data-do="jobAppend" ${dis}>${IC.plus}<span>追加锁${u}<small>回库存里再选，新锁的并进这张加工单</small></span></button>
    ${j.type==='开平'?`<button class="opt" data-act="mDo" data-do="openDemand" ${dis}>${IC.layers}<span>按开平板需求配卷<small>录客户要的板，新锁的卷追加到这张加工单</small></span></button>`:''}
    ${ce?`<button class="opt" data-act="mDo" data-do="lockExtend" ${dis}>${IC.bolt}<span>延期 24 小时<small>${ph==='ordered'?'已转订单，锁定至发货':`${ex<=now()?'已经到期，从现在起算 24 小时。':''}新的到期时间 ${dtstr(extendTo(ex))}`}</small></span></button>`
      :q&&!q.no?`<button class="opt" data-act="mAskOff" data-id="${j.id}">${IC.bolt}<span>撤回延期申请<small>${esc(mAskSt(q))}</small></span></button>`
      :`<button class="opt" data-act="mSheet" data-k="askExt" data-id="${j.id}">${IC.bolt}<span>请主管延期<small>从锁定算起，再延期就超过 ${LOCKMAXH} 小时了：自己延不了，选个原因请${MBOSS}延${q?`。上一次${mByN(q.no.by)}没同意：${esc(mAskWhy(q.no))}`:''}</small></span></button>`}
    <button class="opt danger" data-act="mDo" data-do="lockRelease" ${dis}>${IC.x}<span>解锁释放<small>原料恢复可售，已录的加工明细一并删除</small></span></button>
    <button class="opt" data-act="mDo" data-do="mApsJob">${IC.layers}<span>生产进度<small>排程和进度跟踪在 PC 端「生产排程」里</small></span></button>`};
};

/* ---------- 快速锁卷 / 锁板：手机上是一整页，客户、时长、锁定价在最上面 ---------- */
function mLockFormPage(){
  const d=state.ld, coil=d.kind==='coil', aj=d.jobId&&jobById(d.jobId), on=(a,b)=>a===b?'on':'', pn=d.type==='激光'?'切割':d.type;
  const types=coil?[['开平','开平（卷→板）'],['纵剪','纵剪（卷→条）']]:[['激光','激光切割（板→零件）']];
  return {key:'lockform',html:mHd(aj?`追加锁料到 ${aj.no}`:coil?'快速锁卷':'锁板 · 激光切割',{back:'closeModal',sub:'先锁资源和价格，加工明细可以稍后补'})
    +`<main class="bd" id="pgBody"><div class="card">
      ${d.ids.map(id=>{const c=item(id);return `<div class="srcc"><b>${coil?c.coilNo:c.card}</b>${c.availPcs<=0?' <span class="chip warn">在途预锁</span>':''}${d.ids.length>1?`<a class="lnk xs" style="float:right" data-act="ldRemove" data-id="${id}">移除</a>`:''}
          <div class="sub xs">${coil?'':c.sub+' '}${c.spec} · ${c.material} · ${c.origin} · ${coil?`${f3(c.weight)} 吨 · 实厚 ${c.actThick.toFixed(2)}`:`可用 ${c.availPcs} ${c.unit} · 单张 ${f3(c.pieceWt)} 吨`} · 挂牌 ${f0(c.price)}</div>
          <div class="r">${coil?'':`<span>锁定张数</span><input class="in num" inputmode="numeric" data-ldq="${id}" value="${d.qtys[id]}">`}<span>锁定价</span><input class="in num" inputmode="decimal" data-ldp="${id}" value="${d.prices[id]}"></div></div>`}).join('')}
      <label class="fld"><span>锁定客户 <i>*</i></span><select class="in" data-ld="customer" id="ldCust" ${aj?'disabled':''}>${custOpts(d.customer)}</select></label>
      <div class="bt">锁定时长<span class="muted">　累计超过 72 小时的延期要主管来延</span></div><div class="hrs">${[[2,'2 小时'],[8,'当日有效'],[24,'24 小时'],[48,'48 小时'],[72,'72 小时']].map(([h,t])=>`<button class="hr ${on(d.hours,h)}" data-act="ldHours" data-h="${h}">${t}</button>`).join('')}</div>
      <div class="bt">加工方式</div><div class="hrs">${types.map(([k,t])=>`<button class="hr ${on(d.type,k)}" data-act="ldType" data-k="${k}" ${aj?'disabled':''}>${t}</button>`).join('')}</div>
      ${M.ldMore?`<div class="bt">结算方式</div><div class="hrs"><button class="hr ${on(d.settle,'out')}" data-act="ldSettle" data-k="out" ${aj?'disabled':''}>按成品结算（卖${coil?(d.type==='纵剪'?'条':'板'):'件'}）</button><button class="hr ${on(d.settle,'src')}" data-act="ldSettle" data-k="src" ${aj?'disabled':''}>按原料结算（卖${coil?'卷':'板'}代${pn}）</button></div>
        <div class="muted xs" style="margin-top:6px">${d.settle==='src'?`开单按原${coil?'卷':'板'}重量 × 锁定价结算，加工费单列；成品和余料全部交给客户`:'按加工出的成品计价，单价 = 锁定价 + 加工费，余料归我方'}</div>
        <div class="fg"><label class="fld"><span>${pn}加工费（${FEEU[d.type]}）</span><input class="in num" inputmode="decimal" data-ld="fee" value="${d.fee}" ${aj?'disabled':''}></label>
          <label class="fld"><span>定金（元，选填）</span><input class="in num" inputmode="decimal" data-ld="deposit" value="${esc(d.deposit)}" placeholder="0.00"></label>
          <label class="fld w2"><span>发货要求</span><select class="in" data-ld="ship" ${aj?'disabled':''}>${shipOpts(d.ship)}</select></label>
          <label class="fld w2"><span>备注</span><input class="in" data-ld="note" value="${esc(d.note)}" placeholder="如：电话确认，先锁 3.0 的料，明天给尺寸"></label></div>`
        :`<button class="more" data-act="mLdMore"><span>${d.settle==='src'?`按原料结算（代${pn}）`:'按成品结算'} · 加工费 ${d.fee} ${FEEU[d.type]}${d.ship?' · '+shipName(d.ship):''}</span><em>结算 / 加工费 / 定金 / 备注 ›</em></button>`}
      <div class="sumline" id="ldSum">${ldSum()}</div></div></main>
    <footer class="ft jf"><label class="ck jt"><input type="checkbox" data-ld="then" ${d.then?'checked':''}>锁定后马上录加工明细</label>
      <button class="btn blk" data-act="closeModal">取消</button><button class="btn lock lg blk" data-act="confirmLock">${IC.lock}确认锁定</button></footer>`};
}

/* ---------- 按开平板需求配卷 ---------- */
function mDemandRes(){
  const d=state.dm; if(!d.result)return '';
  return `<div class="card res"><h4>${IC.layers}配卷结果</h4><div class="muted xs">先用这个客户已锁、还有余量的卷，再用现货卷，库龄长的先出；可开张数按实厚算</div>
    ${d.result.map(x=>{const r=x.row;return `<div class="rr"><b>${num(r.th).toFixed(1)}×${r.w}×${r.len}</b> ${r.mat}　要 ${r.qty} 张
      ${x.allocs.map(a=>{const c=item(a.coilId);return `<div class="al"><div><b>${c.coilNo}</b> × ${a.qty} 张<br><span class="muted">${f3(c.weight)} 吨 · ${c.origin} · 实厚 ${c.actThick.toFixed(2)} · 理重 ${f3(a.qty*sheetWt(c.thick,c.width,num(r.len)))} 吨 · 耗卷 ${f3(a.qty*sheetWt(c.actThick,c.width,num(r.len)))} 吨</span></div>
        ${a.isNew?`<span class="chip lock">${IC.lock}新锁 ${f0(c.price)}</span>`:'<span class="chip ok">已锁 · 用余量</span>'}</div>`}).join('')}
      ${x.short?`<div class="badc b" style="margin-top:4px">缺口 ${x.short} 张：没有能锁的匹配卷，可以在销售订单里把缺口按「非现货」订货，或调整规格</div>`:''}</div>`}).join('')}</div>`;
}
function mDemandPage(){
  const d=state.dm, sp=coilSpecs(), aj=d.jobId&&jobById(d.jobId);
  return {key:'demand',html:mHd('按开平板需求配卷',{back:'closeModal',sub:'先录客户要的板，系统推荐并锁定来源卷；一种板可以由多个卷开出'})
    +`<main class="bd" id="pgBody"><div class="card"><div class="fg" style="margin-top:0"><label class="fld w2"><span>客户 <i>*</i></span><select class="in" data-dm="customer" ${aj?'disabled':''}>${custOpts(d.customer)}</select></label>
        <label class="fld w2"><span>新锁卷的锁定时长</span><select class="in" data-dm="hours">${[[8,'当日有效'],[24,'24 小时'],[48,'48 小时'],[72,'72 小时']].map(([h,t])=>`<option value="${h}" ${d.hours===h?'selected':''}>${t}</option>`).join('')}</select></label></div>
      ${d.rows.map((r,i)=>{const ths=Object.keys(sp[r.mat]||{}).map(Number).sort((a,b)=>a-b), ws=[...((sp[r.mat]||{})[r.th]||[])].sort((a,b)=>a-b), sw=sheetWt(num(r.th),num(r.w),num(r.len));
        return `<div class="dmr"><div class="g3"><label class="fld"><span>材质</span><select class="in" data-dmr="${i}" data-field="mat">${Object.keys(sp).map(m=>`<option ${m===r.mat?'selected':''}>${m}</option>`).join('')}</select></label>
            <label class="fld"><span>厚度</span><select class="in" data-dmr="${i}" data-field="th">${ths.map(t=>`<option value="${t}" ${t===num(r.th)?'selected':''}>${t.toFixed(1)}</option>`).join('')}</select></label>
            <label class="fld"><span>宽度</span><select class="in" data-dmr="${i}" data-field="w">${ws.map(w=>`<option ${w===num(r.w)?'selected':''}>${w}</option>`).join('')}</select></label></div>
          <div class="g2"><label class="fld"><span>长度（mm）</span><input class="in num" inputmode="numeric" data-dmr="${i}" data-field="len" value="${r.len}" list="lens"></label>
            <label class="fld"><span>张数</span><input class="in num" inputmode="numeric" data-dmr="${i}" data-field="qty" value="${r.qty}"></label></div>
          <div class="ft2"><span>单张理重 <b data-r="sw${i}">${fmt(sw*1000,1)}</b> kg · 理计 <b data-r="tw${i}">${f3(sw*num(r.qty))}</b> 吨</span>${d.rows.length>1?`<a class="lnk" data-act="dmDel" data-i="${i}">删除</a>`:''}</div></div>`}).join('')}
      <datalist id="lens">${LENS.map(l=>`<option value="${l}">`).join('')}</datalist>
      <div class="addrow" style="margin:10px 0 0"><button class="btn" data-act="dmAdd">${IC.plus}加一种板</button><button class="btn lock" style="border-style:solid" data-act="dmRun">${IC.bolt}智能配卷</button></div></div>
      <div id="dmRes">${mDemandRes()}</div>
      <div class="tip">${aj?`新锁的卷会追加到加工订货单 <b>${aj.no}</b>。`:'这次新锁的卷合并成一张开平加工订货单（按成品结算，可以在加工订货单里改成按原料结算）。'}板宽比卷宽小的需求，先对卷做「纵剪」加工订货。</div></main>
    <footer class="ft jf"><span class="jt">确认后：新卷马上锁定，开平板明细写进对应卷的排板</span><button class="btn blk" data-act="closeModal">取消</button>
      <button class="btn lock lg blk" data-act="dmConfirm" ${d.result&&d.result.some(x=>x.allocs.length)?'':'disabled'}>${IC.lock}确认配卷并锁定</button></footer>`};
}
Object.assign(A,{
  mOut:el=>{M.sheet={k:'out',id:el.dataset.id};mRenderSheet();mDesk()},
  mOutSet:el=>{const inp=$(`[data-plate="${el.dataset.id}"][data-field="${el.dataset.f}"]`);if(!inp)return;inp.value=el.dataset.v;plateInput(inp)},
  mLdMore:()=>{M.ldMore=true;render()},
  mApsJob:()=>toast('这张加工单的排程和生产进度在 PC 端「生产排程 › 进度跟踪」里看','ok',4000),
  /* 加一种成品：规则同 PC，加完直接打开这一条的编辑弹层 */
  outAdd:el=>{const j=curJob(),l=curLock(),v=+el.dataset.v,x=PARTS[v-1],o=j.type==='纵剪'?{w:v}:j.type==='激光'?(x?{name:x[0],len:x[1],w:x[2],cutM:x[3]}:{}):{len:v};
    const ok=j.type==='纵剪'?o.w>0:o.len>0, mx=ok?maxQty(l,o,lockRemain(l)):0;
    if(ok&&mx<=0)return toast(`${srcName(item(l.coilId))} 余量不足${jobLocks(j).length>1?`，可以先点选其他来源${srcU(l)}`:''}，或「追加锁${srcU(l)}」`,'warn');
    const p=newOut(l,Object.assign(o,{qty:ok?Math.min(mx,j.type==='开平'?50:j.type==='纵剪'?1:20):0}));l.plates.push(p);M.sheet={k:'out',id:p.id};render();
    const inp=$(`[data-plate="${p.id}"][data-field="${ok?'qty':j.type==='纵剪'?'w':j.type==='激光'?'name':'len'}"]`);inp&&(inp.focus(),inp.select())},
});
mWrap('pickJob',(o,el)=>{M.jobOpen=true;state.activeJob=el.dataset.id;state.activeLock=null;render()});
mWrap('goLock',(o,el)=>{M.sheet=null;M.paper=null;M.jobOpen=true;o(el)});
mWrap('confirmLock',(o,el)=>{const d=state.ld;if(d&&d.customer){if(d.then||d.jobId)M.jobOpen=true;M.multi=false;M.ldMore=false}o(el)});
mWrap('dmConfirm',(o,el)=>{const d=state.dm;if(!d||!d.result||!d.result.some(x=>x.allocs.length))return toast('先点「智能配卷」，有能分配的卷再确认','warn');M.jobOpen=true;o(el)});
/* 在列表页点「配卷」不默认追加到某一张加工单；在某张开平单里点才追加 */
mWrap('openDemand',(o,el)=>{const a=state.activeJob;if(!(state.tab==='lock'&&M.jobOpen))state.activeJob=null;o(el);state.activeJob=a});
