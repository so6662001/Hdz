/* ============ 提醒：到期和催办 ============ */
/* 四类：锁卷快到期、报价快过期（和刚过期还没成交的）、订单快到交货日还没发完、清点了还没过磅。
   全部从现有数据现算：事情办了（延期、下单、发完货、录了磅单），那一条自己消失，没有「已读」。
   已确认的规则（2026-12-29、12-30）：
   · 锁卷到期前 24 小时、报价到期前 1 天并在过期后再跟 3 天、交货日前 2 天开始提醒；只提醒业务员自己的单；这几个数公司统一定，业务员只能看。
   · 推到企业微信：工作日早上 8:30 一条汇总；白天变成「今天要办」的当时推一条；锁卷、报价快到点还没处理再推本人一次；过期了还没处理抄送销售主管。
   · 晚上不推：17:30 把今晚到明早要到期的一次推出来，今天交货还没发完的、清点了还没过磅的也放在这一条里。休息日不推汇总，只推今天要办的。
   · 细则：「快到点」是剩 2 小时；锁卷到期当时抄送主管（夜里到期的第二天早上），订单过了交货日还没发完、清点了到第二天还没过磅的第二天早上抄送，报价过期不抄送；
     周六、周日和法定节假日算休息日，调休上班的那天算工作日。
   · 「今天要办」的三条线（2026-12-30 确认）：锁卷和报价剩 6 小时以内、交货当天和已经超期、清点后 2 小时还没过磅；清点完成就开始提醒过磅。
   · 2026-12-30 查前后不一致之后确认的：锁卷到期不自动释放，留着等业务员或主管处理；延期已经到期的从点的那一刻起算 24 小时（主管代为延期也一样）；
     从锁定算起累计超过 72 小时的延期业务员自己点不了，只能主管延（规则在 PC 原型里：canExtend / extendJob）；过期还在跟的报价单独一段，排在最后。
   · 一件事是几点发生的（锁卷、发报价），那之前的节点不补推：10:30 发的 30 分钟有效的报价，不会出来一条 9:00 的「还有 2 小时过期」。
   · 请主管延期（2026-12-30 定做）：从锁定算起再延期就超过 72 小时的锁卷，业务员自己延不了，可以选个原因请主管延。
     主管当时收到一条企业微信，在「部门」页签最上面看到，可以延期 24 小时或者不延（要给原因）；结果推给业务员。没处理之前可以撤回。
     主管还没处理锁卷就到期了的，照常抄送，申请并到过期的那一条里。
     已确认的四条（2026-12-30）：只要自己延不了就能请，不用等到快到期；主管同意固定延 24 小时，下一次还要再请；主管不延之后可以再请，不限次数；
     主管不延的时候不能顺手释放，等到期后再催或释放。原因就用这几个、没处理之前可以撤回、申请晚上和休息日也推，2026-12-31 确认；算进主管的铃铛还是原型先定的。
   · 代批人（2026-12-30 定做，下面四条 2026-12-30 确认）：代批人是主管的上一级（原型里是赵总监）；主管 2 小时没处理，或者离到期不到 1 小时（先到的那个），申请同时转给代批人；
     转过去之后主管和代批人谁批都行，代批人能做的和主管一样（延期 24 小时，或者不延并给原因）；结果推给业务员，代批人批的另外告诉主管一声。
     锁卷到期之后不再归代批人：和原来一样并到主管那边过期的那一条里。已经到期才请的不转。这两句 2026-12-31 确认（主管在的时候，到期之后的事不归代批人）；转的时候晚上、休息日也推，也是那天确认的。
   · 主管不在（2026-12-30 定做：主管能自己设「我不在」，这段时间的申请直接发给代批人）：主管在自己的页面里设，要选哪天回来，最长 30 天，
     到日子自动结束，也可以提前点「我回来了」。不在期间：新的申请发出时直接给代批人，不再推给主管；设的那一刻还没处理的申请马上转过去；
     代批人批完照旧告诉主管；主管打开页面也还能自己批。最长 30 天、不推给主管只在批完后告诉他、还没处理的马上转，这三条 2026-12-31 确认。
   · 主管不在时过期的事（2026-12-31 定做：过期了还没处理的也抄送给代批人，由他催办或代为处理）：不在期间代批人的页面多一段
     「过期了还没处理的」，和主管「部门」里是同一批（主管先放着的不算，设不在之前就过期的也算）。代批人能看单据、催办、代为延期或释放锁卷，
     不能先放着。抄送的推送（锁卷到期当时、早上的汇总）代批人也收一份，主管那边照常。代批人代为延期、释放的，另外告诉主管一声；催办不另外告诉。
     之前就过期的也算、主管那边照常抄送、代批人不能先放着，这三条 2026-12-31 确认。
   · 代批人替主管设「我不在」（2026-12-31 定做：主管突然联系不上时，代批人能替他设）：代批人在自己的页面里设，和主管自己设的一样
     （选哪天回来，最长 30 天，还没处理的申请马上转）。设的时候告诉主管一声；主管随时可以点「我回来了」，代批人自己也可以取消（取消也告诉主管）。
     不用写原因；别人（业务员）不能替主管设。
     不用写原因、代批人自己可以取消并告诉主管，这两条 2026-12-31 确认。同一天还确认了：主管点「我回来了」的时候告诉代批人一声
     （主管自己设的、代批人替他设的都一样；原来是不另外通知，按确认的改了）。
   · 2026-12-31 把剩下有别的做法的细则一次问完，十一条都和原型先定的一样：请延期的原因、不延的原因就用固定的几个加「其他」；没处理之前可以撤回；
     申请和转给代批人的消息晚上、休息日也推；过期的事单独抄送主管只发一次，之后看早上的汇总；汇总每段最多列 5 条；设了今天不提醒的过期了照样抄送；
     主管在的时候到期之后的事不归代批人；主管不在期间自己打开页面还能办；代批人催办不另外告诉主管；主管先放着的不给代批人看。
   还是原型先定的：同一件事同一个节点只推本人一次；设「我不在」时互相告诉一声；业务员不能替主管设；申请算进主管的铃铛；请过延期又过期的锁卷代批人没有「不延」。
   原型发不了企业微信消息：推送只做了「会收到什么」的示意页，消息内容是按同一套规则生成的。 */
