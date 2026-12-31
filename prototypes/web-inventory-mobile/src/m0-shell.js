/* =====================================================================
 * 销售工作台 · 移动端原型
 * 数据、计算规则和动作（锁卷、配卷、清单计价、报价、合同 / 订单）直接用 PC 原型那一段脚本，
 * 这里只重写界面：底部导航、卡片列表、底部弹层、逐页的头和底部操作条。
 * ===================================================================== */
const M={sheet:null,shK:'',jobOpen:false,multi:false,paper:null,scroll:{},pg:'',from:'cart',ldMore:false,pzoom:true,withOrder:true,inEv:false,scan:null,chk:null,todo:null,wx:null};
Object.assign(IC,{
  back:'<svg viewBox="0 0 16 16"><path d="M10.2 2.6L4.8 8l5.4 5.4 1.1-1.1L7 8l4.3-4.3z"/></svg>',
  x:'<svg viewBox="0 0 16 16"><path d="M3.6 2.5L8 6.9l4.4-4.4 1.1 1.1L9.1 8l4.4 4.4-1.1 1.1L8 9.1l-4.4 4.4-1.1-1.1L6.9 8 2.5 3.6z"/></svg>',
  check:'<svg viewBox="0 0 16 16"><path d="M6.3 11.6L2.8 8.1l1.1-1.1 2.4 2.4 5.8-5.8 1.1 1.1z"/></svg>',
  filter:'<svg viewBox="0 0 16 16"><path d="M1.5 2.5h13L9.5 8.6V13l-3 1.5V8.6z"/></svg>',
  sort:'<svg viewBox="0 0 16 16"><path d="M4.5 2L8 6H5.5v8H3.5V6H1zM11.5 14L8 10h2.5V2h2v8H15z"/></svg>',
  search:'<svg viewBox="0 0 16 16"><path d="M7 1.5a5.5 5.5 0 014.38 8.82l3.15 3.15-1.06 1.06-3.15-3.15A5.5 5.5 0 117 1.5zM7 3a4 4 0 100 8 4 4 0 000-8z"/></svg>',
  more:'<svg viewBox="0 0 16 16"><path d="M3 6.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3zm5 0a1.5 1.5 0 110 3 1.5 1.5 0 010-3zm5 0a1.5 1.5 0 110 3 1.5 1.5 0 010-3z"/></svg>',
  share:'<svg viewBox="0 0 16 16"><path d="M10.5 1.5L15 5.8l-4.5 4.3V7.4c-3 0-5 1-6.3 3.3.3-3.8 2.6-6.1 6.3-6.5zM2 4.5h3.2V6H3.5v6.5h8V11H13v3H2z"/></svg>',
});
const mP=p=>fmt(p,Math.round(p*100)%100?2:0);
const mKv=(k,v,cls='')=>`<div class="${cls}"><span>${k}</span><b>${v===''||v==null?'-':v}</b></div>`;
const mHd=(t,o={})=>`<header class="hd">${o.back?`<button class="hb" data-act="${o.back}" aria-label="返回">${IC.back}</button>`:''}<div class="ht"><b>${t}</b>${o.sub?`<small>${o.sub}</small>`:''}</div>${o.right||''}${o.bell?mBell():''}</header>`;
const mWrap=(k,fn)=>{const o=A[k];A[k]=(el,e)=>fn(o,el,e)};

/* ---------- 当前该画哪一页：全部从状态推出来，PC 的动作改了状态，这里就跟着换页 ---------- */
function mPage(){
  if(M.paper)return mPaperPage();
  if(M.chk)return mChkPage();                     /* 发货清点盖在当前页上面，退出后回到进来的地方 */
  if(state.qt)return mQuotePage();
  if(state.ld)return mLockFormPage();
  if(state.dm)return mDemandPage();
  if(M.wx)return mWxPage();                       /* 企业微信推送的示意页，从提醒页进 */
  if(mTodoShow())return mTodoPage();              /* 提醒页盖在主页面上面；从里面点开的报价、清点盖在它上面，关掉回到提醒 */
  /* 扫码页盖在库存页上面；别的动作把页面带走了（去加工单、去清单、去单据），扫码页自己收起 */
  /* 例外：从成品包点进订单 / 加工明细（M.scan.ret），扫码页先留着，点返回回到刚才那一包 */
  if(M.scan){if(state.tab===M.scan.tab)return mScanPage();if(!M.scan.ret)mScanEnd()}
  const t=state.tab;
  if(t==='docs'){
    const v=state.docView;
    if(v&&v.mode==='new')return mDocNewPage(v.type);
    if(v&&v.mode==='view'){const d=state.docs.find(x=>x.no===v.no);if(d)return mDocViewPage(d);state.docView=null}
    return mDocsPage();
  }
  if(t==='lock'){
    if(M.jobOpen){const j=curJob();if(j&&jobLocks(j).length)return mJobPage(j);M.jobOpen=false}
    return mLockPage();
  }
  if(t==='map')return mMapPage();
  if(t==='cart')return mCartPage();
  state.tab='stock';return mStockPage();
}
function mFocusKey(){
  const a=document.activeElement;if(!a||!a.dataset||!/INPUT|SELECT|TEXTAREA/.test(a.tagName))return null;
  const d=a.dataset,k=Object.keys(d).filter(x=>['cart','plate','field','ns','ch','ld','ldp','ldq','dm','dmr','job','qt','f','xs','mapq'].includes(x));
  if(!k.length&&!a.id)return null;
  return {sel:a.id?'#'+a.id:k.map(x=>`[data-${x}="${d[x]}"]`).join(''),s:a.selectionStart,e:a.selectionEnd};
}
function mRefocus(f){
  if(!f)return;const el=$(f.sel);if(!el||el===document.activeElement||el.disabled)return;
  el.focus({preventScroll:true});try{if(f.s!=null&&el.setSelectionRange)el.setSelectionRange(f.s,f.e)}catch(e){}
}
function render(){
  if(state.cartOpen){state.cartOpen=false;state.tab='cart'}          /* PC 的「打开暂存清单抽屉」在手机上就是切到清单页 */
  const fk=M.inEv?mFocusKey():null, old=$('#pgBody'); if(old&&M.pg)M.scroll[M.pg]=old.scrollTop;
  let pg=mPage(); if(M.scan&&M.scan.ret&&pg.root)mScanEnd();       /* 没按返回、走到别的主页面去了：扫码页不再留 */
  if(M.todo&&M.todo.away&&pg.root)M.todo=null;
  const same=pg.key===M.pg;
  $('#view').innerHTML=pg.html;
  M.pg=pg.key; $('#tabbar').hidden=!pg.root||!!pg.noTab; mTabbar();
  mRenderSheet(); pg.after&&pg.after();
  const b=$('#pgBody'); if(b)b.scrollTop=same||pg.root?(M.scroll[pg.key]||0):0;
  mDesk(); mRefocus(fk);
}
function keepFocus(fn){const f=mFocusKey();fn();mRefocus(f)}
['input','change'].forEach(t=>window.addEventListener(t,()=>{M.inEv=true;setTimeout(()=>{M.inEv=false},0)},true));
/* PC 的回车换格是按表格找下一格的，手机上没有表格：明细输入框里回车就收起键盘 */
window.addEventListener('keydown',e=>{const a=e.target,ds=a&&a.dataset||{};if(e.key==='Enter'&&(ds.cart||ds.plate)){e.stopPropagation();a.blur()}},true);

