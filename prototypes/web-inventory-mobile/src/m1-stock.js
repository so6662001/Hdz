/* ---------- 可用库存 ---------- */
const MSORT=[['',1,'默认'],['price',1,'价格低到高'],['price',-1,'价格高到低'],['availWt',-1,'可用重量多到少'],['age',-1,'库龄长到短'],['age',1,'库龄短到长'],['spec',1,'按规格排']];
function mStatus(it){
  const st=statusOf(it), l=lockOf(it.id), occ=it.reservedPcs?`<span class="muted xs">占用 ${it.reservedPcs}${it.unit}</span>`:'';
  if(st==='lock'){const ph=phase(l), j=jobOf(l);
    return `<span class="chip lock">${IC.lock}${esc(cshort(l.customer))} · ${j.settle==='src'?'代':''}${j.type}</span>`
      +(ph==='empty'?'<span class="chip warn">待录明细</span>':ph==='ordered'?'<span class="chip ok">已转订单</span>':`<span class="chip pri">已排 ${Math.round(lockUsed(l)/usableOf(l)*100)}%</span>`)
      +(ph!=='ordered'?`<span class="${soon(l)?'badc b':'muted'} xs" data-exp="${l.expireAt}">${remainText(l.expireAt)}</span>`:'')}
  const cut=locksOf(it.id).map(x=>`<span class="chip lock">${IC.lock}${esc(cshort(x.customer))} 锁 ${x.qty} ${it.unit} · 切割</span>`).join('');
  if(st==='transit')return `<span class="chip warn">在途 ${it.transitPcs}${it.unit}</span>${it.isCoil?'<span class="muted xs">可预锁</span>':''}`;
  if(st==='zero')return `<span class="chip">无可用</span>${occ}${cut}`;
  return `<span class="chip ok">可售</span>${occ}${age(it)>90?'<span class="chip warn">超期库存</span>':''}${cut}`;
}
function mStockCard(it){
  const st=statusOf(it), sel=state.sel.has(it.id), inCart=state.cart.some(l=>l.itemId===it.id), l=lockOf(it.id), a=age(it);
  let ops='';
  if(!M.multi){
    if(st==='ok')ops+=inCart?'<span class="chip pri">已在清单</span>':`<button class="btn sm" data-act="addOne" data-id="${it.id}">${IC.plus}加入清单</button>`;
    if(canLock(it))ops+=`<button class="btn sm lock" data-act="lockOne" data-id="${it.id}">${IC.lock}锁卷</button>`;
    if(canCut(it))ops+=`<button class="btn sm lock" data-act="lockOne" data-id="${it.id}">${IC.lock}切割</button>`;
    if(l)ops+=`<button class="btn sm" data-act="goLock" data-id="${l.id}">${IC.layers}${phase(l)==='ordered'?'加工明细':'录明细'}</button>`;
  }
  return `<div class="sc ${sel?'sel':''} ${st==='zero'?'dim':''}" data-act="${M.multi?'mSel':'mItem'}" data-id="${it.id}">
    ${M.multi?`<i class="ckb ${sel?'on':''} ${selectable(it)?'':'dis'}">${sel?IC.check:''}</i>`:''}
    <div class="sc-m"><div class="sc-1"><b>${esc(it.sub)} ${esc(it.spec)}</b><span class="price">${mP(it.price)}<small>元/吨</small></span></div>
      <div class="sc-2">${esc(it.material)} · ${esc(it.origin)} · ${esc(it.wh)}${it.loc?' '+esc(it.loc):''}</div>
      <div class="sc-2 muted">卡号 ${it.card}${it.coilNo?' · '+it.coilNo:''}${it.actThick?' · 实厚 '+it.actThick.toFixed(2):''} · 库龄 <span class="${a>90?'warnc b':''}">${a}</span> 天</div>
      <div class="sc-3"><span class="av"><b>${it.availPcs}</b> ${it.unit} / <b>${f3(availWt(it))}</b> 吨</span><span class="sts">${mStatus(it)}</span></div>
      ${ops?`<div class="sc-4">${ops}</div>`:''}</div></div>`;
}
function mStockTop(){
  const f=state.f, cats={}; STOCK.forEach(it=>{(cats[it.cat]=cats[it.cat]||{})[it.sub]=1});
  const q=(k,t,lk)=>`<button class="pill ${lk?'lk':''} ${f.quick===k?'on':''}" data-act="quick" data-q="${k}">${t}</button>`;
  const c=(k,t)=>`<button class="pill ${f.cat===k?(f.sub?'half':'on'):''}" data-act="mCat" data-cat="${k}">${t}</button>`;
  const subs=f.cat?Object.keys(cats[f.cat]||{}):[];
  return `<div class="pills">${q('coil',IC.bolt+'可锁卷',1)}${q('cut',IC.bolt+'可切割板材',1)}${q('locked',IC.lock+'已锁定',1)}${q('old','库龄＞90天')}${q('new','近7天入库')}</div>
    <div class="pills">${c('','全部')}${['卷材','板材','型材','管材','建材'].filter(x=>cats[x]).map(x=>c(x,x)).join('')}</div>
    ${subs.length>1?`<div class="pills">${subs.map(s=>`<button class="pill s ${f.sub===s?'on':''}" data-act="mCat" data-cat="${f.cat}" data-sub="${s}">${s}</button>`).join('')}</div>`:''}`;
}
function mStockAlert(){
  const aj=state.appendJob&&jobById(state.appendJob);
  if(aj){const las=aj.type==='激光';
    return `<div class="alert lk">${IC.lock}<span>正在给 <b>${aj.no}</b>（${esc(cshort(aj.customer))} · ${las?'激光切割':aj.type}）追加锁${las?'板':'卷'}：${las?'点板材上的「切割」':'勾选热轧卷（或点搜索框右边的扫码，对着卷标签连续扫），点底部「追加锁卷」'}，新锁的并进这张加工单。</span><button class="btn sm" data-act="cancelAppend">取消</button></div>`}
  const cs=STOCK.filter(canLock);
  return `<div class="alert">${IC.bolt}<span><b>行情快涨</b>　热卷 Q235B 3.0 <b>3,850</b> <i>↑60</i>　可锁 <b>${cs.length}</b> 卷 / ${f3(cs.reduce((s,x)=>s+x.weight,0))} 吨</span><button class="btn sm lock" data-act="quick" data-q="coil">${state.f.quick==='coil'?'看全部':'只看可锁卷'}</button></div>`;
}
const mFltN=()=>{const f=state.f;return [f.wh,f.material,f.origin,f.t1,f.t2,f.w1,f.w2,f.age].filter(x=>x!=='').length+(f.whg!=='all')+f.onlyOk+f.zero+!f.transit};
function mStockPage(){
  return {key:'stock',root:true,noTab:M.multi,after:mStockPatch,html:`<header class="hd srchd"><div class="srch">${IC.search}<input class="in" id="kw" data-f="kw" type="search" enterkeyhint="search" autocomplete="off" placeholder="品名 规格 材质 产地 卡号，空格隔开" value="${esc(state.f.kw)}"><button class="scanb" data-act="mScan" aria-label="扫码">${IC.scan}</button></div>
      <button class="hbtn" data-act="mSheet" data-k="filter" id="fltBtn"></button>${mBell()}<button class="hbtn q" data-act="mSheet" data-k="notes" aria-label="原型说明">?</button></header>
    <main class="bd" id="pgBody"><div id="stTop"></div><div id="stAlert"></div><div class="tool" id="stTool"></div><div id="stList"></div></main><div id="stSel"></div>`};
}
/* 搜索框每敲一个字 PC 的代码都会调 renderStock：这里只换列表那几块，搜索框不动，键盘不会收起 */
function renderStock(){ if(M.pg==='stock'&&$('#stList'))mStockPatch(); else render() }
function renderSelbar(){mSelBar()}
function mStockPatch(){
  const rows=sorted(filtered()), f=state.f, so=MSORT.find(x=>x[0]===state.sort.k&&x[1]===state.sort.dir)||MSORT[0], n=mFltN();
  const key=it=>[it.sub,it.spec,it.material,it.origin].join('|');
  $('#stTop').innerHTML=mStockTop(); $('#stAlert').innerHTML=mStockAlert();
  $('#fltBtn').innerHTML=`${IC.filter}筛选${n?`<i class="bdg">${n}</i>`:''}`;
  $('#stTool').innerHTML=`<span>共 <b>${rows.length}</b> 条 · <b>${f3(rows.reduce((s,x)=>s+availWt(x),0))}</b> 吨</span><span class="sp"></span>
    <button class="tl ${state.sort.k?'on':''}" data-act="mSheet" data-k="sort">${IC.sort}${so[2]}</button><button class="tl ${state.group?'on':''}" data-act="mGroup">${IC.layers}汇总</button>
    <button class="tl ${M.multi?'on':''}" data-act="mMulti">${IC.check}多选</button><button class="tl" data-act="mSheet" data-k="stockMore" aria-label="更多">${IC.more}</button>`;
  let h='', last='';
  rows.forEach(it=>{
    if(state.group&&key(it)!==last){last=key(it);const g=rows.filter(x=>key(x)===last);
      h+=`<div class="grp"><b>${esc(it.sub)} ${esc(it.spec)}</b>　${esc(it.material)} · ${esc(it.origin)}<span>${g.length} 个卡号 · 可用 ${g.reduce((s,x)=>s+x.availPcs,0)} ${it.unit} · ${f3(g.reduce((s,x)=>s+availWt(x),0))} 吨 · 均价 ${f0(g.reduce((s,x)=>s+x.price,0)/g.length)}</span></div>`}
    h+=mStockCard(it);
  });
  if(!rows.length)h=`<div class="empty">${IC.box}没有符合条件的现货，试试减少筛选条件${f.kw.trim()?`<div style="margin-top:12px"><button class="btn ns" data-act="nsOpen" data-kw="${esc(f.kw)}">${IC.plus}按「${esc(f.kw.trim())}」添加非现货</button></div><div class="xs" style="margin-top:6px">客户要订货（期货 / 订货规格）时用</div>`:''}</div>`;
  else h+=`<div class="lsum">可用数量合计 ${f0(rows.reduce((s,x)=>s+x.availPcs,0))} · 可用金额合计 ¥${fmt(rows.reduce((s,x)=>s+availWt(x)*x.price,0))}<br>示例数据 ${STOCK.length} 条，正式环境下拉加载</div>`;
  $('#stList').innerHTML=h;
  const fn=$('#fltN'); if(fn)fn.textContent=rows.length;
  mSelBar();
}
function mSelBar(){
  const el=$('#stSel'); if(!el)return; if(!M.multi){el.innerHTML='';return}
  const ids=[...state.sel].map(item).filter(Boolean), forCart=ids.filter(canCart), forLock=ids.filter(canLock), forCut=ids.filter(canCut);
  const w=ids.reduce((s,x)=>s+(x.availPcs>0?availWt(x):x.pieceWt*x.transitPcs),0);
  el.innerHTML=`<div class="ft selbar"><span class="st">已选 <b>${ids.length}</b> 条<small>${f3(w)} 吨</small></span>
    ${state.appendJob?'':`<button class="btn pri" data-act="addSel" ${forCart.length?'':'disabled'}>${IC.cart}加入清单${forCart.length?' '+forCart.length:''}</button>`}
    ${forLock.length||!forCut.length?`<button class="btn lock" data-act="lockSel" data-k="coil" ${forLock.length?'':'disabled'}>${IC.lock}${state.appendJob?'追加锁卷':'快速锁卷'}${forLock.length?' '+forLock.length:''}</button>`:''}
    ${forCut.length?`<button class="btn lock" data-act="lockSel" data-k="plate">${IC.lock}切割 ${forCut.length}</button>`:''}
    <button class="btn ghost" data-act="clearSel">退出</button></div>`;
}
function mCoilMini(l){
  const c=item(l.coilId), j=jobOf(l), ph=phase(l), n=jobLocks(j).length;
  return `<div class="mini"><h5>${IC.lock}${j.no} · ${esc(l.customer)}</h5>
    <div>锁定价 <b>${f0(l.lockPrice)}</b> 元/吨 · ${j.type}加工费 <b>${j.fee}</b> ${FEEU[j.type]} · ${j.settle==='src'?`按原料结算（代${j.type}）`:'按成品结算'}</div>
    <div>${ph==='ordered'?'已转订单，锁定至发货':`锁定至 <b>${dtstr(l.expireAt)}</b>（<span class="${soon(l)?'badc b':''}" data-exp="${l.expireAt}">${remainText(l.expireAt)}</span>）`}</div>
    ${allocBar(l)}
    <div>${c.isCoil?'卷重':'板重'} <b>${f3(srcWt(l))}</b> 吨 · 已排 <b>${f3(lockUsed(l))}</b> 吨 · 余量 <b>${f3(Math.max(0,lockRemain(l)))}</b> 吨${n>1?` · 本单 ${n} ${srcU(l)}合并加工`:''}</div>
    ${l.plates.length?l.plates.map((p,i)=>`<div class="pl"><i class="dot c${i%6}"></i><b>${esc(outSpec(l,p))}</b>　${p.qty} ${OUTU[j.type]} · ${f3(outTheo(l,p))} 吨　${outState(l,p)}</div>`).join(''):`<div class="pl"><span class="chip warn">已锁定，还没录${j.type}明细</span></div>`}
    <div style="margin-top:8px"><button class="btn sm lock" data-act="goLock" data-id="${l.id}">${IC.layers}${ph==='ordered'?'查看加工明细':'去录入 / 调整加工明细'}</button></div></div>`;
}
MS.item=s=>{
  const it=item(s.id); if(!it)return null;
  const st=statusOf(it), inCart=state.cart.some(l=>l.itemId===it.id), ls=locksOf(it.id);
  let ops=`<button class="btn" data-act="mDo" data-do="cardInfo" data-id="${it.id}">进出明细</button>`;
  if(canLock(it))ops+=`<button class="btn lock blk" data-act="mDo" data-do="lockOne" data-id="${it.id}">${IC.lock}锁卷</button>`;
  if(canCut(it))ops+=`<button class="btn lock blk" data-act="mDo" data-do="lockOne" data-id="${it.id}">${IC.lock}锁板切割</button>`;
  if(st==='ok')ops+=inCart?'<button class="btn blk" disabled>已在清单</button>':`<button class="btn pri blk" data-act="mDo" data-do="addOne" data-id="${it.id}">${IC.plus}加入清单</button>`;
  return {title:`${esc(it.sub)} ${esc(it.spec)}`,
    body:`<div class="it-h"><div><div class="sub">${esc(it.material)} · ${esc(it.origin)}</div><div class="sts" style="margin-top:6px">${mStatus(it)}</div></div><span class="price">${mP(it.price)}<small>元/吨 含税</small></span></div>
      <div class="kvg">${mKv('卡号',it.card)}${mKv('卷号 / 捆包号',it.coilNo)}${mKv('仓库 / 库位',esc(it.wh)+(it.loc?' · '+esc(it.loc):''))}${mKv('入库日期',`${it.inDate}（库龄 ${age(it)} 天）`)}
        ${mKv('可用数量',`${it.availPcs} ${it.unit}`)}${mKv('可用重量',f3(availWt(it))+' 吨')}${mKv('件重',f3(it.pieceWt)+' 吨')}${mKv('理论件重',f3(it.theoWt)+' 吨')}
        ${mKv('实厚',it.actThick?it.actThick.toFixed(2)+' mm':'')}${mKv('单位长度',it.lenM?it.lenM.toFixed(3)+' 米':'')}${mKv('销售占用',it.reservedPcs?it.reservedPcs+' '+it.unit:'')}${mKv('预入在途',it.transitPcs?it.transitPcs+' '+it.unit:'')}
        ${mKv('可用金额','¥'+fmt(availWt(it)*it.price))}${mKv('供应商',esc(it.supplier))}</div>
      ${ls.map(mCoilMini).join('')}`,foot:ops};
};
MS.sort=()=>({title:'排序',body:MSORT.map((s,i)=>`<button class="opt ${state.sort.k===s[0]&&(!s[0]||state.sort.dir===s[1])?'on':''}" data-act="mSort" data-i="${i}">${s[2]}${i?'':'<small>按入库批次</small>'}</button>`).join('')});
MS.stockMore=()=>({title:'更多',body:`<button class="opt" data-act="mDo" data-do="nsOpen">${IC.plus}<span>添加非现货<small>客户要订货（期货 / 订货规格），不占库存</small></span></button>
  <button class="opt" data-act="mDo" data-do="openDemand">${IC.layers}<span>按开平板需求配卷<small>先录客户要的板，系统推荐并锁定来源卷</small></span></button>
  <button class="opt" data-act="mDo" data-do="mShare">${IC.share}<span>复制资源单文字<small>把当前筛选出的可售现货整理成文字，粘贴到微信</small></span></button>
  <button class="opt" data-act="mSheet" data-k="notes">${IC.doc}<span>原型说明</span></button>`});