Object.assign(IC,{bell:'<svg viewBox="0 0 16 16"><path d="M8 1.5A4.5 4.5 0 003.5 6v2.6L2 11v1h12v-1l-1.5-2.4V6A4.5 4.5 0 008 1.5zM6.4 13a1.6 1.6 0 003.2 0z"/></svg>'});
const MBOSS='李主管', MDEPT='销售一部';                  /* 销售主管和部门：PC 原型里审核单据的是李主管，右上角写的是销售一部 */
const MBQ={};                                            /* 请主管延期：锁卷的 key -> {t,reason,note,ex,no}。ex 是申请那一刻的到期时间；no 是主管不延时记的 {t,reason,note} */
const MBQR=['客户确认还要，等他下单','客户在走付款流程','等客户确认加工尺寸'];      /* 请主管延期的原因 */
const MBQN=['锁得太久了，让客户先下单','这批货别的客户要','客户欠款还没结清'];       /* 主管不延的原因 */
const MDEP='赵总监', MDEPH=2, MDEPL=1;                   /* 代批人（主管的上一级）；主管 2 小时没处理，或者离到期不到 1 小时，申请转给代批人 */
let MBA=null;                                            /* 主管的「我不在」：{t,back,by}，back 是回来的那天，到那天自动结束；by 是代批人替他设的时候记代批人的名字 */
const MBAMAX=30;                                         /* 「我不在」一次最长设几天 */
const mBossAway=(t=now())=>MBA&&MBA.t<=t&&dstr(t)<MBA.back?MBA:null;
const MBN={}, MBH={}, MBP=[];                            /* 主管那一侧（m4f-boss.js）。MBN 催办记录：key -> [{t,to,by}]（by：代批人催的记他的名字）；MBH 先放着：key -> {t,reason,note,until}；MBP 人发起的消息：主管催办、代为处理后推给业务员的，业务员请延期推给主管的，转给代批人的，代批人批完告诉主管的（fyi） */
const MME='王磊';                                        /* 当前登录的业务员：PC 原型右上角写死的就是他 */
const MTD0={lock:24,quote:1,due:2};                      /* 锁卷到期前（小时）、报价到期前（天）、交货日前（天） */
const MTD={...MTD0,mute:{}};                             /* mute：今天不再提醒的 */
const MTDQ=3, MTDW=2, MTDU=6;                            /* 报价过期后再跟 3 天；清点后 2 小时没过磅算紧急；锁卷、报价剩 6 小时内算紧急（和 PC「即将到期」一致） */
const MTK={lock:['锁卷','lock'],quote:['报价','pri'],due:['交货','ns'],wt:['过磅','ok']};
const MPUSHH=8.5, MPUSHT='8:30', MOFFH=17.5, MOFFT='17:30'; /* 早上几点推汇总；下班前几点推今晚到明早到期的。17:30 到第二天 8:30 不推 */
const MTDR=2;                                            /* 锁卷、报价剩 2 小时还没处理，再推本人一次 */
let MWXH=null;                                           /* 示意页上「假设今天是休息日」的开关；null 是按日历 */
const mDay0=t=>Date.parse(dstr(t)+'T00:00:00+08:00');
/* 休息日的日历。法定节假日和调休上班日按国务院办公厅每年公布的放假安排录：2026 年是国办发明电〔2025〕7号，2027 年是国办发明电〔2026〕10号。
   以后每年要有人录，谁录、在哪里录没有做。两个表都按日期从早到晚排。 */
const MCAL={rest:[['元旦','2026-01-01','2026-01-03'],['春节','2026-02-15','2026-02-23'],['清明节','2026-04-04','2026-04-06'],['劳动节','2026-05-01','2026-05-05'],['端午节','2026-06-19','2026-06-21'],['中秋节','2026-09-25','2026-09-27'],['国庆节','2026-10-01','2026-10-07'],
    ['元旦','2027-01-01','2027-01-03'],['春节','2027-02-05','2027-02-13'],['清明节','2027-04-03','2027-04-05'],['劳动节','2027-05-01','2027-05-05'],['端午节','2027-06-09','2027-06-09'],['中秋节','2027-09-15','2027-09-15'],['国庆节','2027-10-01','2027-10-07']],
  work:['2026-01-04','2026-02-14','2026-02-28','2026-05-09','2026-09-20','2026-10-10','2027-01-31','2027-02-14','2027-05-08','2027-09-26','2027-10-09']};
const mWk=t=>new Date(t+8*H).getUTCDay(), MWKN='日一二三四五六';
const mDayKind=t=>{const d=dstr(t), h=MCAL.rest.find(r=>d>=r[1]&&d<=r[2]), w=mWk(t);
  return h?{rest:true,why:h[0]}:MCAL.work.includes(d)?{rest:false,why:'调休上班'}:w===0||w===6?{rest:true,why:'周'+MWKN[w]}:{rest:false,why:''}};
const mIsHol=t=>MWXH!=null&&dstr(t)===dstr(now())?MWXH:mDayKind(t).rest;
const mCalNext=t=>{const d=dstr(t), h=MCAL.rest.find(r=>r[2]>=d), w=MCAL.work.find(x=>x>=d);
  return [h?`${h[0]} ${h[1].slice(5)}${h[2]>h[1]?' 至 '+h[2].slice(5):''}`:'', w?`${w.slice(5)}（周${MWKN[mWk(Date.parse(w+'T12:00:00+08:00'))]}）`:'']};