/* ---------- 底部导航 ---------- */
const MTABS=[['stock','库存','box'],['lock','锁卷加工','lock'],['cart','清单','cart'],['map','卷板对照','layers'],['docs','单据','doc']];
function mTabbar(){
  const n={lock:actJobs().filter(j=>jobPhase(j)==='empty'||jobSoon(j)).length,cart:state.cart.length};
  $('#tabbar').innerHTML=MTABS.map(([k,t,i])=>`<button class="tb ${state.tab===k?'on':''} ${k==='cart'?'mid':''}" data-act="mTab" data-tab="${k}">${IC[i]}<span>${t}</span>${n[k]?`<i class="bdg">${n[k]}</i>`:''}</button>`).join('');
}
function renderTop(){mTabbar()}
function renderSide(){mRenderSheet()}
function renderQuick(){}
function renderNotes(){}
function renderCart(){render()}
function renderCartViews(){render()}
function renderLock(){render()}
function renderJobDetail(){render()}
function renderMap(){render()}
function renderDocs(){render()}
function renderLockModal(){render()}
function renderDemand(){render()}
function renderQuote(){render()}

/* ---------- 底部弹层 ---------- */
const MS={};
function mRenderSheet(){
  const el=$('#sheet'), mk=$('#smask'), s=state.ns?{k:'ns'}:M.sheet;
  const r=s&&MS[s.k]&&MS[s.k](s); if(s&&!r&&s===M.sheet)M.sheet=null;
  if(!r){el.hidden=true;mk.hidden=true;el.innerHTML='';M.shK='';return}
  const key=s.k+(s.id||''), ob=$('.sh-b',el), st=ob&&M.shK===key?ob.scrollTop:0;
  el.innerHTML=`<div class="sh-h"><b>${r.title}</b>${r.right||''}<button class="hb x" data-act="mClose" aria-label="关闭">${IC.x}</button></div><div class="sh-b">${r.body}</div>${r.foot?`<div class="sh-f">${r.foot}</div>`:''}`;
  el.hidden=false; mk.hidden=false; $('.sh-b',el).scrollTop=st; M.shK=key;
}
/* ---------- 对话框 / 提示（沿用 PC 的调用方式） ---------- */
function openModal(html,cls=''){const m=$('#modal');m.className=cls;m.innerHTML=html;m.hidden=false;$('#mmask').hidden=false}
function closeModal(){$('#modal').hidden=true;$('#mmask').hidden=true;state.ld=null;state.dm=null;state.confirmCb=null;M.ldMore=false}
function confirmBox(title,text,cb,okText='确定',cls='pri'){
  openModal(`<b class="mt">${title}</b><div class="mb">${text}</div><div class="mf"><button class="btn blk" data-act="closeModal">取消</button><button class="btn blk ${cls}" data-act="confirmOk">${okText}</button></div>`);
  state.confirmCb=cb;
}
function openPaper(d,preview){M.paper={d,preview:!!preview};render()}

Object.assign(A,{
  mTab:el=>{const t=el.dataset.tab;if(state.tab===t){if(t==='docs')state.docView=null;if(t==='lock')M.jobOpen=false}state.tab=t;render()},
  mSheet:el=>{M.sheet={k:el.dataset.k,id:el.dataset.id||''};mRenderSheet();mDesk()},
  mClose:()=>{if(state.ns)state.ns=null;else M.sheet=null;render()},
  /* 弹层里的菜单项：先收起弹层，再做 PC 的那个动作 */
  mDo:el=>{M.sheet=null;mRenderSheet();const fn=A[el.dataset.do];fn&&fn(el)},
  closeModal:()=>{closeModal();render()},
  mPaperBack:()=>{M.paper=null;render()},
  mZoom:()=>{M.pzoom=!M.pzoom;render()},
  mQtBack:()=>{state.qt=null;render()},
  mJobBack:()=>{M.jobOpen=false;render()},
  apsPushDoc:()=>toast('已下推加工单到生产排程（演示）。排程和进度在 PC 端「生产排程」里看','ok',4500),
});