MS.filter=()=>{
  const f=state.f, opt=(arr,ph,cur)=>`<option value="">${ph}</option>`+arr.map(v=>`<option ${v===cur?'selected':''}>${v}</option>`).join(''), u=k=>[...new Set(STOCK.map(s=>s[k]))];
  const g={all:STOCK.length}; STOCK.forEach(it=>{g[WHG[it.wh]]=(g[WHG[it.wh]]||0)+1});
  return {title:'筛选',right:`<button class="hbtn" data-act="resetFilters">重置</button>`,
    body:`<div class="bt">仓库分组</div><div class="hrs">${[['all','所有仓库'],['路边库','路边库'],['临调库','临调库'],['其他库','其他库（含加工库）']].map(([k,t])=>`<button class="hr p ${f.whg===k?'on':''}" data-act="whg" data-g="${k}">${t} ${g[k]||0}</button>`).join('')}</div>
      <div class="fg"><label class="fld"><span>仓库</span><select class="in" data-f="wh">${opt(u('wh'),'全部仓库',f.wh)}</select></label>
        <label class="fld"><span>库龄</span><select class="in" data-f="age">${[['','不限'],['30','30 天内'],['90','31 ~ 90 天'],['91','90 天以上']].map(([k,t])=>`<option value="${k}" ${f.age===k?'selected':''}>${t}</option>`).join('')}</select></label>
        <label class="fld"><span>材质</span><select class="in" data-f="material">${opt(u('material'),'全部材质',f.material)}</select></label>
        <label class="fld"><span>产地 / 钢厂</span><select class="in" data-f="origin">${opt(u('origin'),'全部产地',f.origin)}</select></label>
        <label class="fld"><span>厚度从（mm）</span><input class="in num" inputmode="decimal" data-f="t1" value="${esc(f.t1)}" placeholder="不限"></label>
        <label class="fld"><span>厚度到（mm）</span><input class="in num" inputmode="decimal" data-f="t2" value="${esc(f.t2)}" placeholder="不限"></label>
        <label class="fld"><span>宽度从（mm）</span><input class="in num" inputmode="numeric" data-f="w1" value="${esc(f.w1)}" placeholder="不限"></label>
        <label class="fld"><span>宽度到（mm）</span><input class="in num" inputmode="numeric" data-f="w2" value="${esc(f.w2)}" placeholder="不限"></label></div>
      <div class="bt">显示范围</div>
      <label class="ck" style="margin:8px 0"><input type="checkbox" data-f="onlyOk" ${f.onlyOk?'checked':''}>只看可售库存</label>
      <label class="ck" style="margin:8px 0"><input type="checkbox" data-f="zero" ${f.zero?'checked':''}>包含可用为零的库存</label>
      <label class="ck" style="margin:8px 0"><input type="checkbox" data-f="transit" ${f.transit?'checked':''}>显示预入在途</label>`,
    foot:`<button class="btn pri blk lg" data-act="mClose">查看 <span id="fltN">${filtered().length}</span> 条</button>`};
};
Object.assign(A,{
  mItem:el=>{M.sheet={k:'item',id:el.dataset.id};mRenderSheet();mDesk()},
  mCat:el=>{const c=el.dataset.cat,s=el.dataset.sub||'';state.f.cat=c;state.f.sub=s&&state.f.sub===s?'':s;renderStock()},
  mSort:el=>{const s=MSORT[+el.dataset.i];state.sort={k:s[0],dir:s[1]};M.sheet=null;render()},
  mGroup:()=>{state.group=!state.group;renderStock()},
  mMulti:()=>{M.multi=!M.multi;if(!M.multi)state.sel.clear();render()},
  mSel:el=>{const it=item(el.dataset.id);if(!selectable(it))return toast('这条已锁定或没有可用库存，不能选','warn');state.sel.has(it.id)?state.sel.delete(it.id):state.sel.add(it.id);renderStock()},
  mShare:()=>{const rows=sorted(filtered()).filter(canCart), top=rows.slice(0,30);
    if(!rows.length)return toast('当前筛选下没有可售现货','warn');
    copyText([`【现货资源】${SELLER.replace('（示例）','')} ${dtstr(now())}`,...top.map(it=>`${it.sub} ${it.spec} ${it.material} ${it.origin}｜${it.availPcs}${it.unit} ${f3(availWt(it))}吨｜${mP(it.price)}`),
      `${rows.length>30?`共 ${rows.length} 条，以上为前 30 条。`:''}含税价，以当日确认为准。`,`业务员：${state.ch.salesman}`].join('\n'));
    toast(`已复制 ${top.length} 条可售现货的资源单文字，可直接粘贴到微信`,'ok',4000)},
});
mWrap('resetFilters',o=>{o();const k=$('#kw');if(k)k.value='';mRenderSheet()});
mWrap('goCoils',o=>{M.multi=true;o()});
mWrap('jobAppend',o=>{M.multi=curJob().type!=='激光';M.sheet=null;o()});
mWrap('cancelAppend',o=>{M.multi=false;state.sel.clear();state.appendJob=null;render()});
mWrap('clearSel',o=>{M.multi=false;state.sel.clear();render()});
mWrap('addSel',o=>{M.multi=false;o()});