const mDaySp=(ts,ref)=>{const d=mDayT(ts,ref);return (/^\d/.test(d)?' ':'')+d};
const mMine=x=>(x.salesman||MME)===MME;
const mDayDiff=(ds,t=now())=>Math.round((Date.parse(ds)-Date.parse(dstr(t)))/D);
/* 推送里的时间写成「今天 14:00」这种，不写「还剩多久」：消息可能过几个小时才看到 */
const mDayT=(ts,ref=now())=>{const n=mDayDiff(dstr(ts),ref), s=dtstr(ts);return (n===0?'今天':n===1?'明天':n===-1?'昨天':s.slice(0,5))+' '+s.slice(6)};
const mDueWord=n=>n<0?`已超期 ${-n} 天`:n===0?'今天交货':n===1?'明天交货':n===2?'后天交货':`${n} 天后交货`;
const mSpan=ms=>{const h=Math.floor(ms/H);return h>=24?`${Math.floor(h/24)} 天${h%24?` ${h%24} 小时`:''}`:h?`${h} 小时`:`${Math.max(1,Math.floor(ms/6e4))} 分钟`};
/* 这张订单还没发出去的：加工成品没发完的、现货没发完的、非现货（原型里没有到货数据，一律算没到） */
function mDocLeft(d){
  const outs=mDocOuts(d.no).filter(([l,p])=>{const g=mPackProg(l,p);return g.out<g.need}), spot=mSpotDue(d), ns=mNsLines(d);
  return {n:outs.length+spot.length+ns.length,outs,spot,ns};
}
function mTodoAll(t=now()){
  const a=[];
  actJobs().filter(j=>mMine(j)&&jobPhase(j)!=='ordered'&&(j.createdAt||0)<=t).forEach(j=>{
    const ex=jobExpire(j), left=ex-t; if(!ex||left>=MTD.lock*H)return;
    const ph=jobPhase(j), ls=jobLocks(j).filter(l=>phase(l)!=='ordered'), w=ls.reduce((s,l)=>s+srcWt(l),0), ce=canExtend(j,t), q=!ce&&mAsk(j,t);
    a.push({k:'lock',id:j.id,ask:q||null,lv:left<MTDU*H?'bad':'warn',at:left,cust:j.customer,no:j.no,ex,born:j.createdAt||jobLockedAt(j),
      pl:ref=>`锁卷${mDaySp(ex,ref)} ${ex<=ref?'已到期':'到期'}，${ph==='empty'?'还没录明细':'还没转订单'}`,
      why:left<=0?'锁卷已到期':`锁卷${remainText(ex).replace('剩 ','还剩 ')}`,when:`${dtstr(ex)} 到期`,
      more:[`${j.type==='激光'?'激光切割':j.type} · ${ls.length} ${srcU(ls[0])} ${f3(w)} 吨 · ${ph==='empty'?'还没录加工明细':'明细录了，还没转订单'}`,left<=0?'到期了货不会自动放回去，还占着，别人卖不了':'到期不会自动放回去，货一直占着；过期了抄送主管',
        !ce&&`从锁定算起，再延期就超过 ${LOCKMAXH} 小时了：自己延不了，要${MBOSS}来延`].filter(Boolean),
      acts:[ce?['延期 24 小时','ext']:q&&!q.no?['撤回申请','askoff']:[q?'再请一次':'请主管延期','ask'],[ph==='empty'?'录明细':'转下单','job']]});
  });
  state.quotes.filter(q=>!q.link&&mMine(q)&&(q.t||0)<=t).forEach(q=>{
    const left=q.validTo-t; if(left>=MTD.quote*D||left<=-MTDQ*D)return;
    const exp=left<=0, last=q.sends&&q.sends[q.sends.length-1], sum=`${q.lines.length} 条明细 · ¥${fmt(q.totals.final)}${last?` · ${dtstr(last.t)} 发给客户`:' · 还没发给客户'}`;
    a.push({k:'quote',id:q.no,lv:!exp&&left<MTDU*H?'bad':'warn',old:exp,at:exp?MTD.quote*D-left:left,cust:q.customer,no:q.no,ex:q.validTo,born:q.t||0,
      pl:ref=>`报价有效到${mDaySp(q.validTo,ref)}，${q.validTo<=ref?'已过期，':''}客户还没下单`,
      why:exp?`报价已过期 ${mSpan(-left)}`:`报价${remainText(q.validTo).replace('剩 ','还剩 ')}`,when:`有效到 ${dtstr(q.validTo)}`,
      more:[sum,exp?'客户还没下单。还要接着谈，先和客户重新确认价格':'客户还没下单，过期后价格要重新确认'],
      acts:[['转下单','qorder'],['看报价','quote']]});
  });
  state.docs.filter(d=>d.type==='订单'&&d.dueDate&&mMine(d)&&(d.log&&d.log[0]?d.log[0].t:0)<=t).forEach(d=>{
    const lf=mDocLeft(d), n=mDayDiff(d.dueDate,t); if(!lf.n||n>MTD.due)return;
    const gap=mChkGap(d), wait=d.status!=='已审核', due=mChkDue(d.no).length, sp=mSpotDue(d).length, packs=mDocPacks(d.no).length;
    const can=[due&&`成品 ${due} 包`,sp&&`现货 ${sp} 条`].filter(Boolean).join('、');
    const more=[wait&&'订单还没审核，审核后才能安排发货',...gap.slice(0,2),gap.length>2&&`还有 ${gap.length-2} 项没齐`,
      wait?'':!gap.length?(can&&`货都在库：${can}还没发`):d.ship==='kit'?'订单要求整单齐套，没齐之前不发':can&&`在库的${can}可以先发${d.ship?'':'，要不要先发和客户确认'}`].filter(Boolean);
    a.push({k:'due',id:d.no,lv:n<=0?'bad':'warn',at:n*D,cust:d.customer,no:d.no,st:gap.length?'还没齐':wait?'待审核':'待发货',n,due:d.dueDate,
      pl:ref=>`${mDueWord(mDayDiff(d.dueDate,ref))}（${d.dueDate.slice(5)}），${gap.length?'还没齐':wait?'还没审核':'货都在库还没发'}`,
      why:mDueWord(n),when:`交货日 ${d.dueDate.slice(5)}`,more,
      acts:gap.length||wait?[packs&&['复制进度','copy'],['看订单','doc']].filter(Boolean):[['看订单','doc'],['发货清点','chkgo']]});
  });
  MCHKS.filter(r=>!r.void&&r.t<=t).forEach(r=>{
    const d=state.docs.find(x=>x.no===r.doc); if(d&&!mMine(d))return;
    const n=r.packs.length+r.spot.length, base={k:'wt',id:r.no,cust:r.customer,no:r.no,when:`${dtstr(r.t)} 清点`,ct:r.t,hasW:!!r.w,
      pl:ref=>`${mDayT(r.t,ref)} 清点，${r.w?'按磅计价的货还没单独过磅，结算重量待补':'还没过磅'}`,acts:[['看清点单','chk'],[r.w?'补录':'录磅单','wt']]};
    if(!r.w){const age=t-r.t;
      a.push({...base,lv:age>MTDW*H?'bad':'warn',at:-age,why:age>MTDW*H?`清点完 ${mSpan(age)}了，还没过磅`:'清点了，还没过磅',
        more:[`订单 ${r.doc} · ${n} 项 · 清点重量 ${f3(r.wt)} 吨`,'磅单没录：多装、少装发现不了，按磅计价的货也定不了结算重量']})}
    else{const c=mWtCalc(r,r.w.v); if(!c.p.mixed||c.bNet!=null)return;
      a.push({...base,lv:'warn',at:r.w.t-t,why:'结算重量待补',
        more:[`订单 ${r.doc} · 整车磅重 ${f3(c.net)} 吨已录`,`按磅计价的货（${c.p.names.join('、')}）${f3(c.p.bW)} 吨和理计的货混装，还没单独过磅，结算金额定不了`]})}
  });
  a.forEach(x=>{x.key=x.k+':'+x.id;x.mute=!!MTD.mute[x.key]});
  return a.sort((x,y)=>(y.lv==='bad')-(x.lv==='bad')||!!x.old-!!y.old||x.at-y.at);
}
const mTodoList=()=>mTodoAll().filter(x=>!x.mute);
function mBell(){
  mPushSync(); const a=mTodoList(), bad=a.some(x=>x.lv==='bad');
  return `<button class="hbtn q bell" data-act="mTodo" aria-label="提醒">${IC.bell}${a.length?`<i class="bdg ${bad?'':'am'}">${a.length}</i>`:''}</button>`;
}
function mTodoCard(x){
  const [tn,tc]=MTK[x.k], ng=MBN[x.key], q=x.ask, hd=MBH[x.key]&&dstr(now())<MBH[x.key].until&&MBH[x.key];
  return `<div class="td ${x.lv} ${M.todo&&M.todo.hl===x.key?'hl':''}" data-key="${x.key}">
    <div class="r1"><span class="chip ${tc}">${tn}</span><b>${esc(cshort(x.cust))||'未指定客户'}</b><code>${x.no}</code></div>
    <div class="r2"><b>${x.why}</b>${x.st?`<span class="chip ${x.st==='待发货'?'ok':'warn'}">${x.st}</span>`:''}<span>${x.when}</span></div>
    <div class="r3">${x.more.map(t=>`<p>${esc(t)}</p>`).join('')}${ng?`<p class="ng">${ng[ng.length-1].by||MBOSS}${mDaySp(ng[ng.length-1].t)} 催过${ng.length>1?`，一共催了 ${ng.length} 次`:''}</p>`:''}${hd?`<p class="ng">${MBOSS}先放着了：${esc(mBossWhy(hd))}，放到 ${hd.until.slice(5)}</p>`:''}${q?`<p class="ng ${q.no?'':'wt'}">${q.no?`${mByN(q.no.by)}${mDaySp(q.no.t)} 没同意延期：${esc(mAskWhy(q.no))}`:esc(mAskSt(q))}</p>`:''}</div>
    <div class="r4"><a class="mu" data-act="mTodoMute" data-key="${x.key}">今天不提醒</a>${x.acts.map(([t,go],i,ar)=>`<button class="btn sm ${i===ar.length-1?'pri':''}" data-act="mTodoDo" data-go="${go}" data-id="${x.id}">${t}</button>`).join('')}</div></div>`;
}
const mTodoRule=()=>`锁卷到期前 ${MTD.lock} 小时 · 报价到期前 ${MTD.quote} 天 · 交货日前${MTD.due?` ${MTD.due} 天`:'当天'} · 清点完还没过磅`;
const MTDSEC={bad:['今天要办',()=>`锁卷到期了或剩 ${MTDU} 小时以内 · 报价剩 ${MTDU} 小时以内 · 今天交货或已超期 · 清点完超过 ${MTDW} 小时没过磅`],
  warn:['快到了',mTodoRule],old:['过期了还在跟的',()=>`报价过期 ${MTDQ} 天以内，客户还没下单`]};
