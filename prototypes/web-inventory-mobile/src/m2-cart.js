/* ---------- 暂存清单：一行明细一张卡，点开在底部弹层里改 ---------- */
function mLineCard(l){
  const tg=lineTag(l), fee=l.type==='fee', ro=l.type==='out'||l.type==='src', ms=lineMsgs(l).filter(m=>m[0]!=='muted');
  const n2=l.name2&&l.name2!==(l.name+' '+l.spec).trim();
  return `<div class="lc ${lineErr(l)?'err':''}" data-line="${l.id}" data-act="mLine" data-id="${l.id}">
    <div class="lc-1"><b><span class="tag ${tg[1]}">${tg[0]}</span>${esc(l.name)} ${esc(l.spec)}</b><button class="xb" data-act="cartDel" data-id="${l.id}" aria-label="移除">${IC.x}</button></div>
    <div class="lc-2">${esc([l.material,l.origin].filter(Boolean).join(' · '))}${l.material||l.origin?' · ':''}${esc(lineSrc(l))}${n2?`<br>开单品名：${esc(l.name2)}`:''}</div>
    <div class="lc-3">${fee?`<span class="q"><b>${fmtPq(l)}</b> ${pqUnit(l)}</span>`
      :ro?`<span class="q"><b>${l.qty}</b> ${l.unit} · ${f3(l.weight)} 吨</span>`
      :`<span class="stp"><button data-act="mQty" data-id="${l.id}" data-d="-1" aria-label="减一">−</button><b>${l.qty}</b><button data-act="mQty" data-id="${l.id}" data-d="1" aria-label="加一">＋</button></span><span class="q">${l.unit} · ${f3(l.weight)} 吨</span>`}
      <span class="sp"></span><span class="pr">${mP(r2(dealPrice(l)))}<small>${priceUnit(l)} · ${l.mode}${l.mode==='过磅'&&l.coef!==1?'×'+l.coef:''}</small></span></div>
    <div class="lc-4"><div>${!fee&&(pqUnit(l)!=='吨'||Math.abs(pq(l)-l.weight)>=.0005)?`<span class="muted">计价 ${fmtPq(l)} ${pqUnit(l)}</span>`:''}${ms.map(m=>`<span class="${m[0]}">${m[1]}</span>`).join('')}</div><b class="amt">¥${fmt(lineAmt(l))}</b></div></div>`;
}
function patchCartRow(l,skip){
  $$(`.lc[data-line="${l.id}"]`).forEach(el=>{el.outerHTML=mLineCard(l)});
  const sh=$(`#sheet [data-lsh="${l.id}"]`); if(!sh)return;
  const set=(f,v)=>{const e=$(`[data-field="${f}"]`,sh);if(e&&e!==skip)e.value=v}, tx=(k,v,h)=>{const e=$(`[data-r="${k}"]`,sh);if(e)e[h?'innerHTML':'textContent']=v};
  set('qty',l.qty);set('weight',l.weight.toFixed(3));set('pq',fmtPq(l));set('price',l.price);set('disc',l.disc);set('amount',lineAmt(l).toFixed(2));
  tx('theo',f3(l.theo));tx('deal',fmt(dealPrice(l)));tx('msg',msgHTML(l),1);
}
function mCartBody(){
  const ch=state.ch, n=state.cart.length, t=cartTotals();
  return `<span class="qchipw" data-r="qchip">${quoteChipHTML()}</span>
    <div class="card"><label class="fld"><span>客户 <i>*</i></span><select class="in" data-ch="customer">${custOpts(ch.customer)}</select></label>
      <div class="hsum" data-act="mSheet" data-k="head"><span>${esc(ch.settle)} · ${esc(ch.delivery)} · 交货日 ${ch.date.slice(5)}${ch.ship?' · '+shipName(ch.ship):''} · 业务员 ${esc(ch.salesman)}${ch.note?'<br>备注：'+esc(ch.note):''}</span><em>修改 ›</em></div>
      <div data-r="credit">${creditHTML()}</div></div>
    ${n?state.cart.map(mLineCard).join(''):`<div class="empty">${IC.box}还没有明细<br>现货在「库存」里点「加入清单」或多选加入；订货规格点下面「非现货」；加工成品在「锁卷加工」里加入</div>`}
    <div class="addrow"><button class="btn" data-act="goStockAdd">${IC.plus}现货</button><button class="btn ns" data-act="nsOpen">${IC.plus}非现货（期货 / 订货）</button></div>
    ${n?'<div class="xs muted" style="text-align:center;margin:-4px 0 10px">清单里的货不占库存，保存订单后才占用</div>':''}
    ${n?`<div class="card sumc"><div>数量合计<b data-sum="qty">${f0(t.qty)}</b></div><div>重量合计（吨）<b data-sum="wt">${f3(t.wt)}</b></div><div>货款（折前）<b data-sum="gross">${fmt(t.gross)}</b></div><div>折扣合计<b data-sum="disc">${t.disc?'-'+fmt(t.disc):'0.00'}</b></div>
      <div>整单优惠<input class="in num" inputmode="decimal" data-ch="orderDisc" value="${esc(ch.orderDisc)}" placeholder="0.00"></div><div>运费<input class="in num" inputmode="decimal" data-ch="freight" value="${esc(ch.freight)}" placeholder="0.00"></div>
      <div class="tot">应收合计（元）<b data-sum="final">${fmt(t.final)}</b></div></div>`:''}`;
}
function mCartPage(){
  const n=state.cart.length, cnt=a=>state.cart.filter(l=>a.includes(l.type)).length, t=cartTotals();
  return {key:'cart',root:true,html:mHd('暂存清单',{bell:1,sub:n?`${n} 条：${[['现货',['stock']],['非现货',['ns']],['加工',['out','src','fee']]].map(([t,a])=>[t,cnt(a)]).filter(x=>x[1]).map(x=>x.join(' ')).join(' · ')}`:'不占库存，保存订单后占用',
      right:n?`<button class="hbtn" data-act="mSheet" data-k="batch">批量</button><button class="hbtn danger" data-act="cartClear">清空</button>`:''})
    +`<main class="bd" id="pgBody">${mCartBody()}</main>
    <footer class="ft cf"><div class="tt"><small>${n} 条 · <span data-sum="wt">${f3(t.wt)}</span> 吨</small><b>¥<span data-sum="final">${fmt(t.final)}</span></b></div>
      <button class="btn" data-act="quoteOpen" ${n?'':'disabled'}>${IC.send}报价</button><button class="btn" data-act="genDoc" data-type="合同" ${n?'':'disabled'}>合同</button><button class="btn pri" data-act="genDoc" data-type="订单" ${n?'':'disabled'}>下单</button></footer>`};
}
MS.line=s=>{
  const l=state.cart.find(x=>x.id===s.id); if(!l)return null;
  const mx=lineMax(l), ro=l.type==='out'||l.type==='src', fee=l.type==='fee', tg=lineTag(l), ms=modesOf(l), at=`data-cart="${l.id}"`;
  return {title:`<span class="tag ${tg[1]}">${tg[0]}</span>${esc(l.name)} ${esc(l.spec)}`,
    body:`<div data-lsh="${l.id}"><div class="sub xs">${esc([l.material,l.origin].filter(Boolean).join(' · '))}</div><div class="muted xs">${lineInfo(l)}</div>
      <div class="fg">
        ${fee?'':`<label class="fld"><span>数量（${l.unit}）${mx?`<em>可用 ${mx.pcs} · <a class="lnk" data-act="cartAll" data-id="${l.id}">全部</a></em>`:''}</span><input class="in num" inputmode="numeric" ${at} data-field="qty" value="${l.qty}" ${ro?'readonly':''}></label>
          <label class="fld"><span>重量（吨）<em>理重 <b data-r="theo">${f3(l.theo)}</b></em></span><input class="in num" inputmode="decimal" ${at} data-field="weight" value="${l.weight.toFixed(3)}" ${ro?'readonly':''}></label>`}
        <div class="fld w2"><span>计价方式</span><span class="seg2">${ms.map(m=>`<button class="${m===l.mode?'on':''}" data-act="mMode" data-id="${l.id}" data-m="${m}">${m}</button>`).join('')}</span></div>
        ${l.mode==='过磅'&&!fee?`<label class="fld"><span>开单系数</span><input class="in num" inputmode="decimal" ${at} data-field="coef" value="${l.coef}"></label>`:''}
        <label class="fld"><span>计价数量（${pqUnit(l)}）</span><input class="in num" inputmode="decimal" ${at} data-field="pq" value="${fmtPq(l)}"></label>
        <label class="fld"><span>单价（${priceUnit(l)}，含税）</span><input class="in num" inputmode="decimal" ${at} data-field="price" value="${l.price}"></label>
        <label class="fld"><span>折扣</span><span class="duo"><input class="in num" inputmode="decimal" ${at} data-field="disc" value="${l.disc}"><select class="in" ${at} data-field="discType"><option value="amt" ${l.discType==='amt'?'selected':''}>${priceUnit(l)}</option><option value="pct" ${l.discType==='pct'?'selected':''}>%</option></select></span></label>
        <div class="fld"><span>成交价（${priceUnit(l)}）</span><b class="ro" data-r="deal">${fmt(dealPrice(l))}</b></div>
        <label class="fld"><span>金额（元）</span><input class="in num b" inputmode="decimal" ${at} data-field="amount" value="${lineAmt(l).toFixed(2)}"></label>
        <label class="fld w2"><span>品名规格2<em>开单 / 打印用的叫法</em></span><input class="in" ${at} data-field="name2" value="${esc(l.name2)}"></label>
      </div><div class="msg" data-r="msg">${msgHTML(l)}</div>
      ${ro?`<div class="tip">数量和重量在加工订货里改。<a class="lnk" data-act="goLock" data-id="${l.lockId}">去加工明细 ›</a></div>`:''}</div>`,
    foot:`<button class="btn danger" data-act="cartDel" data-id="${l.id}">移除</button>${l.type==='ns'?`<button class="btn" data-act="nsEdit" data-id="${l.id}">改订货信息</button>`:''}<button class="btn pri blk" data-act="mClose">完成</button>`};
};
MS.head=()=>{
  const ch=state.ch, c=cust(ch.customer)||{}, sel=(arr,cur)=>arr.map(s=>`<option ${s===cur?'selected':''}>${s}</option>`).join('');
  return {title:'单据信息',body:`<div class="fg">
      <label class="fld"><span>结算方式</span><select class="in" data-ch="settle">${sel(['款到发货','月结15天','月结30天','月结60天','银行承兑'],ch.settle)}</select></label>
      <label class="fld"><span>交货方式</span><select class="in" data-ch="delivery">${sel(['自提','送货上门','代办运输'],ch.delivery)}</select></label>
      <label class="fld"><span>交货日期</span><input class="in" type="date" data-ch="date" value="${ch.date}"></label>
      <label class="fld"><span>业务员</span><input class="in" data-ch="salesman" value="${esc(ch.salesman)}"></label>
      <label class="fld w2"><span>发货要求</span><select class="in" data-ch="ship">${shipOpts(ch.ship)}</select></label>
      <label class="fld w2"><span>备注</span><input class="in" data-ch="note" value="${esc(ch.note)}" placeholder="选填，如：到货前电话联系"></label></div>
    <div class="tip">客户要一次送货选「整单齐套」，可以先好先发选「可分开发货」。订单里有两张以上开平 / 纵剪加工单的，生产排程按这里填的算整单时间。</div>
    <div class="kvg one" style="margin-top:12px">${mKv('联系人',esc(c.contact))}${mKv('收货地址',esc(c.addr))}</div>`,
    foot:`<button class="btn pri blk" data-act="mClose">完成</button>`};
};
MS.batch=()=>({title:'批量设置',body:`<div class="bt">计价方式（不支持的行保持不变）</div><div class="hrs">${['理计','过磅','点数'].map(m=>`<button class="hr p" data-act="batchMode" data-m="${m}">全部${m}</button>`).join('')}</div>
    <div class="bt">吨价整体调整（元/吨）</div><div class="hrs">${[-20,-10,10,20,50].map(d=>`<button class="hr p" data-act="batchPrice" data-d="${d}">${d>0?'+':''}${d}</button>`).join('')}</div>
    <div class="bt">统一折扣（元/吨）</div><div class="brow"><input class="in num" inputmode="decimal" data-r="batchDisc" placeholder="如 10"><button class="btn" data-act="batchDisc">应用</button></div>
    <div class="bt">恢复</div><button class="btn" data-act="batchReset">恢复默认计价方式和挂牌价 / 锁定价</button>`,
  foot:`<button class="btn pri blk" data-act="mClose">完成</button>`});
