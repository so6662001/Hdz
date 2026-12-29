/* ---------- 过磅：清点完成后录磅单上的重量，和清点重量对比 ----------
 * 清点只能保证「扫到的是对的」，保证不了「车上只有扫到的」。重车过磅的净重和清点重量一对，多装、少装、拦下的没卸，差出来的重量会露出来。
 * 下面三条规则已经和业务确认过（2026-12-29）。
 * 这一车允许差多少，按计价方式分两类算：
 *   按磅计价的货（整卷、纵剪条）：±3‰。PC 合同条款里写的合理磅差就是 ±3‰。
 *   理计的货（型材、开平板按理重卖）：±3%。理重和实重本来就有偏差，统一用这个比例。
 * 结算：按磅计价的货一律以磅单重量结算，和订单上预估的重量差多少补多少（±3‰ 只用来判断装车对不对，不是免结算的门槛）；理计的货按理重结算，磅重只用来核对装车。
 * 按磅计价和理计的货混装时，一个整车净重分不出按磅计价那部分的重量：按磅计价的货单独过一次磅，以那次的净重为准，不用扣减或分摊去估。 */
const MWT={bang:.003,theo:.03};
const MWTR=[['pack','垫木、托架、包装的重量'],['theo','理计的货实重和理重有差'],['scale','地磅有偏差，或车上有别的东西'],['other','其他']];
const mChkRec=no=>MCHKS.find(r=>r.no===no&&!r.void);
/* 磅单上的数：单位吨；200 以上的当作公斤 */
const mWtNum=raw=>{const s=String(raw==null?'':raw).trim(); if(!s)return null; const n=num(s); return !(n>0)?{bad:true}:n>=200?{v:r3(n/1000),kg:true}:{v:r3(n)}};
const mWtSg=v=>(v>0?'+':v<0?'−':'')+f3(Math.abs(v));
const mWtPm=x=>(x>0?'+':x<0?'−':'')+(Math.abs(x)*1000).toFixed(1)+'‰';
/* 这一车的货按计价方式分成两部分 */
function mWtParts(r){
  const doc=state.docs.find(d=>d.no===r.doc), ln=pk=>doc&&(doc.lines.find(l=>l.plateId===pk.plateId)||doc.lines.find(l=>l.type==='src'&&l.lockId===pk.lockId));
  const isB=l=>!!l&&l.mode==='过磅'&&l.type!=='src';                    /* 代加工按原卷过磅重量结算，和出库磅重无关 */
  const packs=r.packs.map(no=>MPACKS.find(k=>k.no===no)).filter(Boolean).map(pk=>{const x=mPackCtx(pk), l=ln(pk), sn=mPackName(x.l,x.p);return {name:`${pk.no}（${sn}）`,sn,wt:pk.wt,l,b:isB(l)}});
  const spots=r.spot.map(x=>{const l=doc&&doc.lines[x.i], sn=`${x.name} ${x.spec}`;return {name:sn,sn,wt:x.wt,qty:x.qty,unit:x.unit,l,b:isB(l)}});
  const bs=[...packs,...spots].filter(x=>x.b), bW=r3(bs.reduce((t,x)=>t+x.wt,0)), tW=Math.max(0,r3(r.wt-bW));
  return {doc,packs,spots,bs,bW,tW,tol:r3(bW*MWT.bang+tW*MWT.theo),mixed:bW>0&&tW>0,names:[...new Set(bs.map(x=>x.sn))]};
}
/* 差出来的重量像是哪一件：少了在装车的里面找，多了在没装的、拦下的里面找 */
function mWtNear(r,p,diff){
  const a=Math.abs(diff), c=[];
  if(diff<0){
    p.packs.forEach(x=>c.push({t:`1 包 ${x.name}`,wt:x.wt}));
    p.spots.forEach(x=>{for(let k=1;k<=Math.min(3,x.qty);k++)c.push({t:`${k} ${x.unit} ${x.name}`,wt:r3(x.wt/x.qty*k)})});
  }else{
    r.left.forEach(no=>{const pk=MPACKS.find(k=>k.no===no); if(pk){const x=mPackCtx(pk);c.push({t:`这张订单没装的那一包 ${no}（${mPackName(x.l,x.p)}）`,wt:pk.wt})}});
    r.spotLeft.forEach(x=>{const l=p.doc&&p.doc.lines.find(v=>v.type==='stock'&&v.card===x.card), uw=l&&l.qty?l.weight/l.qty:0;
      if(uw)for(let k=1;k<=Math.min(3,x.lack);k++)c.push({t:`${k} ${x.unit} ${x.name} ${x.spec}（订单上还没发的）`,wt:r3(uw*k)})});
    r.stop.forEach(s=>{const pk=MPACKS.find(k=>k.no===s.no), it=pk?null:STOCK.find(v=>v.coilNo===s.no||v.card===s.no), wt=pk?pk.wt:it?it.pieceWt:0;
      if(wt)c.push({t:`清点时拦下的 ${s.no}（${MCKK[s.k]}）`,wt,stop:true})});
  }
  const best=c.map(x=>({...x,d:Math.abs(x.wt-a)})).sort((x,y)=>x.d-y.d)[0];
  return best&&best.d<=best.wt*.1?best:null;
}
function mWtCalc(r,v){
  const p=mWtParts(r), g=mWtNum(v.g), t=mWtNum(v.t), n0=mWtNum(v.n), b0=p.mixed?mWtNum(v.b):null, err=[]; let net=null;
  if(v.md==='n'){if(n0&&n0.bad)err.push('净重填数字');else if(n0)net=n0.v}
  else if((g&&g.bad)||(t&&t.bad))err.push('毛重、皮重填数字');
  else if(g&&t){if(g.v<=t.v)err.push('毛重要比皮重大，看看是不是填反了');else net=r3(g.v-t.v)}
  const kg=(v.md==='n'?[n0,b0]:[g,t,b0]).some(x=>x&&x.kg);
  if(net==null)return {p,err,net:null,kg};
  const diff=r3(net-r.wt), rate=r.wt?diff/r.wt:0, tOver=Math.abs(diff)>p.tol+1e-9;
  let bNet=null, bDiff=null, bOver=false, adj=null;
  if(p.bW>0){
    if(!p.mixed)bNet=net;
    else if(b0){if(b0.bad)err.push('按磅计价部分的净重填数字');else if(b0.v>net)err.push('按磅计价部分的净重不能比整车净重大');else bNet=b0.v}
    if(bNet!=null){bDiff=r3(bNet-p.bW); bOver=p.mixed&&Math.abs(bDiff)>p.bW*MWT.bang+1e-9;
      adj=r2(p.bs.reduce((s,x)=>s+bDiff*(x.wt/p.bW)*(x.l.coef||1)*x.l.deal,0))}
  }
  return {p,err,kg,g:v.md==='n'?null:g.v,t:v.md==='n'?null:t.v,net,diff,rate,tOver,bOver,over:tOver||bOver,bNet,bDiff,adj,near:tOver?mWtNear(r,p,diff):null};
}
const mWtCmpHTML=(r,c)=>{const p=c.p;return `<div class="cwc">
  <div><span>清点重量</span><b>${f3(r.wt)} 吨</b><small>${p.mixed?`按磅计价 ${f3(p.bW)} · 理计 ${f3(p.tW)}`:p.bW?'都是按磅计价的货':'都是理计的货'}</small></div>
  <div><span>磅单净重</span><b>${f3(c.net)} 吨</b><small>${c.g!=null?`毛重 ${f3(c.g)} − 皮重 ${f3(c.t)}`:'磅单上的净重'}</small></div>
  <div class="${c.tOver?'bad':'ok'}"><span>相差</span><b>${mWtSg(c.diff)} 吨</b><small>${mWtPm(c.rate)} · 允许 ±${f3(p.tol)}</small></div></div>`};