const mTodoSec=x=>x.lv==='bad'?'bad':x.old?'old':'warn';
function mTodoPage(){
  if(M.todo.boss)return mBossPage();
  mPushSync(); const raw=mTodoAll(), all=raw.filter(x=>!x.mute), nm=raw.length-all.length, f=M.todo.f, cnt=k=>all.filter(x=>k==='all'||x.k===k).length;
  const list=all.filter(x=>f==='all'||x.k===f), nb=all.filter(x=>x.lv==='bad').length;
  const pill=(k,t)=>`<button class="pill ${f===k?'on':''} ${k!=='all'&&!cnt(k)?'z':''}" data-act="mTodoF" data-k="${k}">${t} ${cnt(k)}</button>`;
  return {key:'todo',after:mTodoAfter,html:mHd('提醒',{back:'mTodoBack',sub:`${MME}的 · ${all.length?`${all.length} 条${nb?`，${nb} 条今天要办`:''}`:nm?'剩下的今天不提醒':'现在没有要催办的'}`,right:'<button class="hbtn" data-act="mSheet" data-k="todoRule">提醒规则</button>'})
    +`<main class="bd" id="pgBody">
      <div class="pills">${pill('all','全部')}${Object.keys(MTK).map(k=>pill(k,MTK[k][0])).join('')}</div>
      ${Object.keys(MTDSEC).map(k=>{const l=list.filter(x=>mTodoSec(x)===k);return l.length?`<div class="sec tds"><b class="${k==='bad'?'badc':''}">${MTDSEC[k][0]}</b><span>${MTDSEC[k][1]()}</span></div>${l.map(mTodoCard).join('')}`:''}).join('')}
      ${list.length?'':`<div class="empty">${IC.bell}${f==='all'?(nm?'剩下的都设了「今天不提醒」':'现在没有要催办的事'):`没有「${MTK[f][0]}」这一类的提醒`}<br><span class="xs">${mTodoRule()}</span></div>`}
      ${nm?`<div class="tdm">今天不再提醒的 ${nm} 条<a class="lnk" data-act="mTodoUnmute">恢复</a></div>`:''}
      <div class="tip">提醒是打开时现算的：延期了、下单了、货发完了、磅单录了，那一条自己消失。</div>
      <div class="tip wxe" data-act="mWx">${IC.share}<span><b>企业微信也会收到</b>工作日 ${MPUSHT} 推汇总，变成「今天要办」的当时推；快到点没处理再推一次；锁卷、交货、过磅过期了抄送主管。</span><a class="lnk">看收到的样子</a></div>
    </main>`};
}
/* 规则是公司统一定的，业务员只能看：这里不能改 */
MS.todoRule=()=>{
  const nx=mCalNext(now()), ok='<i class="chip ok">已确认</i>', row=(t,v,tag,tip)=>`<div class="tr"><span>${t}</span><div><b>${v}</b>${tag}${tip?`<small>${tip}</small>`:''}</div></div>`;
  return {title:'提醒规则',
    body:`<div class="tip" style="margin-top:0">这些规则由公司统一定，每个业务员都一样，这里只能看，不能改。</div>
      <div class="bt">什么时候开始提醒</div>
      ${row('锁卷',`到期前 ${MTD.lock} 小时`,ok,'还没转订单的加工订货。到期不自动释放，留着等本人或主管处理')}
      ${row('报价',`到期前 ${MTD.quote} 天，过期后再跟 ${MTDQ} 天`,ok,'还没转合同 / 订单的报价。过期的单独一段「过期了还在跟的」，排在最后')}
      ${row('交货',`交货日前 ${MTD.due} 天`,ok,'还有货没发出去的订单')}
      ${row('过磅','清点完成就提醒',ok,'还没录磅单，或按磅计价的货没单独过磅')}
      <div class="bt">什么算「今天要办」</div>
      ${row('锁卷、报价',`剩 ${MTDU} 小时以内`,ok,'和 PC 锁卷页的「即将到期」是同一个数')}
      ${row('交货','今天交货，或已经超期',ok)}
      ${row('过磅',`清点完超过 ${MTDW} 小时`,ok)}
      <div class="bt">谁收到</div>
      ${row('本人','业务员本人，只有自己的单',ok)}
      ${row('抄送主管','过期了还没处理的，抄送销售主管',ok,'锁卷到期当时抄送，夜里到期的第二天早上抄送；订单过了交货日还没发完、清点了到第二天还没过磅，第二天早上抄送；报价过期不抄送')}
      ${row('主管那边','看得到全部门过期了还没处理的，可以催办、代为延期或释放锁卷、先放着',ok,`订单发货和过磅主管不代办。延期已经到期的锁卷，本人和主管都是从点的那一刻起算 24 小时；从锁定算起累计超过 ${LOCKMAXH} 小时的延期，本人点不了，只能主管延，本人可以点「请主管延期」。主管催了、代办了，本人在企业微信里收到一条。主管先放着的，最长 7 天，本人这边照常提醒`)}
      ${row('代批人',`主管 ${MDEPH} 小时没处理的延期申请，转给代批人`,ok,`只管「请主管延期」的申请：发出 ${MDEPH} 小时主管还没处理，或者离到期不到 ${MDEPL} 小时，同时转给代批人。代批人是主管的上一级（原型里是${MDEP}）。之后主管和代批人谁批都行，批完告诉本人；代批人批的另外告诉主管。锁卷到期之后不再归代批人`)}
      ${row('主管不在','主管设了「我不在」，延期申请直接发给代批人',ok,`主管自己设，要选哪天回来，最长 ${MBAMAX} 天，到日子自动结束。这段时间申请不再推给主管，代批人批完告诉他一声；设的时候还没处理的马上转给代批人`)}
      ${row('不在时过期的','主管不在时，过期了还没处理的也抄送给代批人',ok,`代批人可以看单据、催办、代为延期或释放锁卷，不能先放着。主管设不在之前就过期的也算，主管先放着的不算。主管那边照常抄送；代批人代为延期、释放的，另外告诉主管一声`)}
      ${row('替主管设','主管联系不上时，代批人可以替他设「我不在」',ok,`和主管自己设的一样：选哪天回来，最长 ${MBAMAX} 天，不用写原因。设的时候告诉主管一声；主管随时可以点「我回来了」（会告诉代批人一声），代批人也可以取消（会告诉主管一声）。业务员不能替主管设`)}
      <div class="bt">企业微信什么时候推</div>
      ${row('早上',`工作日 ${MPUSHT} 推一条汇总`,ok,'没有要办的事那天不推')}
      ${row('白天','变成「今天要办」的，当时推一条',ok)}
      ${row('再推一次',`锁卷、报价剩 ${MTDR} 小时还没处理，再推本人一次`,ok)}
      ${row('晚上',`${MOFFT} 到第二天 ${MPUSHT} 不推`,ok,`${MOFFT} 把今晚到明早要到期的一次推出来。今天交货还没发完的、清点了还没过磅的也放在这一条里`)}
      ${row('休息日','不推汇总，只推今天要办的',ok,`周六、周日和法定节假日算休息日；调休上班的那天算工作日。法定节假日按国家每年公布的放假安排${nx[0]?`，下一个是${nx[0]}`:''}${nx[1]?`；下一个调休上班是 ${nx[1]}`:''}`)}
      <div class="tip">这一页上的每一条都标着「已确认」，是 2026-12-29 到 12-31 问来的。一件事发生之前的节点不补推（刚锁的 2 小时锁卷，不会当时就推「还有 2 小时到期」）。不在这一页上的两处小的也确认了：过期的事单独抄送主管只发一次，之后看每天早上的汇总；汇总每段最多列 5 条。</div>`,
    foot:'<button class="btn" data-act="mWx">看企业微信收到的样子</button><button class="btn pri blk" data-act="mClose">知道了</button>'};
};
/* ---------- 企业微信推送：会收到什么（示意） ----------
   mPushDay() 按现在的数据算出今天到明天早上一共会推哪些（假设从现在起什么都不处理）。
   到了时间的记进 MWX，算「发出去」了，发出去就不变：事情后来办了，消息还在，点开时提醒页里已经没有那一条。
   还没到时间的不记，示意页上列在「接下来会推的」里；事情办了，它就不会推。 */