/* 非现货：字段和 PC 一样，PC 的识别、按件重估重量、连续录入都直接用 */
MS.ns=()=>{
  const d=state.ns; if(!d)return null; const ref=nsRef(d.name.trim(),d.spec.trim()), sel=(arr,cur)=>arr.map(u=>`<option ${u===cur?'selected':''}>${u}</option>`).join('');
  return {title:`<span class="tag ns">非现货</span>${d.editId?'修改':'添加'}非现货（期货 / 订货规格）`,
    body:`<div class="nsbar"><div class="muted xs">不占库存，保存订单后进采购订货需求；添加后可以接着录下一条。</div>
      <div class="nsp"><input class="in" data-ns="raw" value="${esc(d.raw)}" placeholder="粘贴客户发来的需求"><button class="btn" data-act="nsParse">${IC.bolt}识别</button></div>
      <div class="muted xs">例：H型钢 400*200*8*13 Q355B 莱钢 20支 4150</div>
      <div class="fg">
        <label class="fld"><span>品名 <i>*</i></span><input class="in" data-ns="name" list="nsNames" value="${esc(d.name)}"></label>
        <label class="fld"><span>规格 <i>*</i></span><input class="in" data-ns="spec" value="${esc(d.spec)}" placeholder="如 400*200*8*13"></label>
        <label class="fld"><span>材质</span><input class="in" data-ns="material" list="nsMats" value="${esc(d.material)}"></label>
        <label class="fld"><span>产地 / 钢厂</span><input class="in" data-ns="origin" list="nsOrigins" value="${esc(d.origin)}" placeholder="不限"></label>
        <label class="fld"><span>数量</span><span class="duo"><input class="in num" inputmode="numeric" data-ns="qty" value="${esc(d.qty)}"><select class="in" data-ns="unit">${sel(['件','支','张','卷','捆'],d.unit)}</select></span></label>
        <label class="fld"><span>重量（吨）</span><input class="in num" inputmode="decimal" data-ns="weight" value="${esc(d.weight)}" placeholder="${ref?'按件重自动算':'选填'}"></label>
        <label class="fld"><span>单价（元/吨）</span><input class="in num" inputmode="decimal" data-ns="price" value="${esc(d.price)}" placeholder="${ref?ref.price:''}"></label>
        <label class="fld"><span>交货日期</span><input class="in" type="date" data-ns="due" value="${d.due}"></label>
        <label class="fld w2"><span>货源</span><select class="in" data-ns="supply">${sel(['钢厂订货','市场调货','在途预售','自产排产'],d.supply)}</select></label>
      </div><div class="nsr tip" data-r="nsRef">${nsRefHTML()}</div>
      <datalist id="nsNames">${NS_NAMES().map(n=>`<option value="${n}">`).join('')}</datalist><datalist id="nsMats">${[...new Set(STOCK.map(s=>s.material))].map(n=>`<option value="${n}">`).join('')}</datalist><datalist id="nsOrigins">${NS_ORIGINS().map(n=>`<option value="${n}">`).join('')}</datalist></div>`,
    foot:`<button class="btn" data-act="nsClose">关闭</button><button class="btn ns blk" data-act="nsAdd">${IC.plus}${d.editId?'保存修改':'加入清单'}</button>`};
};
Object.assign(A,{
  mLine:el=>{M.sheet={k:'line',id:el.dataset.id};mRenderSheet();mDesk()},
  mQty:el=>{const l=state.cart.find(x=>x.id===el.dataset.id);if(!l)return;l.qty=Math.max(0,l.qty+(+el.dataset.d));calcLine(l);l.amtFix=null;l.pqFix=null;patchCartRow(l);patchCartSum()},
  mMode:el=>{const l=state.cart.find(x=>x.id===el.dataset.id);if(!l)return;setMode(l,el.dataset.m);render()},
  mWO:el=>{M.withOrder=el.checked},
});
mWrap('nsEdit',(o,el)=>{M.sheet=null;o(el)});
mWrap('genDoc',(o,el)=>{M.from=state.tab==='docs'?'docs':'cart';o(el)});
mWrap('quoteOrder',(o,el)=>{M.from='docs';o(el)});
A.docBack=()=>{const d=drafting();state.docView=null;if(d&&M.from==='cart')state.tab='cart';render();if(d&&state.cart.length)toast('明细还在暂存清单里，可以稍后接着开单')};