/* 对得上对不上，一句话 */
function mWtVerdict(r,c){
  const p=c.p, a=f3(Math.abs(c.diff)), rule=`允许范围：${[p.bW&&'按磅计价的 ±3‰',p.tW&&'理计的 ±3%'].filter(Boolean).join('，')}`;
  if(c.tOver){const n=c.near, more=c.diff>0;
    return ['bad',`磅重比清点的<b>${more?'多':'少'} ${a} 吨</b>，超出这一车允许的 ±${f3(p.tol)} 吨。${n?`差的重量和 ${esc(n.t)}（${f3(n.wt)} 吨）差不多：${more?(n.stop?'看看拦下的那一件是不是没卸下来':'看看是不是多装了'):'看看是不是清点了但没装上车'}。`:more?'看看是不是多装了，或者车上有没清点的东西。':'看看是不是有清点了但没装上车的。'}`]}
  if(c.bOver)return ['bad',`整车对得上，但按磅计价的货单独过磅比清点重量<b>${c.bDiff>0?'多':'少'} ${f3(Math.abs(c.bDiff))} 吨</b>，超过 ±3‰（±${f3(p.bW*MWT.bang)} 吨）。看看单独过磅的是不是就这些货。`];
  return ['ok',`磅重和清点重量对得上。${rule}。`];
}
/* 结算上怎么算 */
function mWtSettle(c){
  const p=c.p, nm=esc(p.names.join('、'));
  if(!p.bW)return '这一车都是理计的货，按理重结算，磅重只用来核对装车。';
  if(c.bNet==null)return `这一车有 ${f3(p.bW)} 吨按磅计价的货（${nm}），和理计的货混装，一个净重分不开：<b>结算重量还没定</b>，这部分单独过磅后把净重补录进来。`;
  const a=Math.abs(c.bDiff);
  return `按磅计价的货（${nm}）：订单上预估 ${f3(p.bW)} 吨，磅重 ${f3(c.bNet)} 吨，按磅单结算${a?`，${c.bDiff>0?'多':'少'} ${f3(a)} 吨，<b>${c.adj>0?'客户应补':'应退客户'} ${fmt(Math.abs(c.adj))} 元</b>`:'，金额不变'}。${p.tW?'理计的货按理重结算，不受磅重影响。':''}`;
}
const mWtWhy=w=>{const t=(MWTR.find(x=>x[0]===w.reason)||[])[1]||'', n=(w.note||'').trim();return w.reason==='other'?n:t+(n?`（${n}）`:'')};
function mWtLiveHTML(r,v){
  const c=mWtCalc(r,v), p=c.p;
  if(c.err.length)return `<div class="tip bad">${c.err[0]}。</div>`;
  if(c.net==null)return `<div class="tip">清点重量 ${f3(r.wt)} 吨${p.mixed?`（按磅计价 ${f3(p.bW)}，理计 ${f3(p.tW)}）`:''}。填上磅单的重量，马上对比。</div>`;
  const vd=mWtVerdict(r,c);
  return `${mWtCmpHTML(r,c)}${c.kg?'<div class="muted xs" style="margin-top:6px">200 以上的数按公斤算，已经换成吨。</div>':''}<div class="tip ${vd[0]}">${vd[1]}</div>
    ${c.over?`<div class="sec"><b>确认装的没错？选一个原因</b><span>不确定就撤回重点</span></div><div class="cwr">${MWTR.map(([k,t])=>`<button class="${v.reason===k?'on':''}" data-act="mWtWhy" data-k="${k}">${t}</button>`).join('')}</div>
      <input class="in" data-cw="note" autocomplete="off" placeholder="${v.reason==='other'?'写一下原因':'备注（选填）'}" value="${esc(v.note||'')}">`:''}
    <div class="tip">${mWtSettle(c)}</div>`;
}
const mWtFoot=(r,v)=>{const c=mWtCalc(r,v);return `<button class="btn" data-act="mClose">取消</button>${c.over?'<button class="btn danger blk" data-act="mWtRedo">撤回重点</button>':''}<button class="btn pri blk" data-act="mWtOk">${c.over?'确认磅重':'保存'}</button>`};
function mWtLive(){const s=M.sheet, r=s&&s.k==='chkWt'&&mChkRec(s.id), el=$('#cwLive'), ft=$('#sheet .sh-f'); if(!r||!el)return; el.innerHTML=mWtLiveHTML(r,s.v); if(ft)ft.innerHTML=mWtFoot(r,s.v)}
const mWtBlank=()=>({md:'gt',g:'',t:'',n:'',b:'',no:'',reason:'',note:''});
function mWtOpen(r,v){M.sheet={k:'chkWt',id:r.no,v:{...mWtBlank(),...(v||{})}};mRenderSheet();mDesk()}
MS.chkWt=sh=>{
  const r=mChkRec(sh.id); if(!r)return null;
  const v=sh.v||(sh.v=r.w?{...mWtBlank(),...r.w.v,reason:r.w.reason,note:r.w.note}:mWtBlank()), p=mWtParts(r);
  const inp=(k,ph,dec=true)=>`<input class="in ${dec?'num':''}" data-cw="${k}" ${dec?'inputmode="decimal"':''} autocomplete="off" placeholder="${ph}" value="${esc(v[k]||'')}">`;
  return {title:r.w?'改磅重':'录磅单',body:`<div class="muted xs">${esc(cshort(r.customer))} · ${r.doc} · 清点单 ${r.no}</div>
      <div class="seg2 sm" style="margin-top:10px"><button data-act="mWtMd" data-m="gt" class="${v.md==='gt'?'on':''}">毛重 − 皮重</button><button data-act="mWtMd" data-m="n" class="${v.md==='n'?'on':''}">磅单上只有净重</button></div>
      <div class="fg">${v.md==='gt'?`<label class="fld"><span>毛重（重车）<i>*</i></span>${inp('g','吨')}</label><label class="fld"><span>皮重（空车）<i>*</i></span>${inp('t','吨')}</label>`:`<label class="fld w2"><span>净重<i>*</i></span>${inp('n','吨')}</label>`}
        ${p.mixed?`<label class="fld w2"><span>其中按磅计价的货单独过磅的净重<em>选填</em></span>${inp('b',`吨 · 这部分清点重量 ${f3(p.bW)}`)}</label>`:''}
        <label class="fld w2"><span>磅单号<em>选填</em></span>${inp('no','',false)}</label></div>
      <div id="cwLive">${mWtLiveHTML(r,v)}</div>`,
    foot:mWtFoot(r,v)};
};
/* 清点单上的「过磅」卡片 */
function mWtCard(r){
  if(r.void)return '';
  if(!r.w)return `<div class="card wtc"><h4>过磅<span class="muted">还没录磅单</span></h4><div class="muted xs">重车过完磅，把磅单上的重量录进来，和清点的 ${f3(r.wt)} 吨对一下。差得多，多半是多装、少装了，或者拦下的没卸。</div>
    <button class="btn pri blk cwgo" data-act="mSheet" data-k="chkWt" data-id="${r.no}">录磅单</button></div>`;
  const c=mWtCalc(r,r.w.v), vd=mWtVerdict(r,c);
  return `<div class="card wtc ${c.over?'over':''}"><h4>过磅<span class="muted">${r.w.v.no?`磅单 ${esc(r.w.v.no)} · `:''}${esc(r.w.who)} · ${dtstr(r.w.t)}</span></h4>
    ${mWtCmpHTML(r,c)}<div class="tip ${vd[0]}">${vd[1]}</div>${c.over?`<div class="tip warn">已确认装的没错。原因：${esc(mWtWhy(r.w))}</div>`:''}<div class="tip">${mWtSettle(c)}</div>
    <button class="btn blk cwgo" data-act="mSheet" data-k="chkWt" data-id="${r.no}">${c.p.mixed&&c.bNet==null?'补录按磅计价部分的净重 / 改磅重':'改磅重'}</button></div>`;
}
/* 订单卡片、清点文字里的一句话 */
const mWtBrief=r=>{if(!r.w)return '<span class="warnc">还没过磅</span>';const c=mWtCalc(r,r.w.v);
  return `磅重 ${f3(c.net)} 吨（${mWtSg(c.diff)}）${c.over?' · <span class="badc">超出允许范围</span>':''}${c.p.mixed&&c.bNet==null?' · <span class="warnc">结算重量待补</span>':''}`};