const MWX=[], MWXS={}, MPDEMO={}, MPUNDO=[];
const MWXO={me:0,boss:1,dep:2}, MWXW={me:MME+'收到',boss:'销售主管收到',dep:'代批人收到'}, mWxSort=(a,b)=>a.t-b.t||MWXO[a.to]-MWXO[b.to];
const mPushLine=(x,ref)=>`${cshort(x.cust)||'未指定客户'} ${x.no}：${x.pl(ref)}`;
const mBossLine=(x,ref)=>`${x.who||MME} · ${cshort(x.cust)||'未指定客户'} ${x.no}：${x.k==='lock'?`锁卷${mDaySp(x.ex,ref)} 到期，没延期也没转订单`:x.k==='due'?`交货日 ${x.due.slice(5)} 已过，还没发完`:`${mDayT(x.ct,ref)} 清点，到现在还没过磅`}`;
const mAskDepMsg=(j,q)=>{const t=mAskDepAt(q);return {t,to:MDEP,key:'lock:'+j.id,qt:q.t,title:`${j.salesman||MME}的延期申请转给你了`,line:`${mAskLine({cust:j.customer,no:j.no,ex:q.ex,hrs:mLockedH(j,t),q},t)}。${mAskDepWhy(q)}`}};
/* 一条申请了结（批了、不延、撤回）：之前转给过代批人的，把那条消息记下来，不然申请没了，已经推出去的那一条也跟着没了 */
function mAskEnd(key,t=now()){
  const q=MBQ[key], j=jobById(key.slice(5)), da=q&&mAskDepAt(q);
  if(q&&!q.no&&j&&da<q.ex&&da<=t&&!MBP.some(n=>n.to===MDEP&&n.key===key&&n.qt===q.t))MBP.push(mAskDepMsg(j,q));
}
const mAskLine=(x,ref)=>`${x.who||MME} · ${cshort(x.cust)||'未指定客户'} ${x.no}：锁卷${mDaySp(x.ex,ref)} 到期，从锁定算起已经 ${x.hrs} 小时。原因：${mAskWhy(x.q)}`;
const MQSG='请你延期、还没处理的';
const mPushGrp=(n,l,ln)=>[n,l.slice(0,5).map(ln),l.length>5?`还有 ${l.length-5} 条`:''];
/* 早上 8:30：业务员一条（工作日是汇总，休息日只有今天要办的）。
   主管一条：工作日是部门汇总（全部门还有几件过期了没处理、分别是谁的，新抄送的单独列出来，先放着的不算）；
   休息日只有新抄送的（夜里到期的锁卷、昨天该交没交完的订单、昨天清点了还没过磅的）。 */
