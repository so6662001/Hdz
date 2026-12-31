/* ---------- 成品包：开平板一包、纵剪条一条，车间报工时各贴一张标签 ----------
 * 标签号 = 生产加工单号-序号，二维码里是「标签号|规格|重量|生产加工单」，和车间 PDA 原型报工贴的标签同一种格式。
 * PC 销售侧原型里没有生产报工数据：这里的包是为了演示扫成品另外编的。
 * 正式版这份数据来自车间报工（下线）、仓库扫码入库（入库、库位）、出库单（已发货）。 */
const MPACKS=[];
const MPST={in:['ok','已入库'],wait:['warn','待入库'],out:['','已发货'],bad:['bad','次品 · 待处置']};
const MPSEQ={n:0,wo:{}};
function mPackPut(l,p,wo,line,per,plan){
  const c=item(l.coilId), k=jt(l)==='开平'&&c.actThick?c.actThick/c.thick:1;       /* 开平板的实重按实厚折算 */
  plan.forEach(([st,ago,o={}])=>{const n=MPSEQ.wo[wo]=(MPSEQ.wo[wo]||0)+1, pcs=o.pcs||per, t=T0-ago*H;
    MPACKS.push({no:`${wo}-${String(n).padStart(3,'0')}`,wo,line,lockId:l.id,plateId:p.id,pcs,wt:r3(unitTheo(l,p)*pcs*k),t,st,
      loc:o.loc||'',inT:o.loc?t+.8*H:0,outNo:o.outNo||'',outT:o.outNo?T0-o.outAgo*H:0,why:o.why||''})});
}
/* 原型演示用：给一张订单里还没有成品包的加工成品，模拟车间已经做完、仓库已经入库。正式版这些来自车间报工和仓库入库 */
function mPackMake(doc){
  let n=0; const wos={};
  mDocOuts(doc.no).forEach(([l,p])=>{const t=jt(l); if(t==='激光'||MPACKS.some(k=>k.plateId===p.id))return;
    const slit=t==='纵剪', wo=wos[l.jobId]||(wos[l.jobId]=`${slit?'ZJ':'KP'}1201-${pad(10+ ++MPSEQ.n)}`);
    if(slit){mPackPut(l,p,wo,'纵剪线 · 甲班',1,Array.from({length:p.qty},(_,i)=>['in',4-i*.2,{loc:'成品库 D-03'}]));n+=p.qty;return}
    const per=p.qty<=60?Math.ceil(p.qty/2):50, cnt=Math.ceil(p.qty/per);
    mPackPut(l,p,wo,'1# 开平线 · 乙班',per,Array.from({length:cnt},(_,i)=>[cnt>=3&&i===cnt-1?'wait':'in',4-i*.3,{pcs:i===cnt-1?p.qty-per*(cnt-1):per,...(cnt>=3&&i===cnt-1?{}:{loc:'成品库 C-06'})}]));n+=cnt});
  doc.packDemo=true; return n;
}
function mPackSeed(){
  MPSEQ.n=0; MPSEQ.wo={};
  const mk=(coilId,pi,wo,line,per,plan)=>{
    const l=actLocks().find(x=>x.coilId===coilId), p=l&&l.plates[pi]; if(!p||!(p.docNo||l.docNo))return;
    mPackPut(l,p,wo,line,per,plan);
  };
  /* 无锡鑫达 2.5×1250×2500 × 380 张：发了 2 包，库里 3 包，1 包刚下线，1 包次品，还有 80 张没做 */
  mk('261121-02',0,'KP1201-07','1# 开平线 · 甲班',50,[['out',19,{loc:'成品库 C-02',outNo:'CK20261201-003',outAgo:1.8}],['out',18.6,{loc:'成品库 C-02',outNo:'CK20261201-003',outAgo:1.8}],
    ['in',18.2,{loc:'成品库 C-02'}],['in',17.8,{loc:'成品库 C-02'}],['in',2.6,{loc:'成品库 C-03'}],['bad',2.2,{pcs:10,why:'板面划伤'}],['wait',.4]]);
  /* 苏州锦程那张「整单齐套」的订单：纵剪条 4 条都入库了，开平板 120 张只做了 45 张 */
  mk('261124-02',0,'KP1201-08','2# 开平线 · 甲班',15,[['in',1.7,{loc:'成品库 C-05'}],['in',1.3,{loc:'成品库 C-05'}],['wait',.3]]);
  mk('260826-09',0,'ZJ1201-04','纵剪线 · 乙班',1,[['in',20,{loc:'成品库 D-01'}],['in',20,{loc:'成品库 D-01'}]]);
  mk('260826-09',1,'ZJ1201-04','纵剪线 · 乙班',1,[['in',19.6,{loc:'成品库 D-01'}],['in',19.6,{loc:'成品库 D-01'}]]);
  state.docs.filter(d=>d.packDemo).forEach(d=>mPackMake(d));           /* 演示时模拟入库过的订单，重置后照样有包 */
}
/* 二维码读出来是「标签号|规格|重量|加工单」，也可能只有标签号：逐段去对 */
function mPackFind(code){
  for(const t of String(code).toUpperCase().split(/[\s|,;，；]+/).filter(Boolean)){const pk=MPACKS.find(x=>x.no===t); if(pk)return pk}
  return null;
}
function mPackCtx(pk){
  const l=pk&&lockById(pk.lockId), p=l&&l.plates.find(x=>x.id===pk.plateId); if(!p)return null;
  const no=p.docNo||l.docNo;
  return {pk,l,p,j:jobOf(l),c:item(l.coilId),docNo:no,doc:state.docs.find(d=>d.no===no)};
}
/* 一种成品做到哪了。次品不算完成 */
function mPackProg(l,p){
  const ps=MPACKS.filter(x=>x.plateId===p.id), sum=st=>ps.filter(x=>x.st===st).reduce((s,x)=>s+x.pcs,0);
  const g={need:p.qty,inn:sum('in'),out:sum('out'),wait:sum('wait'),bad:sum('bad'),packs:ps};
  g.done=g.inn+g.out+g.wait; g.rem=Math.max(0,g.need-g.done); g.ready=g.inn+g.out>=g.need; return g;
}
const mDocOuts=no=>actLocks().flatMap(l=>l.plates.filter(p=>(p.docNo||l.docNo)===no).map(p=>[l,p]));
const mPackName=(l,p)=>`${OUTN[jt(l)]} ${outSpec(l,p)}`;
/* 这张订单的加工成品齐了没有、按订单的发货要求现在能不能发 */
function mDocReady(doc){
  const outs=mDocOuts(doc.no), n=outs.length, ok=outs.filter(([l,p])=>mPackProg(l,p).ready).length, ns=doc.lines.filter(l=>l.type==='ns').length;      /* 非现货：原型里没有到货数据，一律当作还没到 */
  if(ok===n&&!ns)return ['ok',n?`这张订单的 ${n} 种加工成品都已入库${doc.ship==='kit'?'，齐套了':''}，可以安排发货`:'这张订单都是现货，在库，可以安排发货'];
  const t=[n&&(ok<n?`${n} 种加工成品齐了 ${ok} 种`:`${n} 种加工成品都已入库`),ns&&`${ns} 条非现货还没到货`].filter(Boolean).join('，'), w=n?'已入库的':'现货';
  if(doc.ship==='kit')return ['warn',`订单要求<b>整单齐套</b>：${t}，没齐之前不发货`];
  if(doc.ship==='sep')return ['',`订单可分开发货：${t}，${w}可以先发`];
  return ['',`订单没填发货要求：${t}，${w}要不要先发，和客户确认`];
}
function mPackBar(g,u){
  const tot=Math.max(g.need,g.done)||1, seg=(n,c,t)=>n?`<div class="${c}" style="width:${n/tot*100}%">${n/tot>.16?t+' '+n:''}</div>`:'';
  return `<div class="abar pbar">${seg(g.out,'po','已发')}${seg(g.inn,'pi','已入库')}${seg(g.wait,'pw','待入库')}${g.rem?`<div class="rm" style="width:${g.rem/tot*100}%">${g.rem/tot>.16?'没做 '+g.rem:''}</div>`:''}</div>
    <div class="plg"><span><i class="po"></i>已发货 <b>${g.out}</b></span><span><i class="pi"></i>已入库 <b>${g.inn}</b></span><span><i class="pw"></i>待入库 <b>${g.wait}</b></span><span><i class="pr"></i>还没做 <b>${g.rem}</b></span>${g.bad?`<span class="badc">次品 <b>${g.bad}</b> ${u}，不算</span>`:''}</div>`;
}
const mPackWhere=pk=>pk.st==='in'?`${pk.loc}（${dtstr(pk.inT)} 入库）`:pk.st==='out'?`${dtstr(pk.outT)} 已发货 · ${pk.chk?'清点单':'出库单'} ${pk.outNo}`:pk.st==='bad'?`${pk.line.split(' · ')[0]}次品区，等质检处置`:`${pk.line.split(' · ')[0]}下料区，还没入库`;
MS.pack=s=>{
  const x=mPackCtx(MPACKS.find(k=>k.no===s.id)); if(!x)return null;
  const {pk,l,p,j,c,doc}=x, u=OUTU[j.type], g=mPackProg(l,p), rd=doc&&mDocReady(doc), all=MPACKS.filter(k=>k.lockId===l.id), multi=l.plates.length>1;
  const ck=!!M.chk, lk=(t,a)=>ck?t:`<a class="lnk" data-act="mPackGo" ${a}>${t}</a>`, canChk=!ck&&doc&&mChkDue(doc.no).length;     /* 清点发货时点开一包只看，不跳走 */
  return {title:`${esc(mPackName(l,p))}`,
    body:`<div class="it-h"><div><code class="pkno">${pk.no}</code><div class="sts" style="margin-top:6px"><span class="chip ${MPST[pk.st][0]}">${MPST[pk.st][1]}</span><span class="muted xs">${esc(mPackWhere(pk))}</span></div></div>
        <span class="price pkq">${pk.pcs}<small>${u}</small><br>${f3(pk.wt)}<small>吨</small></span></div>
      ${pk.st==='bad'?`<div class="tip bad">这一包是次品（${esc(pk.why)}），不能发给客户，也不算订单的完成数量。</div>`:pk.st==='wait'?'<div class="tip">这一包刚下线，仓库还没扫码入库，现在不能发。</div>':''}
      <div class="sec"><b>谁的货</b></div>
      <div class="kvg">${mKv('客户',esc(l.customer),'w2')}${mKv('销售订单',doc?lk(doc.no,`data-do="viewDoc" data-no="${doc.no}"`):x.docNo)}${mKv('加工订货单',lk(j.no,`data-do="goLock" data-id="${l.id}"`))}
        ${mKv('交货日期',doc?doc.dueDate:p.due)}${mKv('发货要求',doc?shipName(doc.ship):'')}${mKv('生产加工单',pk.wo)}${mKv('下线',`${dtstr(pk.t)}<br><span class="muted xs">${esc(pk.line)}</span>`)}</div>
      <div class="sec"><b>这种成品做到哪了</b><span>订单要 ${g.need} ${u}</span></div>
      ${mPackBar(g,u)}
      ${rd?`<div class="tip ${rd[0]}">${rd[1]}</div>`:''}
      <div class="sec"><b>哪个卷出的</b></div>
      <div class="kvg">${mKv(c.isCoil?'卷号':'卡号',srcName(c))}${mKv('钢厂 · 材质',`${esc(c.origin)} · ${c.material}`)}${mKv('原料规格',`${tf(c)}×${c.width}${c.isCoil?'':'×'+c.lenM*1000}${c.actThick?` · 实厚 ${c.actThick.toFixed(2)}`:''}`)}${mKv('卡号 · 原料重',`${c.card} · ${f3(srcWt(l))} 吨`)}</div>
      <div class="sec"><b>这个卷出的全部包</b><span>${all.length} ${j.type==='纵剪'?'条':'包'} · 查质量问题时用</span></div>
      <div class="pkl">${all.map(k=>{const kp=l.plates.find(q=>q.id===k.plateId);return `<div class="${k===pk?'on':''}" data-act="mPack" data-id="${k.no}"><code>${k.no}</code><span>${multi?esc(outSpec(l,kp))+' · ':''}${k.pcs} ${u} · ${f3(k.wt)} 吨</span><span class="chip ${MPST[k.st][0]}">${MPST[k.st][1]}</span></div>`}).join('')}</div>`,
    foot:ck?`<button class="btn" data-act="mPackCopy" data-id="${pk.no}">复制进度</button><button class="btn pri blk" data-act="mClose">回到清点</button>`
      :`<button class="btn" data-act="mPackCopy" data-id="${pk.no}">复制进度</button>${canChk?`<button class="btn" data-act="mChk" data-no="${doc.no}" data-pk="${pk.no}">${IC.scan}发货清点</button>`:`<button class="btn" data-act="mPackGo" data-do="goLock" data-id="${l.id}">加工明细</button>`}${doc?`<button class="btn pri blk" data-act="mPackGo" data-do="viewDoc" data-no="${doc.no}">看订单</button>`:''}`};
};
/* 发给客户的进度文字：这张订单的每种加工成品做了多少 */
function mPackText(x){
  const {l,p,doc}=x, outs=doc?mDocOuts(doc.no):[[l,p]];
  const line=([a,b],i)=>{const g=mPackProg(a,b),u=OUTU[jt(a)],parts=[g.out&&`已发货 ${g.out}`,g.inn&&`已入库 ${g.inn}`,g.wait&&`待入库 ${g.wait}`].filter(Boolean).join('、');
    return `${i+1}. ${mPackName(a,b)} ${item(a.coilId).material}：订单 ${g.need} ${u}，${g.ready&&!g.out?'已全部入库':g.done?`已完成 ${g.done} ${u}（${parts}）${g.rem?`，还差 ${g.rem} ${u}`:''}`:'还没开始做'}`};
  return [`【加工进度】${l.customer}${doc?' 销售订单 '+doc.no:''}`,...outs.map(line),doc?`交货日期 ${doc.dueDate}${doc.ship?' · '+shipName(doc.ship):''}`:'',`${dtstr(now())} · 业务员 ${state.ch.salesman}`].filter(Boolean).join('\n');
}
/* 从扫码页看完订单 / 加工明细，点返回要回到扫码页和刚才那一包 */
function mScanRet(){
  const sc=M.scan; if(!sc||!sc.ret)return false;
  state.tab=sc.tab; state.docView=null; M.jobOpen=false; M.paper=null; M.sheet={k:'pack',id:sc.ret}; sc.ret=''; render(); return true;
}
Object.assign(A,{
  mPack:el=>{M.sheet={k:'pack',id:el.dataset.id};mRenderSheet();mDesk()},
  mPackGo:el=>{if(M.scan&&M.sheet&&M.sheet.k==='pack')M.scan.ret=M.sheet.id;A[el.dataset.do](el)},
  mPackCopy:el=>{const x=mPackCtx(MPACKS.find(k=>k.no===el.dataset.id));if(!x)return;copyText(mPackText(x));toast('已复制这张订单的加工进度，可以直接粘贴到微信发给客户','ok',4000)},
});
mWrap('docBack',(o,el)=>{if(!mScanRet())o(el)});
mWrap('mJobBack',(o,el)=>{if(!mScanRet())o(el)});