function mWtText(r){
  if(!r.w)return []; const c=mWtCalc(r,r.w.v), p=c.p, a=Math.abs(c.diff);
  return [`过磅：${c.g!=null?`毛重 ${f3(c.g)} 吨 − 皮重 ${f3(c.t)} 吨 = `:''}净重 ${f3(c.net)} 吨${r.w.v.no?`（磅单 ${r.w.v.no}）`:''}，${a?`比清点重量${c.diff>0?'多':'少'} ${f3(a)} 吨（${mWtPm(c.rate)}）`:'和清点重量一致'}${c.over?`，超出允许范围，已确认：${mWtWhy(r.w)}`:'，在允许范围内'}`,
    !p.bW?'':c.bNet==null?`按磅计价的货 ${f3(p.bW)} 吨和理计的货混装，结算重量待单独过磅后确定`:`按磅计价的货（${p.names.join('、')}）：预估 ${f3(p.bW)} 吨，磅重 ${f3(c.bNet)} 吨，按磅单结算${c.bDiff?`，${c.adj>0?'客户应补':'应退客户'} ${fmt(Math.abs(c.adj))} 元`:'，金额不变'}`].filter(Boolean);
}
/* 磅重对不上：撤回这张清点单，回到清点页，已扫的都还在 */
function mChkReopen(r,c){
  const doc=state.docs.find(d=>d.no===r.doc); if(!doc||r.void)return;
  r.packs.forEach(no=>{const k=MPACKS.find(x=>x.no===no); if(k){k.st='in';k.outNo='';k.outT=0;k.chk=false}});
  r.spot.forEach(x=>{const l=doc.lines[x.i], it=item(x.itemId); if(l)l.shipQty=Math.max(0,(l.shipQty||0)-x.qty); if(it)it.reservedPcs+=x.qty});
  r.void=true;
  doc.log.push({t:now(),who:state.ch.salesman,chk:true,text:`撤回清点 ${r.no}${c&&c.net!=null?`：过磅净重 ${f3(c.net)} 吨，比清点重量${c.diff>0?'多':'少'} ${f3(Math.abs(c.diff))} 吨`:''}，重新清点`});
  const spot={}; r.spot.forEach(x=>{spot[x.i]={qty:x.qty,manual:x.manual}});
  M.chk={doc:r.doc,ok:r.packs.slice().reverse(),spot,stop:r.stop.slice(),flash:null,last:{ok:null,no:r.no,t:'清点单已撤回。已扫的都还在：多装的移出，少装的补扫，改完再点完成'},agree:r.agree,done:null,cands:null,dcands:null,pend:'',qman:false,kw:''};
  M.sheet=null; render(); toast(`清点单 ${r.no} 已撤回，这一车的货回到「还没发」`,'warn',4000);
}
Object.assign(A,{
  mWtMd:el=>{const s=M.sheet; if(!s||!s.v)return; s.v.md=el.dataset.m; mRenderSheet()},
  mWtWhy:el=>{const s=M.sheet; if(!s||!s.v)return; s.v.reason=s.v.reason===el.dataset.k?'':el.dataset.k; mWtLive()},
  mWtOk:()=>{
    const s=M.sheet, r=s&&mChkRec(s.id); if(!r)return; const v=s.v, c=mWtCalc(r,v), doc=c.p.doc;
    if(c.err.length)return toast(c.err[0],'warn');
    if(c.net==null)return toast('先填磅单上的重量','warn');
    if(c.over&&!v.reason)return toast('差得多：确认装的没错就选一个原因，不确定就撤回重点','warn',4000);
    if(c.over&&v.reason==='other'&&!(v.note||'').trim())return toast('选了「其他」，写一下原因','warn');
    const edit=!!r.w, a=Math.abs(c.diff);
    r.w={v:{md:v.md,g:v.g,t:v.t,n:v.n,b:c.p.mixed?v.b:'',no:(v.no||'').trim()},reason:c.over?v.reason:'',note:c.over?(v.note||'').trim():'',t:now(),who:state.ch.salesman};
    if(doc)doc.log.push({t:r.w.t,who:r.w.who,chk:true,text:`${edit?'改磅重':'过磅'} ${r.no}：净重 ${f3(c.net)} 吨，${a?`比清点重量${c.diff>0?'多':'少'} ${f3(a)} 吨（${mWtPm(c.rate)}）`:'和清点重量一致'}${c.over?`，超出允许范围，已确认：${mWtWhy(r.w)}`:'，在允许范围内'}${c.bNet!=null&&c.bDiff?`；按磅计价的货按磅单结算，${c.adj>0?'客户应补':'应退客户'} ${fmt(Math.abs(c.adj))} 元`:c.p.mixed&&c.bNet==null?'；按磅计价的货结算重量待补':''}`});
    M.sheet=null; render(); toast(c.over?'磅重已记录，超出允许范围的原因记在清点单上':'磅重已记录，和清点重量对得上','ok')},
  mWtRedo:()=>{const s=M.sheet, r=s&&mChkRec(s.id); if(!r)return; const c=mWtCalc(r,s.v);
    confirmBox('撤回这张清点单？',`清点单 ${r.no} 作废，这一车的货回到「还没发」。回到清点页时已扫的都还在：多装的移出，少装的补扫，改完再点完成。`,()=>{closeModal();mChkReopen(r,c)},'撤回','danger')},
  mChkOpen:el=>{const r=mChkRec(el.dataset.no); if(!r)return;
    M.chk={doc:r.doc,ok:[],spot:{},stop:[],flash:null,last:null,agree:false,done:r,cands:null,dcands:null,pend:'',qman:false,kw:''};M.sheet=null;render()},
});
window.addEventListener('input',e=>{const el=e.target, k=el&&el.dataset&&el.dataset.cw, s=M.sheet; if(!k||!s||s.k!=='chkWt'||!s.v)return; s.v[k]=el.value; if(k!=='note'&&k!=='no')mWtLive()},true);
window.addEventListener('keydown',e=>{if(e.key!=='Enter'||!(e.target&&e.target.dataset&&e.target.dataset.cw))return; e.stopPropagation(); e.preventDefault(); A.mWtOk()},true);