function mPushMorning(tm){
  const ev=[], a=mTodoAll(tm), hol=mIsHol(tm), bad=a.filter(x=>x.lv==='bad'), warn=hol?[]:a.filter(x=>x.lv!=='bad'&&!x.old), old=hol?[]:a.filter(x=>x.old), n=bad.length+warn.length+old.length, day=dstr(tm);
  if(n)ev.push({id:'sum@'+day,k:'sum',to:'me',t:tm,title:hol?`今天要办：${n} 条`:`今天的提醒：${n} 条${bad.length?`，${bad.length} 条今天要办`:''}`,
    groups:[['今天要办',bad],['快到了',warn],['过期了还在跟的',old]].filter(g=>g[1].length).map(([nm,l])=>mPushGrp(hol?'':nm,l,x=>mPushLine(x,tm)))});
  const ba=mBossAll(tm), B=ba.filter(x=>!x.held), nw=B.filter(x=>x.cc===tm), hn=ba.length-B.length, bk=B.filter(x=>x.back&&x.back.until===day).length, qs=hol?[]:mBossAsks(tm);
  /* 主管不在的那段时间：过期了还没处理的也抄送给代批人。早上这一条代批人收一份（不带延期申请那一段，申请是单独发给他的） */
  const awm=mBossAway(tm), cp=e=>{ev.push(e);if(awm&&e.dep)ev.push({...e,id:'d'+e.id,to:'dep',title:`${MBOSS}不在 · ${e.dep}`,groups:e.groups.filter(g=>g[0]!==MQSG)})};
  if(hol){if(nw.length){const ws=[...new Set(nw.map(x=>x.who))], tt=`${ws.length===1?ws[0]:MDEPT}有 ${nw.length} 件事过期了，还没处理`;
    cp({id:'ccs@'+day,k:'ccs',to:'boss',t:tm,title:tt,dep:tt,groups:[mPushGrp('',nw,x=>mBossLine(x,tm))]})}}
  else if(B.length||qs.length){
    const kn=l=>['lock','due','wt'].map(k=>[MTK[k][0],l.filter(x=>x.k===k).length]).filter(x=>x[1]).map(x=>x.join(' ')).join('、');
    const ws=[...new Set(B.map(x=>x.who))].map(w=>[w,B.filter(x=>x.who===w)]).sort((p,q)=>q[1].length-p[1].length);
    const bt=`${MDEPT}：还有 ${B.length} 件过期了没处理${nw.length?`，${nw.length} 件是新的`:''}`;
    cp({id:'bsum@'+day,k:'bsum',to:'boss',t:tm,dep:B.length?bt:'',title:B.length?`${bt}${qs.length?`；${qs.length} 件请你延期`:''}`:`${MDEPT}：${qs.length} 件请你延期的还没处理`,
      groups:[qs.length?mPushGrp(MQSG,qs,x=>mAskLine(x,tm)):null,nw.length?mPushGrp('新抄送的',nw,x=>mBossLine(x,tm)):null,B.length&&['一共',ws.map(([w,l])=>`${w} ${l.length} 件：${kn(l)}`),[bk&&`${bk} 件是之前先放着、今天到日子的`,hn&&`另有 ${hn} 件先放着`].filter(Boolean).join('；')]].filter(Boolean)})}
  return ev;
}
function mPushDay(){
  const t=now(), d0=mDay0(t), am=d0+MPUSHH*H, pm=d0+MOFFH*H, am2=am+D, ev=mPushMorning(am), S=mTodoAll(pm), nm={lock:['锁卷','到期'],quote:['报价','过期']};
  S.forEach(x=>{
    /* 白天（8:30 到 17:30）到点的单独推一条；落在晚上的不单独推，由 17:30 那条或第二天早上的汇总带上。设了今天不提醒的不推本人 */
    const one=(id,tt,to,title,ln)=>{if(tt>am&&tt<=pm&&tt>(x.born||0)&&!(to==='me'&&x.mute))ev.push({id:id+':'+x.key+'@'+(x.ex||x.ct),k:'now',to,t:tt,key:x.key,title,groups:[['',[ln(x,tt)],'']]})};
    if(nm[x.k]){const [a,b]=nm[x.k];
      one('f',x.ex-MTDU*H,'me',`${a}还有 ${MTDU} 小时${b}`,mPushLine);
      one('r',x.ex-MTDR*H,'me',`${a}还有 ${MTDR} 小时${b}，还没处理`,mPushLine);
      if(x.k==='lock'){one('c',x.ex,'boss',`${MME}的锁卷到期了，还没处理`,mBossLine);
        if(mBossAway(x.ex))one('cd',x.ex,'dep',`${MME}的锁卷到期了，还没处理`,(y,tt)=>`${mBossLine(y,tt)}。${MBOSS}不在，也抄送给你`)}}                 /* 报价过期客户没下单是常事，不抄送 */
    if(x.k==='wt'&&!x.hasW)one('f',x.ct+MTDW*H,'me',`清点完 ${MTDW} 小时了，还没过磅`,mPushLine);
  });
  const g=[['今晚到明早到期',S.filter(x=>nm[x.k]&&x.ex>pm&&x.ex<=am2)],['今天交货，还没发完',S.filter(x=>x.k==='due'&&x.n===0)],['清点了，还没过磅',S.filter(x=>x.k==='wt'&&!x.hasW)]]
    .map(([n,l])=>[n,l.filter(x=>!x.mute)]).filter(x=>x[1].length), cnt=g.reduce((s,x)=>s+x[1].length,0);
  if(cnt)ev.push({id:'off@'+dstr(t),k:'off',to:'me',t:pm,title:`下班前：还有 ${cnt} 件事没办`,groups:g.map(([n,l])=>mPushGrp(n,l,x=>mPushLine(x,pm)))});
  /* 主管今天催办、代为处理的：当时推给本人一条。内容是那一刻记下的，事情后来办了也不变 */
  MBP.forEach(n=>{if(n.to===MME&&n.line&&n.t>=d0)ev.push({id:'b:'+n.key+'@'+n.t,k:'now',to:'me',t:n.t,key:n.key,title:n.title,groups:[['',[n.line],'']]})});
  /* 业务员请主管延期的：当时推给主管一条。和主管催办一样是人发起的，不受晚上不推的限制 */
  MBP.forEach(n=>{if(n.to===MBOSS&&n.t>=d0)ev.push({id:(n.fyi?'qf:':'q:')+n.key+'@'+n.t,k:'now',ask:!n.fyi,fyi:!!n.fyi,to:'boss',t:n.t,key:n.key,title:n.title,groups:[['',[n.line],'']]})});
  /* 转给代批人的：到点主管还没处理的申请，推给代批人一条。已经了结的（批了、撤回了）在了结时记进了 MBP，还没了结的在这里现算 */
  const dq=actJobs().filter(mMine).map(j=>[j,MBQ['lock:'+j.id]]).filter(([j,q])=>q&&!q.no&&jobPhase(j)!=='ordered'&&jobExpire(j)===q.ex&&mAskDepAt(q)<q.ex).map(([j,q])=>mAskDepMsg(j,q));
  MBP.forEach(n=>{if(n.to===MDEP&&n.away&&n.t>=d0)ev.push({id:'aw@'+n.t,k:'now',fyi:true,to:'dep',t:n.t,key:'',title:n.title,groups:[['',[n.line],'']]})});      /* 主管设了「我不在」：告诉代批人一声 */
  [...MBP.filter(n=>n.to===MDEP&&!n.away),...dq].forEach(n=>{if(n.t>=d0)ev.push({id:'qd:'+n.key+'@'+n.qt,k:'now',ask:true,to:'dep',t:n.t,key:n.key,title:n.title,groups:[['',[n.line],'']]})});
  return ev.concat(mPushMorning(am2)).sort(mWxSort);
}
function mPushSync(){
  const t=now(); let n=0;
  mPushDay().forEach(e=>{if(e.t>t||MWXS[e.id])return;MWXS[e.id]=1;MWX.push(e);n++});
  if(n)MWX.sort(mWxSort);
}
function mPushInit(){MWX.length=0;Object.keys(MWXS).forEach(k=>delete MWXS[k]);mPushSync()}
/* 目录里看推送用的演示数据：把两张还没到期的加工订货改成今天中午到期、今晚到期，白天再推、下班前那一条、抄送主管才都有内容。离开时改回去 */
function mPushDemo(){
  if(Object.keys(MPDEMO).length)return;
  const d0=mDay0(now()), js=actJobs().filter(j=>mMine(j)&&jobPhase(j)!=='ordered'&&jobExpire(j)-now()>24*H).sort((a,b)=>jobExpire(a)-jobExpire(b));
  [d0+12*H+20*6e4,d0+26*H].forEach((ex,i)=>{const j=js[i]; if(j)jobLocks(j).forEach(l=>{if(phase(l)!=='ordered'){MPDEMO[l.id]=l.expireAt;l.expireAt=ex}})});
}
function mPushUndemo(){Object.keys(MPDEMO).forEach(id=>{const l=state.locks.find(x=>x.id===id);if(l)l.expireAt=MPDEMO[id];delete MPDEMO[id]});MPUNDO.splice(0).forEach(fn=>fn())}
function mWxPage(){
  mPushSync();
  const t=now(), fut=mPushDay().filter(e=>e.t>t&&!MWXS[e.id]), hol=mIsHol(t), dk=mDayKind(t);
  const msg=(m,f)=>`<div class="wxt">${mDayT(m.t)}<em class="${m.to}">${MWXW[m.to]}</em></div>
    <div class="wxm ${m.to} ${f?'fut':''}" data-act="mWxOpen" data-key="${m.key||''}" data-to="${m.to}" ${f?'data-fut="1"':''}><i>${IC.bell}</i><div class="wxc">
      <b>${esc(m.title)}</b>${m.groups.map(([n,ls,more])=>`${n?`<h6>${n}</h6>`:''}${ls.map(l=>`<p>${esc(l)}</p>`).join('')}${more?`<p class="muted">${more}</p>`:''}`).join('')}
      ${f?'<div class="wxe0"></div>':`<div class="wxf"><span>${m.ask?'打开处理':m.fyi?(m.to==='dep'?'打开看转给你的申请':'打开部门的提醒'):m.to!=='me'?'打开看过期了还没处理的':m.k==='now'?'打开处理':'打开提醒'}</span>${IC.back}</div>`}</div></div>`;
  return {key:'wx',html:mHd('销售工作台',{back:'mWxBack',sub:'企业微信 · 应用消息（示意）'})
    +`<main class="bd wxp" id="pgBody">
      <div class="tip" style="margin-top:0">这一页不是应用里的页面，是示意在企业微信里会收到什么。原型发不了真的消息，内容是按同一套规则生成的。应用叫什么名字、消息用哪种卡片，是原型先定的。</div>
      <div class="wxh"><span>今天 ${dstr(t).slice(5)} 周${MWKN[mWk(t)]}，日历上是${dk.rest?'休息日':'工作日'}${dk.why&&!/^周/.test(dk.why)?`（${dk.why}）`:''}。假设今天是</span><div class="seg2 sm"><button class="${hol?'':'on'}" data-act="mWxHol" data-v="0">工作日</button><button class="${hol?'on':''}" data-act="mWxHol" data-v="1">休息日</button></div></div>
      <div class="wxd"><b>今天已经推的</b></div>
      ${MWX.length?MWX.map(m=>msg(m)).join(''):`<div class="wxz">今天还没有推送${hol?'。休息日不推汇总，早上没有「今天要办」的就不推':''}</div>`}
      <div class="wxd"><b>现在 ${dtstr(t).slice(6)}</b><span>从现在起一直不处理的话，接下来会推这些</span></div>
      ${fut.length?fut.map(m=>msg(m,1)).join(''):'<div class="wxz">到明天早上之前没有要推的</div>'}
      <div class="tip wxe wxb" data-act="mBoss">${IC.share}<span><b>销售主管点开抄送看到什么</b>全部门抄送过、到现在还没处理的事，可以催办。</span><a class="lnk">看主管的页面</a></div>
      <div class="tip wxe wxb" data-act="mBoss" data-to="dep">${IC.share}<span><b>代批人看到什么</b>${MBOSS}没处理、转给他的延期申请。</span><a class="lnk">看代批人的页面</a></div>
      <div class="wxn">消息里的时间写「今天 14:00」，不写「还剩几小时」，因为可能过一阵才看到。<br>消息发出去就不变；点开时事情已经办了的，提醒页里不会再有那一条。<br>${MOFFT} 到第二天 ${MPUSHT} 之间不推。</div>
    </main>`};
}
/* 定位到那一条：滚到页面中间。render 在这之后还会把新页面的滚动位置归零，所以等它做完再滚 */
function mTodoAfter(){
  const t=M.todo, sel=t&&t.hl&&`.td[data-key="${t.hl}"]`; if(!sel||t.hlDone||!$(sel))return;
  t.hlDone=true;
  Promise.resolve().then(()=>{const el=$(sel), b=$('#pgBody'); if(el&&b)b.scrollTop+=el.getBoundingClientRect().top-b.getBoundingClientRect().top-Math.max(8,(b.clientHeight-el.offsetHeight)/2)});
}
/* 从提醒点进订单、加工单之后按返回，回到提醒页；走到别的主页面去了，提醒页不再留 */
/* 这张加工单现在算数的延期申请：到期时间变了（主管延了）、转了订单、释放了，之前的申请就不算了 */
const mAsk=(j,t=now())=>{const q=j&&MBQ['lock:'+j.id];return q&&q.t<=t&&jobPhase(j)!=='ordered'&&jobExpire(j)===q.ex?q:null};
const mAskWhy=h=>h.reason==='其他'?h.note:h.reason+(h.note?`（${h.note}）`:'');
/* 申请什么时候转给代批人：发出 2 小时，或者离到期只剩 1 小时，先到的那个（不到 1 小时才请的，发出时就同时给两个人）。结果不早于到期的，就是不转 */
const mAskDepAt=q=>q.da!=null?q.da:Math.max(q.t,Math.min(q.t+MDEPH*H,q.ex-MDEPL*H));           /* q.da：主管不在时记下的，发出时（或者他设不在的那一刻）就转 */
const mAskDep=(q,t=now())=>!!q&&!q.no&&t>=mAskDepAt(q)&&t<q.ex;             /* 现在是不是代批人也能批：转过去了、还没到期 */
const mAskDepWhy=q=>q.away?`${MBOSS}不在`:mAskDepAt(q)===q.t+MDEPH*H?`${MBOSS} ${MDEPH} 小时没处理`:mAskDepAt(q)===q.t?`离到期不到 ${MDEPL} 小时`:`离到期只剩 ${MDEPL} 小时，${MBOSS}还没处理`;
const mByN=by=>by===MDEP?`${MDEP}（代批）`:MBOSS;
/* 业务员这边看到的申请状态 */
const mAskSt=(q,t=now())=>{const da=mAskDepAt(q), hd=`${mDayT(q.t)} 请${MBOSS}延期了（${mAskWhy(q)}）`;
  return t>=q.ex||da>=q.ex?`${hd}，等他处理`:q.away?`${hd}。${MBOSS}不在，${da>q.t?`${mDayT(da)} 转给`:'直接发给'}${MDEP}了，等他处理`:t<da?`${hd}，等他处理。${mDayT(da)} 还没处理，转给${MDEP}代批`
    :`${hd}。${da>q.t?`他还没处理，${mDayT(da)} 转给${MDEP}了`:`离到期不到 ${MDEPL} 小时，同时发给了${MDEP}`}，两个人谁批都行`};