/* ---------- 新建合同 / 订单：清单原样带过来，确认后保存 ---------- */
function mDocNewPage(type){
  const n=state.cart.length, low=state.cart.filter(l=>lineMsgs(l).some(m=>m[0]==='warnc')).length, c=cust(state.ch.customer), t=cartTotals(), over=c&&c.used+t.final>c.credit, nNs=state.cart.filter(l=>l.type==='ns').length;
  return {key:'docnew',html:mHd(`新建销售${type}`,{back:'docBack',sub:`草稿 · 未保存 · 编号保存后生成 · 单据日期 ${dstr(now())}`,right:n?`<button class="hbtn" data-act="mSheet" data-k="batch">批量</button>`:''})
    +`<main class="bd" id="pgBody">${stepsHTML(type,0)}${mCartBody()}
      <div class="chips">${nNs?`<span class="chip ns">含非现货 ${nNs} 条，保存后生成采购订货需求</span>`:''}${low?`<span class="chip warn">${low} 条低于底价，将进入价格审批</span>`:''}${over?'<span class="chip bad">超信用额度，将进入信用审批</span>':''}</div>
      ${type==='合同'?`<label class="ck card"><input type="checkbox" id="withOrder" data-act="mWO" ${M.withOrder?'checked':''}>同时生成销售订单并占用库存</label>`:'<div class="muted xs c">保存后立即占用现货库存</div>'}</main>
    <footer class="ft"><button class="btn" data-act="docPreview">${IC.doc}打印预览</button><button class="btn pri blk lg" data-act="docSave">保存并提交审核</button></footer>`};
}

/* ---------- 发送报价 / 报价记录详情 ---------- */
function mPaperFit(root){$$('.pwrap .paper',root||document).forEach(p=>{p.style.zoom=M.pzoom?Math.min(1,p.parentElement.clientWidth/780):1})}
function quotePrev(q){
  const s=state.qt, el=$('#qtPrev'); if(!s||!el)return;
  q=q||(s.mode==='new'?Object.assign(quoteDraft(s.o,now()),{no:s.no||''}):quoteBy(s.no));
  el.innerHTML=s.view==='text'?`<div class="qt-wx"><small>${dtstr(q.t)}</small><div class="qt-bub">${esc(quoteText(q))}</div></div>`:`<div class="pwrap">${quotePaper(q)}</div>`;
  mPaperFit(el);
}
function mQuotePage(){
  const s=state.qt, isNew=s.mode==='new', rec=s.no&&quoteBy(s.no), q=isNew?Object.assign(quoteDraft(s.o,now()),{no:rec?rec.no:''}):rec;
  if(!q){state.qt=null;return mPage()}
  const c=cust(q.customer), st=qStat(q), t=q.totals, nNs=q.lines.filter(l=>l.type==='ns').length;
  const low=isNew?state.cart.filter(l=>lineMsgs(l).some(m=>m[0]==='warnc'&&m[1].includes('底价'))).length:0;
  const top=isNew?`<div class="card">
      <label class="fld"><span>客户</span><select class="in" data-qt="customer">${custOpts(state.ch.customer,'未指定客户（可先报价）')}</select></label>
      <div class="muted xs" style="margin-top:4px">${c?`联系人 ${esc(c.contact)} · 默认结算 ${c.settle}`:'没建档的新客户可以先「复制文字」发出去，下单前再选客户'}</div>
      <div class="bt">报价有效期</div><div class="hrs">${QVALID.map(([k,n])=>`<button class="hr p ${s.o.valid===k?'on':''}" data-act="qtValid" data-k="${k}">${n}</button>`).join('')}</div>
      <div class="muted xs" style="margin-top:4px">有效到 <b>${dtstr(q.validTo)}</b>；过期后转下单会提醒重新确认价格</div>
      <div class="bt">报价内容</div>
      <label class="ck" style="margin:6px 0"><input type="checkbox" data-qt="amt" ${s.o.amt?'checked':''}>显示重量与金额（不勾只报单价）</label>
      <label class="ck" style="margin:6px 0"><input type="checkbox" data-qt="origin" ${s.o.origin?'checked':''}>显示产地 / 钢厂</label>
      <label class="ck" style="margin:6px 0"><input type="checkbox" data-qt="card" ${s.o.card?'checked':''}>显示卡号与仓库</label>
      <label class="fld" style="margin-top:8px"><span>附言</span><input class="in" data-qt="note" value="${esc(s.o.note)}" placeholder="选填，如：量大可议，当天提货"></label></div>
      <div class="chips">${low?`<span class="chip warn">${low} 条成交价低于内部底价，客户确认下单时需主管审批</span>`:''}${nNs?`<span class="chip ns">含非现货 ${nNs} 条，报价里已标注订货交期</span>`:''}<span class="chip">${q.lines.length} 条 · ${f3(t.wt)} 吨 · ¥${fmt(t.final)}</span></div>`
    :`<div class="card"><div class="kvg">${mKv('客户',esc(q.customer)||'未指定客户','w2')}${mKv('报价时间',dtstr(q.t))}${mKv('有效到',`${dtstr(q.validTo)} <span class="chip ${st[0]}">${st[1]}</span>`)}
        ${mKv('明细',`${q.lines.length} 条 · ${f3(t.wt)} 吨`)}${mKv('报价金额','¥'+fmt(t.final))}${mKv('业务员',esc(q.salesman))}${mKv('关联单据',q.link?`<a class="lnk" data-act="viewDoc" data-no="${q.link}">${q.link}</a>`:'<span class="muted">尚未下单</span>')}</div>
      <div class="bt">发送记录</div><div class="qt-log">${q.sends.map(x=>`<div><span class="muted">${dtstr(x.t)}</span>　${QCH[x.ch]}</div>`).join('')}</div>
      <div class="tip">「转下单」按报价时的数量与价格带回暂存清单，库存按当前可用重新校验。</div></div>`;
  return {key:'quote'+(isNew?'':'v'),after:()=>quotePrev(q),
    html:mHd(isNew?'发送报价':'销售报价 '+q.no,{back:'mQtBack',sub:isNew?(rec?`已生成报价记录 ${rec.no}，再发会更新这条记录`:'不占库存；发出后清单原样保留，客户确认再下单'):`报价记录 · 内容是发送时的快照 · 已发 ${q.sends.length} 次`})
    +`<main class="bd" id="pgBody">${top}
      <div class="seg2" style="margin-bottom:8px"><button class="${s.view==='text'?'on':''}" data-act="qtTab" data-k="text">微信文字</button><button class="${s.view==='paper'?'on':''}" data-act="qtTab" data-k="paper">报价单（图片 / PDF）</button></div>
      <div id="qtPrev"></div></main>
    <footer class="ft"><button class="btn" data-act="quoteSend" data-ch="copy">复制文字</button><button class="btn" data-act="quoteSend" data-ch="img">导出图片</button>
      ${isNew?`<button class="btn pri blk" data-act="quoteSend" data-ch="wx">${IC.send}发给客户（微信）</button>`
        :q.link?`<button class="btn blk" data-act="quoteSend" data-ch="wx" ${q.customer?'':'disabled'}>再次发送</button>`
        :`<button class="btn" data-act="quoteSend" data-ch="wx" ${q.customer?'':'disabled'}>再发</button><button class="btn pri blk" data-act="quoteOrder" data-no="${q.no}">${IC.cart}转下单</button>`}</footer>`};
}
function mPaperPage(){
  const {d,preview}=M.paper;
  return {key:'paper',after:()=>mPaperFit($('#view')),html:mHd(`打印预览 · 销售${d.type}`,{back:'mPaperBack',sub:d.no?d.no+' · 与单据页内容一致':'未保存，保存后生成编号',right:`<button class="hbtn" data-act="mZoom">${M.pzoom?'原始大小':'适应宽度'}</button>`})
    +`<main class="bd pbd" id="pgBody"><div class="pwrap">${paperHTML(d,preview)}</div></main>
    <footer class="ft"><button class="btn blk" data-act="mock" data-m="已发送打印任务（演示）">打印</button><button class="btn blk" data-act="mock" data-m="已导出 PDF（演示）">导出 PDF</button><button class="btn pri blk" data-act="mock" data-m="已把 PDF 转发到微信（演示）">${IC.share}发微信</button></footer>`};
}