const mLockedH=(j,t=now())=>Math.floor((t-jobLockedAt(j))/H);
const mTodoSig=()=>`${state.tab}|${M.jobOpen}|${JSON.stringify(state.docView)}`;
function mTodoShow(){
  const t=M.todo; if(!t)return false;
  if(!t.away&&t.sig!=null&&t.sig!==mTodoSig())t.away=true;
  if(t.away)return false;
  t.sig=mTodoSig(); return true;
}
function mTodoRet(){
  const t=M.todo; if(!t||!t.away)return false;
  t.away=false;t.sig=null;state.tab=t.back.tab;state.docView=t.back.docView;M.jobOpen=t.back.jobOpen;state.activeJob=t.back.activeJob;render();return true;
}
Object.assign(A,{
  mTodo:()=>{M.todo={f:'all',sig:null,away:false,back:{tab:state.tab,docView:state.docView,jobOpen:M.jobOpen,activeJob:state.activeJob}};M.sheet=null;M.scroll.todo=0;render()},
  mTodoBack:()=>{const t=M.todo;if(t&&t.boss){M.todo=t.prev;if(M.todo)M.todo.sig=null;if(t.wx)M.wx={}}else M.todo=null;render()},
  mTodoF:el=>{M.todo.f=el.dataset.k;M.todo.hl='';M.scroll.todo=0;M.scroll.boss=0;render()},
  mWx:()=>{if(!M.todo)A.mTodo();M.sheet=null;M.wx={};M.scroll.wx=0;render()},
  mWxBack:()=>{M.wx=null;render()},
  mWxHol:el=>{MWXH=el.dataset.v==='1';mPushInit();render()},
  mWxOpen:el=>{
    if(el.dataset.fut)return toast('这一条还没推。到时间还没处理才会推','',3000);
    if(el.dataset.to!=='me')return A.mBoss(el);
    const key=el.dataset.key; M.wx=null; if(!M.todo)A.mTodo(); Object.assign(M.todo,{f:'all',hl:'',hlDone:false});
    if(key){const x=mTodoAll().find(y=>y.key===key);
      if(x&&!x.mute)M.todo.hl=key;
      else toast(x?'这一条设了「今天不提醒」，在页面底部可以恢复':'这件事已经办了，提醒里没有这一条了','',4000)}
    render()},
  mTodoMute:el=>{MTD.mute[el.dataset.key]=1;render();toast('这一条今天不再提醒。事情没办的话，明天还会出现','',3500)},
  mTodoUnmute:()=>{MTD.mute={};render()},
  mTodoDo:el=>{
    const {go,id}=el.dataset, ds={dataset:{no:id,id}};
    if(go==='ext'){const a=state.activeJob;state.activeJob=id;A.lockExtend();state.activeJob=a;return render()}
    if(go==='ask')return A.mSheet({dataset:{k:'askExt',id}});
    if(go==='askoff')return A.mAskOff(el);
    if(go==='job'){state.tab='lock';return A.pickJob(ds)}
    if(go==='quote')return A.quoteView(ds);
    if(go==='qorder')return A.quoteOrder(ds);
    if(go==='doc')return A.viewDoc(ds);
    if(go==='copy'){const pk=mDocPacks(id)[0];return pk&&A.mPackCopy({dataset:{id:pk.no}})}
    if(go==='chkgo')return A.mChk(ds);
    if(go==='chk')return A.mChkOpen(ds);
    if(go==='wt'){A.mChkOpen(ds);return mChkRec(id)&&A.mSheet({dataset:{k:'chkWt',id}})}     /* 补录的带出上次填的 */
  },
});
mWrap('docBack',(o,el)=>{if(!(M.todo&&M.todo.away))return o(el);const d=drafting()&&state.cart.length;mTodoRet();if(d)toast('明细仍保留在暂存清单中，可稍后继续开单')});
mWrap('mJobBack',(o,el)=>{if(!mTodoRet())o(el)});
/* ---------- 请主管延期（业务员这一侧；主管那一侧在 m4f-boss.js） ---------- */
MS.askExt=s=>{
  const j=jobById(s.id); if(!j||jobPhase(j)==='ordered'||canExtend(j))return null;
  const ex=jobExpire(j), q=mAsk(j), ls=jobLocks(j).filter(l=>phase(l)!=='ordered'), w=ls.reduce((a,l)=>a+srcWt(l),0), rs=[...MBQR,'其他'], t=now(), da=mAskDepAt({t,ex}), aw=t<ex&&mBossAway(t);
  return {title:'请主管延期',body:`<div class="bsm"><b>${esc(cshort(j.customer))||'未指定客户'}<code>${j.no}</code></b>
      <p class="mu">${j.type==='激光'?'激光切割':j.type} · ${ls.length} ${srcU(ls[0])} ${f3(w)} 吨 · ${dtstr(ex)} 到期${ex<=now()?'（已到期）':`（${remainText(ex)}）`}</p>
      <p class="mu">${dtstr(jobLockedAt(j))} 锁的，到现在 ${mLockedH(j)} 小时。再延期就超过 ${LOCKMAXH} 小时，自己延不了。</p>
      ${q&&q.no?`<p>上一次${mByN(q.no.by)}没同意：${esc(mAskWhy(q.no))}</p>`:''}</div>
    <div class="sec"><b>为什么还要留着</b><span>必选</span></div>
    <div class="cwr">${rs.map(r=>`<button class="${s.reason===r?'on':''}" data-act="mAskR" data-v="${r}">${r}</button>`).join('')}</div>
    <input class="in" id="aqNote" autocomplete="off" placeholder="${s.reason==='其他'?'写一下原因':'备注（选填）'}" value="${esc(s.note||'')}">
    <div class="tip">${aw?`${MBOSS}不在（${mDateW(aw.back)} 回来），这次直接发给代批人${MDEP}，他当时会收到一条企业微信。他同意了就延期 24 小时，不同意会告诉你原因。他还没处理之前可以撤回。<br>没人处理锁卷就到期了的，货照样占着，并照常抄送给${MBOSS}。`:`发给${MBOSS}，他当时会收到一条企业微信。他同意了就延期 24 小时，不同意会告诉你原因。他还没处理之前可以撤回。<br>${ex<=t?`锁卷已经到期，申请写在他那边过期的那一条上；已经到期的不转给代批人。`:(da<=t?`离到期不到 ${MDEPL} 小时了：同时发给代批人${MDEP}，两个人谁批都行。<br>`:`他一直没处理的话，${mDayT(da)}（${da===t+MDEPH*H?`发出 ${MDEPH} 小时`:`离到期剩 ${MDEPL} 小时`}）转给代批人${MDEP}，两个人谁批都行。<br>`)+`没人处理锁卷就到期了的，货照样占着，并照常抄送给${MBOSS}。`}`}</div>`,
    foot:`<button class="btn" data-act="mClose">取消</button><button class="btn pri blk" data-act="mAskOk">发给${aw?MDEP:MBOSS}</button>`};
};
/* 发出一条申请：记下来，当时推给主管一条。t 只有目录里的演示会传（摆出「两小时前发的」） */
function mAskSend(j,reason,note,t=now()){
  const key='lock:'+j.id; mAskEnd(key,t);
  const q=MBQ[key]={t,reason,note,ex:jobExpire(j),no:null};
  if(mBossAway(t)&&t<q.ex){q.da=t;q.away=true;return q}                /* 主管不在：直接给代批人，不推主管 */
  MBP.push({t,to:MBOSS,key,title:`${j.salesman||MME}请你延期锁卷`,line:mAskLine({cust:j.customer,no:j.no,ex:q.ex,hrs:mLockedH(j,t),q},t)});
  return q;
}
window.addEventListener('input',e=>{const s=M.sheet;if(s&&(s.k==='askExt'&&e.target.id==='aqNote'||s.k==='bossAskNo'&&e.target.id==='bqNote'))s.note=e.target.value},true);
Object.assign(A,{
  mAskR:el=>{M.sheet.reason=el.dataset.v;mRenderSheet()},
  mAskOk:()=>{
    const s=M.sheet, j=jobById(s.id); if(!j)return A.mClose();
    if(!s.reason)return toast('选一个原因','warn');
    const note=(s.note||'').trim(); if(s.reason==='其他'&&!note)return toast('选了「其他」，写一下原因','warn');
    const q=mAskSend(j,s.reason,note), both=mAskDep(q,q.t);
    M.sheet=null;mPushSync();render();toast(q.away?`${MBOSS}不在，已直接发给代批人${MDEP}。他处理了会在企业微信里告诉你`:both?`已发给${MBOSS}。离到期不到 ${MDEPL} 小时，同时发给了代批人${MDEP}，处理了会在企业微信里告诉你`:`已发给${MBOSS}。他处理了会在企业微信里告诉你`,'ok',4000)},
  /* 撤回：主管那边不再显示。已经发出去的那条企业微信消息不变，他点开会看到「这件事已经办了」 */
  mAskOff:el=>{const key='lock:'+el.dataset.id, dp=mAskDep(MBQ[key]);mAskEnd(key);delete MBQ[key];M.sheet=null;render();toast(`已撤回，${MBOSS}${dp?`和${MDEP}`:''}那边不再显示这一条`,'',3500)},
});
