/* مهامي: الشاشات الرئيسية والتفاعل */
import * as C from './core.js';
import {sortT,DASH,dashCfg,noteCard,askChips} from './shared.js';
import {takeShared,followDialog,waitingOn,backupCard,backupLater,pushStart,pushSync} from './extra.js';
import {$,$$,esc,ic,nid,clone,S,ui,F,IO,L,DEF_L,saveUi,today,addD,addM,diffD,parseD,ymd,fW,fDM,fDMs,fFull,fTime,ago,tasksN,weekStart,
  projects,pname,pnums,people,person,allTasks,live,pidsOf,isMulti,isEach,isWork,isDone,isClosed,isOpen,doneIn,statusIn,inProject,isLate,pri,PRI,PRI_C,
  put,hardDrop,putMeta,edit,addLog,addPerson,setDone,setStatus,newTask,softDelete,restore,spawnNext,REP,repText,nextDue,TPL,pick,ST_KEYS,BOARD_ST,
  scopeText,scopeChip,dueLabel,parseQuick,resolveTag,norm,nd,initials,newNote,editN,allNotes,liveN,noteText,PSTAT,COLORS,openTasks,WDN} from './core.js';
import {store,connect,login,loadLocal} from './store.js';
import {UI,toast,modal,confirmBox,promptBox,popMenu,closeMenu,rowHtml,ringSvg,isPhone} from './ui.js';
import {calendarHtml,notesHtml,noteEditorHtml,bindNoteEditor,settingsHtml,bindSettings,familyHtml,openSearch,startReminders,projectDialog,importDialog,saveBackup,seed,welcomeHtml,loginHtml,syncDialog,noteToTasks,noteGuard,refreshNote} from './pages.js';

IO.render=()=>render();UI.render=()=>render();
let openId=null,openPid=null;

/* ---------- الشاشات ---------- */
const VIEWS={
  home:['نظرة عامة','grid'],today:['يومي','sun'],planned:['المجدولة','cal'],cal:['التقويم','cal'],all:['كل المهام','inbox'],notes:['الملاحظات','note'],
  company:[null,'co'],general:[null,'stack'],personal:[null,'user'],family:[null,'home'],
  done:['المنجزة','check'],review:['المراجعة الأسبوعية','chart'],archive:['الأرشيف','archive'],trash:['المحذوفات','trash'],settings:['الإعدادات','gear']};
const vName=k=>VIEWS[k]?.[0]||L(k);
function viewInfo(v){
  if(v.startsWith('p-')){const p=S.p[v.slice(2)];return p?{title:p.name,pid:p.id,board:true,tasks:true}:null}
  if(v.startsWith('n-')){const n=S.n[v.slice(2)];return n?{title:n.kind==='list'?'قائمة':'ملاحظة',note:n.id}:null}
  if(!VIEWS[v])return null;
  return{title:vName(v),board:['all','company','general','personal','today'].includes(v),tasks:['today','planned','all','company','general','personal','done','archive','trash'].includes(v)};
}

/* ---------- الفلترة والترتيب ---------- */
function match(t,pid){
  if(F.q){const q=norm(F.q);if(q&&!norm(t.title+' '+(t.notes||'')+' '+(t.steps||[]).map(s=>s.t).join(' ')+' '+(t.waitFor||'')).includes(q))return false}
  if(F.pri&&pri(t)<F.pri)return false;
  if(F.pid&&!(F.pid==='company'?t.scope==='company':inProject(t,F.pid)))return false;
  if(F.per){const p=person(F.per);if(!(t.owner===F.per||(t.ppl||[]).includes(F.per)||(t.appr||[]).some(a=>a.id===F.per)||(p&&t.waitFor&&norm(t.waitFor)===norm(p.name))))return false}
  if(F.st!=='all'&&statusIn(t,pid)!==F.st)return false;
  if(F.due!=='all'){const T=today();
    if(F.due==='none'&&t.due)return false;
    if(F.due==='late'&&!(t.due&&t.due<T))return false;
    if(F.due==='today'&&t.due!==T)return false;
    if(F.due==='week'&&!(t.due&&t.due>=T&&t.due<=addD(T,7)))return false;
    if(F.due==='month'&&!(t.due&&t.due>=T&&t.due<=addD(T,31)))return false}
  return true;
}
const fActive=()=>!!(F.q||F.due!=='all'||F.pri||F.st!=='all'||F.per||F.pid);
function counts(){
  const T=today();let late=0,tod=0,wait=0,open=0,hi=0;
  for(const t of openTasks()){if(t.scope==='family')continue;open++;if(t.due&&t.due<T)late++;else if(t.due===T)tod++;if(t.status==='waiting')wait++;if(pri(t)>=3)hi++}
  return{late,tod,wait,open,hi};
}

/* ---------- أقسام كل شاشة ---------- */
function sectionsFor(v){
  const T=today(),A=allTasks().filter(live);const open=A.filter(t=>!isClosed(t));
  if(v==='today'){
    const used=new Set();const pick2=f=>{const r=open.filter(t=>!used.has(t.id)&&f(t));r.forEach(t=>used.add(t.id));return r};
    const late=pick2(t=>t.due&&t.due<T),tod=pick2(t=>t.due===T),doing=pick2(t=>t.status==='doing'),wait=pick2(t=>t.status==='waiting'&&t.scope!=='family');
    const doneToday=A.filter(t=>isDone(t)&&t.doneAt&&ymd(new Date(t.doneAt))===T);
    return{secs:[{k:'late',h:'متأخرة',hot:1,ts:late},{k:'tod',h:'مستحقة اليوم',ts:tod},{k:'doing',h:L('doing'),ts:doing},{k:'wait',h:L('waiting'),ts:wait}],done:doneToday,doneH:'أُنجزت اليوم'};
  }
  if(v==='planned'){
    const by={};for(const t of open){if(!t.due)continue;const k=t.due<T?'late':t.due;(by[k]=by[k]||[]).push(t)}
    const keys=Object.keys(by).filter(k=>k!=='late').sort();
    const secs=[];if(by.late)secs.push({k:'late',h:'متأخرة',hot:1,ts:by.late,nodrag:1});
    for(const k of keys){const n=diffD(k,T);secs.push({k,h:n===0?'اليوم':n===1?'غداً':fFull.format(parseD(k)),ts:by[k],nodrag:1})}
    return{secs,sortDue:1};
  }
  if(v==='all'){
    const W=open.filter(isWork);
    const secs=[{k:'co',h:L('company'),ts:W.filter(t=>t.scope==='company')},{k:'gen',h:'مهام لعدة مشاريع',ts:W.filter(t=>isMulti(t))}];
    for(const p of projects())secs.push({k:'p'+p.id,h:p.name,dot:p.color,pid:p.id,ts:W.filter(t=>!isMulti(t)&&t.scope==='some'&&pidsOf(t)[0]===p.id)});
    secs.push({k:'orph',h:'بلا مشروع محدد',ts:W.filter(t=>t.scope==='some'&&(!pidsOf(t).length||pidsOf(t).length===1&&S.p[pidsOf(t)[0]]?.archived))});
    secs.push({k:'me',h:L('personal'),ts:open.filter(t=>t.scope==='personal')});
    secs.push({k:'fam',h:L('family'),ts:open.filter(t=>t.scope==='family')});
    return{secs,done:A.filter(isDone)};
  }
  if(v==='done'){
    const D=A.filter(isClosed).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));const day=t=>t.doneAt?ymd(new Date(t.doneAt)):'';
    const g=[['tod','اليوم',t=>day(t)===T],['yes','أمس',t=>day(t)===addD(T,-1)],['wk','خلال الأسبوع',t=>day(t)>=addD(T,-7)],['mo','خلال الشهر',t=>day(t)>=addD(T,-30)],['old','أقدم',()=>true]];
    const used=new Set();return{secs:g.map(([k,h,f])=>{const ts=D.filter(t=>!used.has(t.id)&&f(t));ts.forEach(t=>used.add(t.id));return{k,h,ts,nodrag:1,keep:1}})};
  }
  if(v==='archive')return{secs:[{k:'ar',h:'المهام المؤرشفة',ts:allTasks().filter(t=>t.archived&&!t.deleted),nodrag:1}]};
  if(v==='trash')return{secs:[{k:'tr',h:'تُحذف نهائياً بعد ٣٠ يوماً',ts:allTasks().filter(t=>t.deleted).sort((a,b)=>b.deleted-a.deleted),nodrag:1,keep:1}]};
  if(v==='company')return{secs:[{k:'co',h:L('company'),ts:open.filter(t=>t.scope==='company')}],done:A.filter(t=>t.scope==='company'&&isClosed(t))};
  if(v==='personal')return{secs:[{k:'me',h:L('personal'),ts:open.filter(t=>t.scope==='personal')}],done:A.filter(t=>t.scope==='personal'&&isClosed(t))};
  if(v==='general'){const g=A.filter(isMulti);return{secs:[{k:'ga',h:'لكل المشاريع',ts:g.filter(t=>t.scope==='all'&&!isClosed(t))},{k:'gs',h:'لمشاريع محددة',ts:g.filter(t=>t.scope==='some'&&!isClosed(t))}],done:g.filter(isClosed)}}
  if(v.startsWith('p-')){const pid=v.slice(2);const mine=A.filter(t=>inProject(t,pid));
    const own=mine.filter(t=>!isMulti(t)&&!doneIn(t,pid)&&t.status!=='cancelled');
    const secNames=[...new Set(own.map(t=>t.sec||''))].sort((a,b)=>a===''?-1:b===''?1:a.localeCompare(b,'ar'));
    const secs=secNames.map(s=>({k:'own'+s,h:s||'مهام المشروع',ts:own.filter(t=>(t.sec||'')===s)}));
    if(!secs.length)secs.push({k:'own',h:'مهام المشروع',ts:[]});
    secs.push({k:'shared',h:'مهام عامة تشمل هذا المشروع',ts:mine.filter(t=>isMulti(t)&&!doneIn(t,pid)&&t.status!=='cancelled')});
    return{pid,secs,done:mine.filter(t=>doneIn(t,pid)||t.status==='cancelled')}}
  return{secs:[]};
}

/* ---------- الرسم الرئيسي ---------- */
let lastV='';
export function render(){pushSync();
  if(drag&&drag.moved)return;
  if(noteBusy())return;
  let info=viewInfo(ui.view);if(!info){ui.view='home';info=viewInfo('home')}
  const v=ui.view;
  document.documentElement.dataset.theme=ui.theme==='auto'?'':ui.theme;
  $('#app').classList.toggle('noside',!!ui.sideHidden&&!isPhone());
  renderSide();renderSync();
  if(store.mode==='signedout'){
    $('#vTitle').textContent='مهامي';$('#vSub').innerHTML='';$('#tools').hidden=true;$('#tact').innerHTML='';$('#content').innerHTML=loginHtml();$('#bnav').innerHTML='';$('#side').hidden=true;$('#deskMenu').hidden=true;$('#top .mb').hidden=true;return}
  $('#side').hidden=false;$('#deskMenu').hidden=isPhone();$('#top .mb').hidden=false;
  const empty=!S.meta.started&&!Object.keys(S.t).length&&!Object.keys(S.p).length&&!Object.keys(S.n).length;
  const loading=empty&&(!store.resolved||(store.mode==='db'&&!store.ready));
  $('#vTitle').textContent=info.title;
  $('#vSub').innerHTML=subHtml(v,info);
  $('#tact').innerHTML=actionsHtml(v,info);
  const showQa=!loading&&!empty&&!['review','settings','trash','archive'].includes(v)&&!v.startsWith('n-');
  $('#tools').hidden=!showQa&&!(info.tasks&&!empty);
  $('#qa').hidden=!showQa;$('#main').classList.toggle('noqa',!showQa);
  if(v!==lastV){ui.qaMode=v==='notes'?'note':'task';if(v==='settings'&&!ui.setKeep)ui.setOpen=false;ui.setKeep=false;lastV=v}
  renderQaMode();
  $('#filters').hidden=!(info.tasks&&!['trash','archive'].includes(v)&&!(v.startsWith('p-')&&(ui.ptab[v.slice(2)]||'tasks')!=='tasks'));
  if(!$('#filters').hidden)renderFilters(v);
  $('#phead').textContent=L('projects');
  const el=$('#content');
  if(loading)el.innerHTML=`<div class="empty">${store.stale?'تعذر الوصول إلى حسابك الآن. تأكد من الاتصال ثم أعد فتح الصفحة.':'جارٍ تحميل بياناتك…'}</div>`;
  else if(empty&&v!=='settings')el.innerHTML=welcomeHtml();
  else if(v==='home')el.innerHTML=homeHtml();
  else if(v==='review')el.innerHTML=reviewHtml();
  else if(v==='cal')el.innerHTML=calendarHtml();
  else if(v==='notes')el.innerHTML=notesHtml();
  else if(v==='family')el.innerHTML=familyHtml();
  else if(v==='settings'){el.innerHTML=settingsHtml();bindSettings(el)}
  else if(v.startsWith('n-')){const ex=el.querySelector('.ned');
    if(ex&&ex.dataset.nid===info.note&&ex.dataset.kind!=='list'&&!UI.forceNote)refreshNote(info.note);
    else{UI.forceNote=false;el.innerHTML=noteEditorHtml(S.n[info.note]);bindNoteEditor(el,info.note)}}
  else if(v.startsWith('p-'))el.innerHTML=projectHtml(info.pid);
  else{const lay=info.board?(ui.layout[v]||'list'):'list';el.innerHTML=lay==='board'?boardHtml(v,info.pid):listHtml(v)}
  {const nav=v.startsWith('p-')?el.querySelector(':scope > nav.tabs'):null;if(nav)$('#vtabs').replaceChildren(nav);else $('#vtabs').innerHTML=groupTabs(v)}
  renderBnav();renderSelbar();
  if(openId&&!S.t[openId])closeDetail();
  else if(openId&&!$('#detail')?.contains(document.activeElement))renderDetail();
}
/* شاشات متقاربة تُعرض كتبويبات لشاشة واحدة: المهام (كل/الشركة/العامة) والتقويم (التقويم/المجدولة).
   تبقى روابط كل شاشة كما هي، والتبويب يوضّح الفرق بين النطاقات */
const GROUPS=[['all','company','general'],['cal','planned']];
const groupOf=v=>GROUPS.find(g=>g.includes(v));
function groupTabs(v){
  const g=groupOf(v);if(!g)return '';const A=openTasks();
  const n={all:counts().open,company:A.filter(t=>t.scope==='company').length,general:A.filter(isMulti).length,planned:A.filter(t=>t.due&&t.scope!=='family').length};
  const nm={cal:'التقويم',planned:'المجدولة',all:'كل المهام'};
  const hint={all:'كل المهام المفتوحة في الشركة والمشاريع وحياتك الشخصية والعائلة.',
    company:'مهام العمل التي لا تتبع مشروعاً بعينه، مثل الإدارة والاجتماعات العامة.',
    general:'مهام تخص عدة مشاريع أو «'+L('all')+'» معاً، وتُنجز لكل مشروع على حدة أو مرة واحدة للجميع.',
    planned:'كل المهام التي لها تاريخ، مرتبة حسب الموعد.'}[v];
  return `<nav class="tabs gtabs" aria-label="${g[0]==='all'?'شاشات المهام':'التقويم والمجدولة'}">${g.map(k=>`<a href="#${k}" class="${k===v?'on':''}" ${k===v?'aria-current="page"':''}>${esc(nm[k]||L(k))}${n[k]?` <span class="tn">${n[k]}</span>`:''}</a>`).join('')}</nav>${hint?`<p class="note ghint">${esc(hint)}</p>`:''}`;
}
function subHtml(v,info){
  const c=counts(),s=[];
  if(v==='today'){if(c.late)s.push(`<span class="hot"><b>${c.late}</b> متأخرة</span>`);s.push(`<span><b>${c.tod}</b> مستحقة اليوم</span>`)}
  else if(v==='planned'){s.push(`<span><b>${openTasks().filter(t=>t.due&&t.scope!=='family').length}</b> مجدولة</span>`)}
  else if(v==='all'){s.push(`<span><b>${c.open}</b> مفتوحة</span>`);if(c.late)s.push(`<span class="hot"><b>${c.late}</b> متأخرة</span>`)}
  else if(v==='done'){const A=allTasks().filter(t=>live(t)&&isDone(t));const w=A.filter(t=>(t.doneAt||0)>=Date.now()-7*864e5).length;s.push(`<span><b>${w}</b> خلال ٧ أيام</span>`,`<span><b>${A.length}</b> إجمالاً</span>`)}
  else if(info.pid){const p=S.p[info.pid];const A=allTasks().filter(t=>live(t)&&inProject(t,info.pid));const o=A.filter(t=>!doneIn(t,info.pid)&&t.status!=='cancelled');const late=o.filter(t=>t.due&&t.due<today()).length;
    if(p.status)s.push(`<span>${esc(PSTAT[p.status])}</span>`);s.push(`<span><b>${o.length}</b> مفتوحة</span>`);if(late)s.push(`<span class="hot"><b>${late}</b> متأخرة</span>`)}
  else if(['company','general','personal'].includes(v)){const {secs}=sectionsFor(v);const n=secs.reduce((a,x)=>a+x.ts.length,0);const late=secs.reduce((a,x)=>a+x.ts.filter(isLate).length,0);s.push(`<span><b>${n}</b> مفتوحة</span>`);if(late)s.push(`<span class="hot"><b>${late}</b> متأخرة</span>`)}
  else if(v==='notes'){s.push(`<span><b>${allNotes().filter(liveN).length}</b> ملاحظة</span>`)}
  return s.join('');
}
function actionsHtml(v,info){
  const a=[];
  if(info.board&&!(v.startsWith('p-')&&(ui.ptab[info.pid]||'tasks')!=='tasks')){const lay=ui.layout[v]||'list';a.push(`<div class="seg hide-m-x"><button data-act="layout" data-v="list" class="${lay==='list'?'on':''}" aria-label="قائمة" title="قائمة">${ic('list')}</button><button data-act="layout" data-v="board" class="${lay==='board'?'on':''}" aria-label="لوحة" title="لوحة">${ic('board')}</button></div>`)}
  if(info.tasks&&!['trash','archive','done'].includes(v))a.push(`<button class="icb ${UI.sel?'on':''}" data-act="selmode" aria-label="تحديد متعدد" title="تحديد متعدد">${ic('select')}</button>`);
  if(info.pid||['company','general','personal'].includes(v))a.push(`<button class="icb" data-act="editproj" aria-label="${info.pid?'تعديل المشروع':'تعديل الاسم'}" title="${info.pid?'تعديل المشروع':'تعديل الاسم'}">${ic('edit')}</button>`);
  if(v==='home')a.push(`<button class="icb" data-act="dashcfg" aria-label="تخصيص نظرة عامة" title="تخصيص الأقسام">${ic('sliders')}</button>`);
  a.push(`<button class="icb" data-act="search" aria-label="بحث شامل" title="بحث شامل (Ctrl+K)">${ic('search')}</button>`);
  return a.join('');
}
function renderFilters(v){
  const ppl=people(),nums=pnums();
  const o=(val,cur,txt)=>`<option value="${esc(val)}" ${String(cur)===String(val)?'selected':''}>${esc(txt)}</option>`;
  const saved=S.meta.filters||[];
  const nAct=[F.due!=='all',!!F.pri,F.st!=='all',!!F.pid,!!F.per].filter(Boolean).length;const open=ui.fOpen;
  const html=`<label class="search"><svg class="i"><use href="#i-search"/></svg><input id="fq" type="search" placeholder="بحث في المهام" value="${esc(F.q)}"></label>
<button class="fsel fbtn ${nAct?'on':''} ${open?'open':''}" data-act="ftoggle" aria-expanded="${open?'true':'false'}">${ic('filter')}فلترة${nAct?` <b class="fn">${nAct}</b>`:''}</button>
${fActive()?`<button class="fsel fbtn fclear" data-act="fclear" aria-label="مسح الفلاتر">${ic('x')}<span>مسح</span></button>`:''}
${open?`<div class="fpanel"><select class="fsel ${F.due!=='all'?'on':''}" id="fdue" aria-label="التاريخ">${o('all',F.due,'كل المواعيد')}${o('late',F.due,'المتأخرة')}${o('today',F.due,'اليوم')}${o('week',F.due,'خلال ٧ أيام')}${o('month',F.due,'خلال شهر')}${o('none',F.due,'بلا موعد')}</select>
<select class="fsel ${F.pri?'on':''}" id="fpri" aria-label="الأولوية">${o(0,F.pri,'كل الأولويات')}${o(4,F.pri,PRI(4)+' فقط')}${o(3,F.pri,PRI(3)+' فأعلى')}${o(2,F.pri,PRI(2)+' فأعلى')}</select>
<select class="fsel ${F.st!=='all'?'on':''}" id="fst" aria-label="الحالة">${o('all',F.st,'كل الحالات')}${ST_KEYS.filter(k=>v==='done'||!['done','cancelled'].includes(k)).map(k=>o(k,F.st,L(k))).join('')}</select>
${!v.startsWith('p-')&&!['company','personal'].includes(v)&&projects().length?`<select class="fsel ${F.pid?'on':''}" id="fpid" aria-label="المشروع">${o('',F.pid,'كل المشاريع')}${o('company',F.pid,L('company'))}${projects().map(p=>o(p.id,F.pid,nums[p.id]+'. '+p.name)).join('')}</select>`:''}
${ppl.length?`<select class="fsel ${F.per?'on':''}" id="fper" aria-label="الشخص">${o('',F.per,'كل الأشخاص')}${ppl.map(p=>o(p.id,F.per,p.name)).join('')}</select>`:''}
<select class="fsel" id="fsort" aria-label="الترتيب">${o('manual',ui.sort,'ترتيبي اليدوي')}${o('due',ui.sort,'حسب الاستحقاق')}${o('pri',ui.sort,'حسب الأولوية')}${o('new',ui.sort,'الأحدث إنشاءً')}</select>
<button class="fsel fbtn" data-act="savedf" aria-label="الفلاتر المحفوظة">${ic('tag')}محفوظة${saved.length?' ('+saved.length+')':''}</button></div>`:''}`;
  const box=$('#filters');const focused=document.activeElement?.id==='fq';const pos=focused?document.activeElement.selectionStart:0;
  box.innerHTML=html;if(focused){const i=$('#fq');i.focus();i.setSelectionRange(pos,pos)}
}

/* ---------- القوائم ---------- */
function emptyMsg(v){
  return{today:'لا شيء متأخر أو مستحق اليوم. يوم هادئ.',planned:'لا توجد مهام لها موعد.',done:'لا توجد مهام منجزة بعد.',all:'لا توجد مهام مفتوحة.',archive:'الأرشيف فارغ.',trash:'سلة المحذوفات فارغة.'}[v]||'لا توجد مهام هنا.';
}
/* حد الصفوف المعروضة أولاً في الشاشة كلها (موزعة على الأقسام)، والباقي عند الطلب */
const PAGE=100,BUDGET=150,moreRows={};
function listHtml(v){
  const {secs,done,doneH,pid}=sectionsFor(v);let h='',total=0,budget=BUDGET;
  const hideEmpty=['today','all','planned','done','general'].includes(v)||v.startsWith('p-');
  for(const s of secs){
    let ts=s.ts.filter(t=>match(t,pid||s.pid));if(!ts.length&&(hideEmpty&&!(s.k==='own'&&!secs.slice(1).some(x=>x.ts.length))))continue;
    if(!s.keep)ts=sortT(ts);total+=ts.length;
    const nod=s.nodrag||ui.sort!=='manual'||v==='trash'||v==='archive';
    /* عرض تدريجي: أول ١٠٠ صف في كل قسم، والباقي بزر «عرض المزيد» حتى لا يبطؤ الجوال مع آلاف المهام */
    const mk=v+'|'+s.k,lim=moreRows[mk]||(budget>0?Math.min(PAGE,Math.max(budget,10)):5),shown=ts.length>lim?ts.slice(0,lim):ts;budget-=shown.length;
    h+=`<div class="sec"><h2 class="${s.hot?'hot':''}">${s.dot?`<span class="dot" style="background:${esc(s.dot)}"></span>`:''}${esc(s.h)} <span class="c">${ts.length}</span></h2>${ts.length?`<div class="list" data-drop="${esc(s.k)}"${nod||shown!==ts?' data-nodrag="1"':''}>${shown.map(t=>rowHtml(t,pid||s.pid,{nodrag:nod||shown!==ts})).join('')}</div>${shown!==ts?`<button class="morebtn" data-act="morerows" data-v="${esc(mk)}">${ic('chev')}عرض ${Math.min(PAGE*2,ts.length-lim)} أخرى من ${ts.length-lim} متبقية</button>`:''}`:`<div class="list"><div class="empty">لا توجد مهام هنا. أضف من الشريط${isPhone()?' بالأسفل':' بالأعلى'}.</div></div>`}</div>`;
  }
  const dn=v==='trash'?allNotes().filter(n=>n.deleted).sort((a,b)=>b.deleted-a.deleted):[];
  if(dn.length){if(!total)h='';total+=dn.length;h+=`<div class="sec"><h2>الملاحظات والقوائم <span class="c">${dn.length}</span></h2><div class="plist" style="max-height:none">${dn.map(n=>`<div class="prow" data-nid="${esc(n.id)}">${ic(n.kind==='list'?'cl':'note')}<span style="flex:1;min-width:0">${esc(n.title||noteText(n).trim().slice(0,60)||'بلا عنوان')}</span><button class="btn sm" data-act="nrestore">استعادة</button><button class="icb" data-act="npurge" aria-label="حذف نهائي">${ic('trash')}</button></div>`).join('')}</div></div>`}
  if(!total&&(hideEmpty||v==='trash'||v==='archive'))h=`<div class="empty">${ic(v==='trash'?'trash':v==='done'?'check':v==='archive'?'archive':'sun')}${fActive()?'لا توجد نتائج مطابقة للفلاتر.':emptyMsg(v)}</div>`;
  if(v==='trash'&&total)h=`<div class="btns" style="margin-top:10px"><button class="btn sm del" data-act="emptytrash">${ic('trash')}تفريغ المحذوفات</button></div>`+h;
  if(v==='done'){const old=allTasks().filter(t=>live(t)&&isClosed(t)&&(t.doneAt||0)<Date.now()-90*864e5).length;if(old)h+=`<div class="sec"><button class="btn sm" data-act="archold">${ic('archive')}أرشفة المنجزة الأقدم من ٩٠ يوماً (${old})</button></div>`}
  if(done&&done.length){const sd=ui.showDone[v];const ds=done.filter(t=>match(t,pid)).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));
    if(ds.length)h+=`<div class="sec"><button class="morebtn" data-act="showdone">${ic(sd?'chev':'check')}${esc(doneH||'المنجزة')} (${ds.length})</button>${sd&&ds.length?`<div class="list" data-nodrag="1">${ds.slice(0,80).map(t=>rowHtml(t,pid,{nodrag:1})).join('')}</div>`:''}</div>`}
  return h;
}
function boardHtml(v,pid){
  const {secs}=sectionsFor(v);const seen=new Set();let pool=[];
  for(const s of secs)for(const t of s.ts)if(!seen.has(t.id)){seen.add(t.id);pool.push(t)}
  const A=allTasks().filter(live);
  const doneToo=v.startsWith('p-')?A.filter(t=>inProject(t,pid)&&doneIn(t,pid)):v==='company'?A.filter(t=>t.scope==='company'&&isDone(t)):v==='personal'?A.filter(t=>t.scope==='personal'&&isDone(t)):v==='general'?A.filter(t=>isMulti(t)&&isDone(t)):v==='today'?A.filter(t=>isDone(t)&&t.doneAt&&ymd(new Date(t.doneAt))===today()):A.filter(isDone);
  pool=pool.concat(doneToo.filter(t=>!seen.has(t.id)).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0)).slice(0,30));
  pool=pool.filter(t=>match(t,pid));
  const sts=[...BOARD_ST];if(pool.some(t=>statusIn(t,pid)==='postponed'))sts.splice(3,0,'postponed');
  const col={new:'var(--mut)',doing:'var(--acc)',waiting:'var(--warn)',postponed:'var(--vio)',done:'var(--ok)'};
  return `<div class="board">${sts.map(st=>{const ts=sortT(pool.filter(t=>statusIn(t,pid)===st));
    return `<div class="col"><h3><i style="background:${col[st]}"></i>${esc(L(st))}<span class="c">${ts.length}</span></h3><div class="cards" data-col="${st}">${ts.map(t=>rowHtml(t,pid,{card:1,boardSt:1})).join('')}</div></div>`}).join('')}</div>`;
}

/* ---------- نظرة عامة ---------- */
function homeHtml(){
  const T=today(),O=openTasks(),c=counts();
  const apptN=O.filter(t=>t.due&&t.due>=T&&t.due<=addD(T,7)&&(t.type==='appt'||t.time)).length;
  const wk=Date.now()-7*864e5;const doneW=allTasks().filter(t=>live(t)&&isDone(t)&&(t.doneAt||0)>=wk).length;
  const h=new Date().getHours();const hi=h<12?'صباح الخير':h<18?'مساء الخير':'مساء النور';
  const nm=(S.meta?.nick||'').trim()||(store.user?.displayName||'').split(' ')[0];
  const list=(ts,max=6,o={})=>ts.length?`<div>${ts.slice(0,max).map(t=>rowHtml(t,null,{nodrag:1,...o})).join('')}</div>${ts.length>max?`<div class="empty" style="padding:8px 14px">و${tasksN(ts.length-max)} أخرى</div>`:''}`:`<div class="empty">${o.e||'لا شيء هنا.'}</div>`;
  const byDue=a=>a.sort((x,y)=>(x.due+(x.time||'99')).localeCompare(y.due+(y.time||'99')));
  const P={
    today:()=>({h:'مهام اليوم',i:'sun',to:'today',b:list(sortT(O.filter(t=>t.due===T||t.status==='doing'&&!(t.due&&t.due<T)).filter(t=>t.scope!=='family')),7,{e:'لا مهام مستحقة اليوم.'})}),
    late:()=>{const l=byDue(O.filter(t=>t.due&&t.due<T));return{h:'المتأخرة',i:'clock',to:'today',hot:l.length,b:list(l,6,{e:'لا توجد مهام متأخرة. ممتاز.'})}},
    high:()=>({h:'أولوية عالية لاحقاً',i:'flag',to:'all',b:list(byDue(O.filter(t=>pri(t)>=3&&!(t.due&&t.due<=T))).sort((a,b)=>pri(b)-pri(a)),6,{e:'لا مهام عالية الأولوية بعد اليوم.'})}),
    next:()=>({h:'القادمة خلال ٧ أيام',i:'cal',to:'planned',b:list(byDue(O.filter(t=>t.due&&t.due>T&&t.due<=addD(T,7))),6,{e:'لا شيء في الأيام القادمة.'})}),
    wait:()=>({h:'بانتظار الآخرين',i:'wait',to:'all',b:list(O.filter(t=>t.status==='waiting'||(t.appr||[]).some(a=>!a.ok&&person(a.id))),6,{e:'لا شيء بانتظار أحد.'})+(waitingOn().length?`<div class="pfoot"><button class="btn sm" data-act="follow">${ic('send')}رسالة متابعة</button></div>`:'')}),
    appt:()=>({h:'مواعيد قريبة',i:'clock',to:'cal',b:list(byDue(O.filter(t=>t.due&&t.due>T&&t.due<=addD(T,14)&&(t.type==='appt'||t.time))),5,{e:'لا مواعيد بعد اليوم خلال أسبوعين.'})}),
    family:()=>{const f=O.filter(t=>t.scope==='family');const lists=allNotes().filter(n=>liveN(n)&&n.scope==='family'&&n.kind==='list');const left=lists.reduce((a,n)=>a+(n.items||[]).filter(i=>!i.d).length,0);
      return{h:L('family'),i:'home',to:'family',b:list(byDue(f.filter(t=>t.due)).concat(f.filter(t=>!t.due)),4,{e:'لا مهام عائلية مفتوحة.'})+(lists.length?`<div class="empty" style="padding:8px 14px">${ic('cart')} ${left} عنصر في قوائم التسوق</div>`:'')}},
    projects:()=>{const nums=pnums();const all=projects();
      /* المشاريع النشطة (أو قيد التخطيط) مرتبة: الأكثر تأخراً ثم الأكثر متبقياً */
      const st=all.filter(p=>!['done','hold'].includes(p.status||'active')).map(p=>{const A=allTasks().filter(t=>live(t)&&inProject(t,p.id)&&t.status!=='cancelled');const d=A.filter(t=>doneIn(t,p.id)).length;const l=A.filter(t=>!doneIn(t,p.id)&&t.due&&t.due<T).length;return{p,n:A.length,d,l,left:A.length-d}}).sort((a,b)=>b.l-a.l||b.left-a.left);
      const other=all.length-st.length;
      return{h:'المشاريع النشطة',i:'folder',to:'all',hot:st.some(x=>x.l),b:st.length?`<div class="prj">${st.slice(0,8).map(({p,n,d,l,left})=>
      `<a href="#p-${esc(p.id)}"><span class="dot" style="background:${esc(p.color)}"></span><span>${esc(p.name)} <small>#${nums[p.id]}</small></span><small>${l?`<b style="color:var(--bad)">${l} متأخرة</b> · `:''}${left} متبقية${n?' · '+Math.round(d/n*100)+'٪':''}</small><div class="bar"><i style="width:${n?d/n*100:0}%"></i></div></a>`).join('')}</div>${st.length>8||other?`<div class="empty" style="padding:8px 14px">${st.length>8?'و'+(st.length-8)+' مشروع آخر. ':''}${other?other+' مشروع متوقف أو مكتمل.':''}</div>`:''}`:all.length?'<div class="empty">لا مشاريع نشطة الآن.</div>':`<div class="empty">لا مشاريع بعد. <button class="btn sm" data-act="newproj">مشروع جديد</button></div>`}},
    notes:()=>{const ns=allNotes().filter(liveN).sort((a,b)=>(b.pinned-a.pinned)||(b.updatedAt||0)-(a.updatedAt||0)).slice(0,4);return{h:'آخر الملاحظات',i:'note',to:'notes',b:ns.length?`<div class="mini-n">${ns.map(n=>`<button data-act="opennote" data-id="${esc(n.id)}"><b>${n.pinned?'📌 ':''}${esc(n.title||'بلا عنوان')}</b><span>${esc(noteText({html:n.html,items:n.items}).trim().slice(0,120)||'—')}</span></button>`).join('')}</div>`:`<div class="empty">لا ملاحظات بعد. بدّل الشريط إلى «ملاحظة» لتسجيل فكرة.</div>`}}
  };
  const cfg=dashCfg();
  const panels=cfg.order.filter(k=>!cfg.hidden.includes(k)).map(k=>{const x=P[k]();return `<section class="panel ${x.hot?'hot':''}" data-dash="${k}"><header><h3>${ic(x.i)}${esc(x.h)}</h3><a href="#${x.to}">عرض الكل</a></header>${x.b}</section>`}).join('');
  return `<div class="greet"><h2>${hi}${nm?' يا '+esc(nm):''}</h2><span class="mut small">${esc(fFull.format(new Date()))}</span></div>
<div class="kpis"><a class="kpi ${c.late?'hot':''}" href="#today"><b>${c.late}</b><span>متأخرة</span></a><a class="kpi" href="#today"><b>${c.tod}</b><span>مستحقة اليوم</span></a><a class="kpi warn" href="#all" data-act="kpiwait"><b>${c.wait}</b><span>${esc(L('waiting'))}</span></a><a class="kpi" href="#cal"><b>${apptN}</b><span>مواعيد خلال ٧ أيام</span></a></div>
<a class="kmini" href="#review">${ic('check')}<span>${doneW?`أنجزت ${esc(tasksN(doneW))} هذا الأسبوع`:'لم تُنجز مهام هذا الأسبوع بعد'}</span><span class="mut">المراجعة الأسبوعية ‹</span></a>
${backupCard()}<div class="dash">${panels||'<div class="empty">كل الأقسام مخفية. اضغط زر التخصيص بالأعلى.</div>'}</div>`;
}

/* حفظ حالة أقسام التفاصيل (مفتوحة/مطوية) */
document.addEventListener('toggle',e=>{const d=e.target;if(d.matches?.('details.dsec')){ui.dOpen={...(ui.dOpen||{}),[d.dataset.ds]:d.open};saveUi()}},true);

/* ---------- صفحة المشروع ---------- */
function projectHtml(pid){
  const p=S.p[pid],tab=ui.ptab[pid]||'tasks',T=today();
  const tabs=[['tasks','المهام'],['sum','الملخص'],['notes','الملاحظات'],['appts','المواعيد'],['act','النشاط']];
  const head=`<nav class="tabs" role="tablist">${tabs.map(([k,x])=>`<button role="tab" data-act="ptab" data-v="${k}" class="${tab===k?'on':''}">${x}</button>`).join('')}</nav>`;
  const A=allTasks().filter(t=>live(t)&&inProject(t,pid));
  if(tab==='tasks'){const lay=ui.layout[ui.view]||'list';return head+(lay==='board'?boardHtml(ui.view,pid):listHtml(ui.view))}
  if(tab==='sum'){
    const d=A.filter(t=>doneIn(t,pid)).length,n=A.filter(t=>t.status!=='cancelled').length,o=A.filter(t=>!doneIn(t,pid)&&t.status!=='cancelled'),late=o.filter(t=>t.due&&t.due<T);
    const ns=allNotes().filter(x=>liveN(x)&&x.scope==='some'&&(x.pids||[]).includes(pid)).length;
    return head+`<div class="psum"><div class="card-b"><div class="btns" style="justify-content:space-between"><span class="badge ${esc(p.status||'active')}">${esc(PSTAT[p.status||'active'])}</span><button class="btn sm" data-act="editproj">${ic('edit')}تعديل</button></div>
<p style="white-space:pre-line;margin:12px 0">${p.desc?esc(p.desc):'<span class="mut">لا يوجد وصف. أضف وصفاً من زر التعديل.</span>'}</p>
<dl class="facts"><dt>رقم المشروع</dt><dd>#${pnums()[pid]}</dd><dt>البداية</dt><dd>${p.start?fDM.format(parseD(p.start)):'—'}</dd><dt>النهاية</dt><dd>${p.end?fDM.format(parseD(p.end))+(p.end<T&&p.status!=='done'?' <b style="color:var(--bad)">تجاوز الموعد</b>':' (بعد '+diffD(p.end,T)+' يوم)'):'—'}</dd></dl></div>
<div class="card-b"><div class="lb">نسبة الإنجاز</div><div style="font-size:32px;font-weight:700">${n?Math.round(d/n*100):0}%</div><div class="bar" style="margin:6px 0 14px"><i style="width:${n?d/n*100:0}%"></i></div>
<dl class="facts"><dt>مفتوحة</dt><dd>${o.length}</dd><dt>منجزة</dt><dd>${d}</dd><dt>متأخرة</dt><dd style="color:${late.length?'var(--bad)':'inherit'}">${late.length}</dd><dt>الملاحظات</dt><dd>${ns}</dd></dl></div></div>
${late.length?`<div class="sec"><h2 class="hot">المتأخرة <span class="c">${late.length}</span></h2><div class="list" data-nodrag="1">${late.map(t=>rowHtml(t,pid,{nodrag:1})).join('')}</div></div>`:''}`;
  }
  if(tab==='notes'){const ns=allNotes().filter(x=>liveN(x)&&x.scope==='some'&&(x.pids||[]).includes(pid)).sort((a,b)=>(b.pinned-a.pinned)||(b.updatedAt||0)-(a.updatedAt||0));
    return head+`<div class="btns" style="margin-top:12px"><button class="btn sm" data-act="newnote" data-scope="some" data-pid="${esc(pid)}">${ic('plus')}ملاحظة للمشروع</button></div>`+(ns.length?`<div class="notes-g">${ns.map(noteCard).join('')}</div>`:`<div class="empty">${ic('note')}لا ملاحظات مرتبطة بهذا المشروع.</div>`)}
  if(tab==='appts'){const ap=A.filter(t=>!isClosed(t)&&t.due&&(t.type==='appt'||t.time)).sort((a,b)=>(a.due+(a.time||'')).localeCompare(b.due+(b.time||'')));
    return head+(ap.length?`<div class="sec"><div class="list" data-nodrag="1">${ap.map(t=>rowHtml(t,pid,{nodrag:1})).join('')}</div></div>`:`<div class="empty">${ic('cal')}لا مواعيد. المهمة التي لها وقت أو نوعها «موعد» تظهر هنا.</div>`)}
  const acts=[];for(const t of A)for(const l of t.log||[])acts.push({...l,t});acts.sort((a,b)=>b.at-a.at);
  return head+`<div class="card-b" style="margin-top:12px"><ul class="log">${acts.slice(0,80).map(a=>`<li><span>${esc(a.x)}: <b>${esc(a.t.title)}</b></span><time>${ago(a.at)}</time></li>`).join('')||'<li>لا يوجد نشاط بعد.</li>'}</ul></div>`;
}

/* ---------- المراجعة الأسبوعية ---------- */
let revPick=null;
function reviewHtml(){
  const T=today(),off=ui.revOff||0;const ws=addD(weekStart(T),off*7),we=addD(ws,6);
  const t0=parseD(ws).getTime(),t1=parseD(addD(we,1)).getTime();
  const A=allTasks().filter(live).filter(t=>t.scope!=='family');
  const inWk=ms=>ms>=t0&&ms<t1;
  const doneW=A.filter(t=>isDone(t)&&inWk(t.doneAt||0));
  const eachDoneW=[];for(const t of A)if(isEach(t))for(const l of t.log||[])if(l.k==='done'&&l.pid&&inWk(l.at)&&!isDone(t))eachDoneW.push(t);
  const open=A.filter(t=>!isClosed(t)),ref=off===0?T:we;
  const late=open.filter(t=>t.due&&t.due<(off<=0?ref:T)),next=open.filter(t=>t.due&&t.due>=(off===0?T:ws)&&t.due<=(off===0?addD(T,7):we)),wait=open.filter(t=>t.status==='waiting');
  const created=A.filter(t=>inWk(t.createdAt||0));
  const rate=doneW.length+late.length?Math.round(doneW.length/(doneW.length+late.length)*100):100;
  const groups=[{n:L('company'),col:'var(--navy)',f:t=>t.scope==='company'},{n:L('personal'),col:'var(--vio)',f:t=>t.scope==='personal'}].concat(projects().map(p=>({n:p.name,col:p.color,f:t=>inProject(t,p.id),pid:p.id})));
  const rows=groups.map(g=>{const ts=A.filter(g.f);const o=ts.filter(t=>!doneIn(t,g.pid)&&t.status!=='cancelled'),l=o.filter(t=>t.due&&t.due<T).length;const d=ts.filter(t=>isEach(t)&&g.pid?(t.log||[]).some(x=>x.k==='done'&&x.pid===g.pid&&inWk(x.at)):doneIn(t,g.pid)&&inWk(t.doneAt||0)).length;return{...g,o:o.length,l,d}}).filter(r=>r.o||r.d);
  const max=Math.max(1,...rows.map(r=>r.o+r.d));
  const wkKey=ws;
  const decide=open.filter(t=>t.rv!==wkKey&&((t.due&&t.due<T)||(t.status==='waiting'&&(Date.now()-(t.updatedAt||0))>5*864e5)||t.status==='postponed'));
  const kp=[['done','أُنجزت',doneW.length+eachDoneW.length,'ok'],['late','متأخرة',late.length,late.length?'hot':''],['open','مفتوحة',open.length,''],['next',off===0?'مستحقة خلال ٧ أيام':'مستحقة في الأسبوع',next.length,''],['wait',L('waiting'),wait.length,'warn'],['new','أُضيفت',created.length,'']];
  const pickList={done:[...doneW,...eachDoneW.filter((t,i,a)=>a.indexOf(t)===i)],late,open,next,wait,new:created}[revPick];
  return `<div class="wknav"><button class="icb" data-act="revwk" data-v="-1" aria-label="الأسبوع السابق">${ic('chevr')}</button><b>${fDM.format(parseD(ws))} – ${fDM.format(parseD(we))}</b><button class="icb" data-act="revwk" data-v="1" aria-label="الأسبوع التالي">${ic('chev')}</button>${off?`<button class="btn sm" data-act="revwk" data-v="0">هذا الأسبوع</button>`:''}<span class="mut small" style="margin-inline-start:auto">نسبة الإنجاز ${rate}%</span></div>
<div class="kpis k6">${kp.map(([k,x,n,c])=>`<button class="kpi ${c} ${revPick===k?'on':''}" data-act="revpick" data-v="${k}"><b>${n}</b><span>${esc(x)}</span></button>`).join('')}</div>
${pickList?`<div class="sec"><h2>${esc(kp.find(x=>x[0]===revPick)[1])} <span class="c">${pickList.length}</span><button class="btn sm ghost-b" data-act="revpick" data-v="">${ic('x')}إغلاق</button></h2><div class="list" data-nodrag="1">${pickList.map(t=>rowHtml(t,null,{nodrag:1})).join('')||'<div class="empty">لا شيء.</div>'}</div></div>`:''}
<div class="rv"><div>
${off===0||off<0?`<section class="panel ${decide.length?'hot':''}" style="margin-top:6px"><header><h3>${ic('flag')}تحتاج إلى قرار <span class="c">${decide.length}</span></h3></header>${decide.length?decide.slice(0,30).map(t=>`<div class="decrow">${rowHtml(t,null,{nodrag:1})}<div class="dec" data-id="${esc(t.id)}"><button data-act="dec" data-v="carry">ترحيل للأسبوع القادم</button><button data-act="dec" data-v="date">إعادة جدولة</button><button data-act="dec" data-v="keep">إبقاء</button><button data-act="dec" data-v="assign">تحويل لشخص</button><button data-act="dec" data-v="cancel">إلغاء</button></div></div>`).join(''):'<div class="empty">لا توجد مهام تحتاج قراراً. أحسنت.</div>'}</section>`:''}
<section class="panel" style="margin-top:14px"><header><h3>${ic('chart')}التوزيع حسب المشروع</h3></header>
<div class="legend"><span><i class="dot" style="background:var(--bad)"></i>متأخرة</span><span><i class="dot" style="background:var(--acc)"></i>مفتوحة</span><span><i class="dot" style="background:var(--ok)"></i>أُنجزت في الأسبوع</span></div>
<div class="prog">${rows.map(r=>`<span class="nm"><span class="dot" style="background:${esc(r.col)}"></span>${esc(r.n)}</span><div class="stk"><i style="width:${r.l/max*100}%;background:var(--bad)"></i><i style="width:${(r.o-r.l)/max*100}%;background:var(--acc)"></i><i style="width:${r.d/max*100}%;background:var(--ok)"></i></div><span class="v">${r.o} مفتوحة${r.d?` · <b style="color:var(--ok)">${r.d} ✓</b>`:''}</span>`).join('')||'<span class="mut">لا بيانات.</span>'}</div></section></div>
<div><section class="panel" style="margin-top:6px"><header><h3>${ic('clock')}سجل نشاط الأسبوع</h3></header><ul class="log" style="padding:0 14px 10px">${(()=>{const acts=[];for(const t of A)for(const l of t.log||[])if(inWk(l.at))acts.push({...l,t});acts.sort((a,b)=>b.at-a.at);return acts.slice(0,40).map(a=>`<li><span>${esc(a.x)}: <b>${esc(a.t.title)}</b></span><time>${ago(a.at)}</time></li>`).join('')||'<li>لا يوجد نشاط في هذا الأسبوع.</li>'})()}</ul></section></div></div>`;
}

/* ---------- الشريط الجانبي والسفلي ---------- */
function renderSide(){
  const c=counts(),A=openTasks();
  const n={home:'',today:c.late+c.tod||'',planned:A.filter(t=>t.due&&t.scope!=='family').length||'',all:c.open||'',
    company:A.filter(t=>t.scope==='company').length||'',general:A.filter(isMulti).length||'',personal:A.filter(t=>t.scope==='personal').length||'',family:A.filter(t=>t.scope==='family').length||'',notes:allNotes().filter(liveN).length||''};
  const a=k=>`<a href="#${k}" class="${ui.view===k||groupOf(ui.view)?.[0]===k?'on':''}">${ic(VIEWS[k][1])}${esc(vName(k))}<span class="n ${k==='today'&&c.late?'hot':''}">${n[k]??''}</span></a>`;
  $('#nav').innerHTML=['home','today','cal','all','notes'].map(a).join('');
  const nums=pnums();const ps=projects(true);const act=ps.filter(p=>!p.archived),arc=ps.filter(p=>p.archived);
  const pl=p=>{const o=allTasks().filter(t=>live(t)&&inProject(t,p.id)&&!doneIn(t,p.id)&&t.status!=='cancelled').length;return `<div class="pitem" data-id="${esc(p.id)}"><button class="grip" data-grip aria-label="اسحب لترتيب المشروع" tabindex="-1">${ic('grip')}</button><a href="#p-${esc(p.id)}" class="plink ${ui.view==='p-'+p.id?'on':''}"><span class="dot" style="background:${esc(p.color)}"></span><span class="pn">${nums[p.id]}</span><span>${esc(p.name)}</span><span class="n">${o||''}</span></a></div>`};
  $('#plist').innerHTML=`<div data-drop="projects" data-kind="p">${act.map(pl).join('')}</div>`+(act.length?'':'<p class="note" style="padding:0 12px;margin:4px 0">أضف أول مشروع بزر الإضافة.</p>')+(arc.length?`<details><summary class="shead" style="cursor:pointer">المؤرشفة (${arc.length})</summary><div data-nodrag="1">${arc.map(pl).join('')}</div></details>`:'');
  $('#nav2').innerHTML=`<div class="shead"><span>الحياة</span></div>`+['personal','family'].map(a).join('')+`<div class="shead"><span>المتابعة</span></div>`+['review','done','archive','trash'].map(a).join('');
}
function renderBnav(){
  const c=counts();const items=[['home','الرئيسية','grid'],['today','يومي','sun'],['cal','التقويم','cal'],['notes','الملاحظات','note']];
  const cur=ui.view.startsWith('n-')?'notes':ui.view;$('#bnav').innerHTML=items.map(([k,x,i])=>`<a href="#${k}" class="${cur===k?'on':''}">${ic(i)}${x}${k==='today'&&c.late?`<span class="bd">${c.late}</span>`:''}</a>`).join('')+`<button data-act="menu" class="${!items.some(i=>i[0]===cur)?'on':''}">${ic('menu')}المزيد</button>`;
}
function renderSync(){
  const d=$('#syncDot'),t=$('#syncTxt');if(!d)return;
  let cls='sd',x='';
  if(store.mode==='db'){
    if(store.err){cls+=' bad';x='تعذر الحفظ'+(store.failed.length?' · '+store.failed.length:'')}
    else if(!navigator.onLine){cls+=' off';x=store.pend?'غير متصل · '+store.pend+' تعديل ينتظر':'غير متصل · يعمل محلياً'}
    else if(store.pend){cls+=' busy';x='جارٍ المزامنة…'}
    else if(store.unsent){cls+=' busy';x='تعديلات بانتظار الإرسال'}
    else if(!store.ready){cls+=' busy';x='جارٍ الاتصال…'}
    else{cls+=' ok';x='متزامن'+(store.lastSync?' · '+fTime(new Date(store.lastSync).toTimeString().slice(0,5)):'')}
  }else if(store.mode==='signedout'){x='لم تسجل الدخول'}else{cls+=' busy';x='جارٍ التحميل…'}
  d.className=cls;t.textContent=x;
  const ms=$('#msync');if(ms){const show=store.mode==='db'&&!cls.includes(' ok');ms.hidden=!show;if(show){$('#msDot').className=cls;$('#msTxt').textContent=store.err?'تعذر الحفظ':!navigator.onLine?(store.pend?store.pend+' ينتظر':'غير متصل'):'مزامنة…'}}
  const inv=store.invites?.[0];
  $('#banner').innerHTML=store.err?`<div class="banner"><span>${esc(store.err)}</span>${store.dead?'<button class="btn sm" data-act="reopen">إعادة فتح التطبيق</button>':''}</div>`:store.famLost?`<div class="banner info">${ic('home')}<span>لم تعد عضواً في مساحة «${esc(store.famLost)}»، لذلك لا تظهر مهامها لديك. بقية مهامك كما هي.</span><button class="btn sm" data-act="famlostok">حسناً</button></div>`:store.stale?'<div class="banner">تعذر الوصول إلى حسابك الآن، وتظهر آخر نسخة محفوظة على هذا الجهاز.</div>':inv&&!store.fam?`<div class="banner info">${ic('home')}<span>دُعيت للانضمام إلى مساحة «${esc(inv.name)}» العائلية.</span><button class="btn sm pri" data-act="joinfam" data-v="${esc(inv.id)}">انضمام</button></div>`:'';
}

/* ---------- التفاصيل ---------- */
export function openDetail(id,pid){openId=id;openPid=pid||null;$('#app').classList.add('has-detail');renderDetail();if(!isPhone()&&innerWidth<1280)setTimeout(()=>$('#dTitle')?.focus(),30)}
UI.openDetail=openDetail;
function closeDetail(){openId=null;$('#dock').innerHTML='';$('#layer').innerHTML='';$('#app').classList.remove('has-detail')}
function recEdit(fn,logx){
  /* تعديل يحترم اختيار نطاق التكرار */
  const t0=S.t[openId];if(!t0)return;
  const isRec=!!t0.rep||!!t0.ser;
  const before=pick(t0,TPL);
  const t=edit(openId,x=>{fn(x);
    if(x.rep){if(ui.recScope==='one'){if(!x.serT)x.serT=before}else x.serT=undefined}
  },logx);
  if(isRec&&ui.recScope==='all'&&t?.ser){for(const o of allTasks())if(o.id!==openId&&o.ser===t.ser&&!o.deleted)edit(o.id,fn,logx?logx+' (كل التكرارات)':null,true)}
  return t;
}
function renderDetail(){
  const t=S.t[openId];if(!t){closeDetail();return}
  const ps=pidsOf(t),multi=isMulti(t),each=isEach(t),st=statusIn(t,openPid),allP=projects(),nums=pnums();
  const scope=['company','all','personal','family'].includes(t.scope)?t.scope:'some';
  const P=people();
  const remOpts=[[0,'عند الموعد'],[10,'قبل ١٠ دقائق'],[30,'قبل ٣٠ دقيقة'],[60,'قبل ساعة'],[1440,'قبل يوم'],[-60,'بعد ساعة من التأخير'],[-1440,'بعد يوم من التأخير']];
  const rem=t.rem||[];
  const moreSum=[t.owner&&person(t.owner)?'المسؤول: '+person(t.owner).name:'',(t.ppl||[]).length?(t.ppl.length+' أشخاص'):'',(t.appr||[]).length?'اعتماد '+t.appr.filter(a=>a.ok).length+'/'+t.appr.length:'',t.start?'تبدأ '+fDMs.format(parseD(t.start)):'',t.type==='appt'?'موعد':'',t.sec||'',(t.links||[]).length?(t.links.length+' روابط'):''].filter(Boolean).join(' · ')||'البداية، المسؤول، الأشخاص، الاعتماد، الروابط';
  const advSum=[t.rep?repText(t):'',rem.length?(rem.length===1?'تذكير':rem.length+' تذكيرات'):''].filter(Boolean).join(' · ')||'التكرار، التذكيرات، سجل النشاط';
  const SCOPE_HINT={company:'مهمة عمل لا تتبع مشروعاً بعينه.',all:'تخص كل المشاريع الحالية، وتظهر في صفحة كل مشروع.',some:'تخص مشروعاً واحداً أو عدة مشاريع تختارها.',personal:'خاصة بك، ولا تظهر ضمن مهام العمل.',family:'تظهر لأعضاء مساحة العائلة'+(store.fam?'.':' بعد إنشائها.')};
  const html=`<aside class="detail dwrap" id="detail" aria-label="تفاصيل المهمة">
<div class="dh"><div class="grow">${scopeChip(t)}${openPid&&multi?`<span class="chip">ضمن ${esc(pname(openPid))}</span>`:''}${t.deleted?'<span class="chip late">في المحذوفات</span>':t.archived?'<span class="chip">مؤرشفة</span>':''}</div>
<button class="icb" data-act="dmenu" aria-label="المزيد" title="المزيد">${ic('more')}</button><button class="icb" data-act="close" aria-label="إغلاق" title="إغلاق (Esc)">${ic('x')}</button></div>
<div class="dbody">
<textarea class="dtitle" id="dTitle" rows="1" aria-label="عنوان المهمة">${esc(t.title)}</textarea>
${t.rep||t.ser?`<div class="recbar"><span>${ic('rep')} مهمة متكررة. التعديلات تُطبَّق على:</span><div class="opts">${[['one','هذه المرة فقط'],['future','هذه وما بعدها'],['all','كل التكرارات']].map(([k,x])=>`<button class="opt ${ui.recScope===k?'on':''}" data-act="recscope" data-v="${k}">${x}</button>`).join('')}</div></div>`:''}
<div class="fld"><span class="lb">الحالة${each&&openPid?' في هذا المشروع':''}</span><div class="opts">${ST_KEYS.map(s=>`<button class="opt ${st===s?'on':''}" data-act="dstatus" data-v="${s}">${esc(L(s))}</button>`).join('')}</div></div>
${st==='waiting'?`<div class="fld"><label for="dWait">بانتظار من؟</label><input class="inp" id="dWait" value="${esc(t.waitFor)}" placeholder="مثلاً: الاستشاري، المالية" list="pplList">${t.waitFor?`<div class="btns" style="margin-top:6px"><button class="btn sm" data-act="follow" data-v="${esc(t.waitFor)}">${ic('send')}رسالة متابعة</button></div>`:''}</div>`:''}
<div class="fld"><span class="lb">الأولوية</span><div class="opts">${[4,3,2,1,0].map(p=>`<button class="opt ${pri(t)===p?'on':''}" data-act="dpri" data-v="${p}">${p>=1?`<span class="dot" style="background:${PRI_C[p]}"></span>`:''}${esc(PRI(p))}</button>`).join('')}</div></div>
<div class="fld"><span class="lb">موعد سريع</span><div class="opts">${[[today(),'اليوم'],[addD(today(),1),'غداً'],[addD(weekStart(today()),7),'الأسبوع القادم']].map(([d,x])=>`<button class="opt ${t.due===d?'on':''}" data-act="dquick" data-v="${d}">${x}</button>`).join('')}${t.due?`<button class="opt" data-act="dquick" data-v="">بلا موعد</button>`:''}</div></div>
<div class="fld grid2"><div><label for="dDue">الاستحقاق</label><input class="inp" type="date" id="dDue" value="${esc(t.due)}"></div><div><label for="dTime">الوقت</label><input class="inp" type="time" id="dTime" value="${esc(t.time)}"></div></div>
<div class="fld"><span class="lb">النطاق</span><div class="opts">
${[['company','co',L('company')],['all','stack',L('all')],['some','folder','مشاريع محددة'],['personal','user',L('personal')],['family','home',L('family')]].map(([k,i,x])=>`<button class="opt ${scope===k?'on':''}" data-act="dscope" data-v="${k}">${ic(i)}${esc(x)}</button>`).join('')}</div><p class="note" style="margin:6px 0 0">${esc(SCOPE_HINT[scope])}</p></div>
${scope==='some'?`<div class="fld"><span class="lb">المشروع أو المشاريع</span><div class="plist">${allP.map(p=>`<label class="prow"><input type="checkbox" data-act="dpick" value="${esc(p.id)}" ${(t.pids||[]).includes(p.id)?'checked':''}><span class="dot" style="background:${esc(p.color)}"></span>${esc(p.name)}<span class="pc">#${nums[p.id]}</span></label>`).join('')||'<p class="note" style="padding:8px">لا توجد مشاريع بعد.</p>'}</div></div>`:''}
${multi?`<div class="fld"><span class="lb">طريقة الإنجاز</span><div class="opts"><button class="opt ${t.mode!=='once'?'on':''}" data-act="dmode" data-v="each">منفصل لكل مشروع</button><button class="opt ${t.mode==='once'?'on':''}" data-act="dmode" data-v="once">مرة واحدة للجميع</button></div></div>`:''}
${each?`<div class="fld"><span class="lb">الإنجاز في كل مشروع: ${ps.filter(p=>t.doneP?.[p]).length} من ${ps.length}</span><div class="bar" style="margin-bottom:8px"><i style="width:${ps.length?ps.filter(p=>t.doneP?.[p]).length/ps.length*100:0}%"></i></div><div class="plist">${ps.map(p=>`<label class="prow"><input type="checkbox" data-act="dpdone" value="${esc(p)}" ${t.doneP?.[p]?'checked':''}><span class="dot" style="background:${esc(S.p[p].color)}"></span>${esc(pname(p))}</label>`).join('')}</div></div>`:''}
<div class="fld"><span class="lb">الخطوات</span><div>${(t.steps||[]).map(s=>`<div class="step ${s.d?'sd':''}"><input type="checkbox" data-act="sdone" data-s="${esc(s.id)}" ${s.d?'checked':''} aria-label="إنجاز الخطوة"><input type="text" data-s="${esc(s.id)}" class="stxt" value="${esc(s.t)}" aria-label="نص الخطوة"><button class="icb" data-act="sdel" data-s="${esc(s.id)}" aria-label="حذف الخطوة">${ic('x')}</button></div>`).join('')}
<div class="step"><span class="icb">${ic('plus')}</span><input type="text" id="dStep" placeholder="أضف خطوة ثم إدخال" enterkeyhint="done"></div></div></div>
<div class="fld"><label for="dNotes">الوصف والملاحظات</label><textarea class="inp" id="dNotes" placeholder="تفاصيل، أرقام تواصل…">${esc(t.notes)}</textarea></div>
<details class="dsec" data-ds="more" ${ui.dOpen?.more?'open':''}><summary><b>تفاصيل إضافية</b><span class="mut">${esc(moreSum)}</span></summary>
<div class="fld grid2"><div><label for="dStart">تاريخ البداية</label><input class="inp" type="date" id="dStart" value="${esc(t.start||'')}"></div><div><label for="dType">النوع</label><select class="inp" id="dType"><option value="task" ${t.type!=='appt'?'selected':''}>مهمة</option><option value="appt" ${t.type==='appt'?'selected':''}>موعد</option></select></div></div>
${scope==='some'&&ps.length===1?`<div class="fld"><label for="dSec">القسم داخل المشروع</label><input class="inp" id="dSec" value="${esc(t.sec||'')}" placeholder="مثلاً: التصميم، التراخيص، التنفيذ" list="secList"><datalist id="secList">${[...new Set(allTasks().filter(x=>inProject(x,ps[0])&&x.sec).map(x=>x.sec))].map(s=>`<option value="${esc(s)}">`).join('')}</datalist></div>`:''}
<div class="fld grid2"><div><label for="dOwner">المسؤول</label><select class="inp" id="dOwner"><option value="">—</option>${P.map(p=>`<option value="${esc(p.id)}" ${t.owner===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>
<div><label for="dPerson">إضافة شخص</label><input class="inp" id="dPerson" placeholder="اسم ثم إدخال" enterkeyhint="done" list="pplList"></div></div>
<datalist id="pplList">${P.map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist>
${(t.ppl||[]).length?`<div class="fld"><span class="lb">أشخاص مرتبطون</span><div class="opts">${t.ppl.map(id=>person(id)?`<span class="apr"><button data-act="pown" data-v="${esc(id)}" title="اجعله المسؤول">${ic('user')}${esc(person(id).name)}</button><button data-act="prm" data-v="${esc(id)}" aria-label="إزالة">${ic('x')}</button></span>`:'').join('')}</div></div>`:''}
${!(t.appr||[]).length&&!P.length?'':`<div class="fld"><span class="lb">الاعتماد من${(t.appr||[]).length?' · '+(t.appr||[]).filter(a=>a.ok&&person(a.id)).length+' من '+(t.appr||[]).filter(a=>person(a.id)).length:''}</span>
<div class="opts">${(t.appr||[]).map(a=>{const p=person(a.id);return p?`<span class="apr ${a.ok?'ok':''}"><button data-act="aok" data-v="${esc(a.id)}" aria-label="${a.ok?'إلغاء الاعتماد':'تم الاعتماد'}">${a.ok?ic('check'):'<i class="ci"></i>'}${esc(p.name)}</button><button data-act="arm" data-v="${esc(a.id)}" aria-label="إزالة">${ic('x')}</button></span>`:''}).join('')}
${P.filter(p=>!(t.appr||[]).some(a=>a.id===p.id)).slice(0,8).map(p=>`<button class="opt" data-act="aadd" data-v="${esc(p.id)}">${ic('plus')}${esc(p.name)}</button>`).join('')}</div></div>`}
<div class="fld"><span class="lb">${ic('link')}الروابط والمرفقات</span>${(t.links||[]).map((l,i)=>`<div class="lnk">${ic('link')}<a href="${esc(C.safeUrl(l.u))}" target="_blank" rel="noopener noreferrer">${esc(l.n||l.u)}</a><button class="icb" data-act="lrm" data-v="${i}" aria-label="إزالة">${ic('x')}</button></div>`).join('')}
<div class="mrow" style="margin-top:6px"><input class="inp" id="dLink" placeholder="الصق رابطاً (ملف على Drive، مستند، موقع)" dir="ltr" inputmode="url"><button class="btn sm" data-act="ladd">إضافة</button></div></div>
</details>
<details class="dsec" data-ds="adv" ${ui.dOpen?.adv?'open':''}><summary><b>خيارات متقدمة</b><span class="mut">${esc(advSum)}</span></summary>
<div class="fld"><span class="lb">التكرار</span><div class="opts">${Object.entries(REP).map(([k,x])=>`<button class="opt ${(t.rep||'')===k?'on':''}" data-act="drep" data-v="${k}">${x}</button>`).join('')}</div>
${t.rep==='days'?`<div class="opts" style="margin-top:8px">${[6,0,1,2,3,4,5].map(d=>`<button class="opt ${(t.repDays||[]).includes(d)?'on':''}" data-act="drepday" data-v="${d}">${WDN[d]}</button>`).join('')}</div>`:''}
${t.rep==='every'?`<div class="mrow" style="margin-top:8px"><span>كل</span><input class="inp" type="number" min="1" max="365" id="dRepN" value="${t.repN||2}" style="max-width:90px"><select class="inp" id="dRepU" style="max-width:120px">${[['d','أيام'],['w','أسابيع'],['m','أشهر']].map(([k,x])=>`<option value="${k}" ${(t.repU||'d')===k?'selected':''}>${x}</option>`).join('')}</select></div>`:''}
${t.rep?`<p class="note" style="margin:6px 0 0">${esc(repText(t))}. عند إنجازها تُنشأ التالية بتاريخ ${esc(fFull.format(parseD(nextDue(t.due,t))))}.</p>`:''}</div>
<div class="fld"><span class="lb">${ic('bell')}التذكيرات ${t.due?'':'<span class="mut">(تحتاج تاريخاً)</span>'}</span><div class="opts">${remOpts.map(([m,x])=>`<button class="opt ${rem.includes(m)?'on':''}" data-act="drem" data-v="${m}">${x}</button>`).join('')}${rem.filter(m=>!remOpts.some(o=>o[0]===m)).map(m=>`<button class="opt on" data-act="drem" data-v="${m}">قبل ${m} دقيقة</button>`).join('')}<button class="opt" data-act="dremc">${ic('plus')}مخصص</button></div>
${rem.length?`<label class="tgl"><input type="checkbox" id="dRemEvery" ${t.remEvery?'checked':''}>كرر التذكير كل ساعة حتى الإنجاز</label>`:''}
${rem.length&&!(('Notification' in window)&&Notification.permission==='granted')?`<p class="note" style="margin:4px 0 0">الإشعارات غير مفعلة على هذا الجهاز. <a href="#settings" data-set="notify">فعّلها من الإعدادات</a>.</p>`:''}</div>
<div class="fld"><span class="lb">سجل النشاط</span><ul class="log">${[...(t.log||[])].reverse().slice(0,15).map(l=>`<li><span>${esc(l.x)}</span><time>${ago(l.at)}</time></li>`).join('')}</ul></div>
</details>
${t.deleted||t.archived?`<div class="dfoot"><button class="btn sm" data-act="drestore">${ic('undo')}استعادة</button></div>`:''}
</div></aside>`;
  const was=$('#detail');const sc=was?.scrollTop||0;const keep={};for(const k of ['dLink','dPerson','dStep'])keep[k]=$('#'+k)?.value||'';
  $('#dock').innerHTML=html;const d=$('#detail');if(!was)d.classList.add('enter');d.scrollTop=sc;for(const k in keep)if(keep[k]&&$('#'+k))$('#'+k).value=keep[k];
  const wantScrim=innerWidth<1280;if(wantScrim!==!!$('#layer .scrim'))$('#layer').innerHTML=wantScrim?'<div class="scrim" data-act="close"></div>':'';
}

/* ---------- قائمة الإجراءات السريعة ---------- */
function taskMenuHtml(t,pid,board){
  const T=today(),st=statusIn(t,pid);
  if(t.deleted||t.archived)return `<div class="mt" style="font-size:14px;color:var(--ink)">${esc(t.title)}</div><button data-m="restore">${ic('undo')}استعادة</button><button data-m="del" class="del">${ic('trash')}${t.deleted?'حذف نهائي':'حذف'}</button>`;
  /* التأجيل والنقل والحذف فقط، وبقية الإجراءات داخل المهمة. في اللوحة تبقى الحالة لأنها طريقة النقل بين الأعمدة على الجوال */
  return `<div class="mt" style="font-size:14px;color:var(--ink)">${esc(t.title)}</div>
<div class="mt">تأجيل</div><div class="mrow2">${t.due!==T?`<button data-m="due:${T}">اليوم</button>`:''}<button data-m="due:${addD(T,1)}">غداً</button><button data-m="due:${addD(weekStart(T),7)}">الأسبوع القادم</button><button data-m="pickdate">تاريخ…</button>${t.due?`<button data-m="due:">بلا موعد</button>`:''}</div>
${board?`<div class="mt">الحالة</div><div class="mrow2">${ST_KEYS.map(s=>`<button data-m="st:${s}" ${st===s?'style="border-color:var(--pri);color:var(--pri);font-weight:700"':''}>${esc(L(s))}</button>`).join('')}</div>`:''}<hr>
<button data-m="move">${ic('move')}نقل إلى…</button>
<button data-m="del" class="del">${ic('trash')}حذف</button>`;
}
function applyTaskAction(ids,m,pid){
  const one=ids.length===1?S.t[ids[0]]:null;
  if(m==='toggle'){for(const id of ids){const t=S.t[id];setDone(id,pid,!doneIn(t,pid))}return}
  if(m==='pickdate'){datePick(d=>applyTaskAction(ids,'due:'+d,pid));return}
  if(m.startsWith('due:')){const v=m.slice(4);for(const id of ids)edit(id,x=>{x.due=v;if(!v)x.time='';if(x.status==='postponed'&&v)x.status='new'},v?'الموعد: '+fDM.format(parseD(v)):'أُزيل الموعد');toast(ids.length>1?'عُدّل موعد '+tasksN(ids.length):v?'الموعد: '+fFull.format(parseD(v)):'أُزيل الموعد');return}
  if(m.startsWith('pri:')){const p=+m.slice(4);for(const id of ids)edit(id,x=>x.pri=p,'الأولوية: '+PRI(p));return}
  if(m.startsWith('st:')){for(const id of ids)setStatus(id,m.slice(3),pid);return}
  if(m==='move'){moveDialog(ids);return}
  if(m==='dup'){for(const id of ids){const t=S.t[id];const c={...clone(t),id:nid(),title:t.title+(ids.length===1?' (نسخة)':''),done:false,doneP:{},status:'new',doneAt:null,createdAt:Date.now(),order:(t.order||0)+.5,log:[]};delete c.ser;delete c.serT;delete c._src;addLog(c,'نُسخت من مهمة أخرى');put('t',c)}toast(ids.length>1?'نُسخت '+tasksN(ids.length):'نُسخت المهمة');return}
  if(m==='arch'){const bs=ids.map(i=>clone(S.t[i]));for(const id of ids)edit(id,x=>x.archived=Date.now(),'أُرشفت');toast(ids.length>1?'أُرشفت '+tasksN(ids.length):'أُرشفت «'+bs[0].title+'»',()=>bs.forEach(b=>put('t',b)));return}
  if(m==='restore'){const lost=ids.some(i=>S.t[i]?.scope==='some'&&!(S.t[i].pids||[]).some(p=>S.p[p]));for(const id of ids)restore(id);toast(lost?'استُعيدت إلى «'+L('company')+'» لأن مشروعها محذوف':'استُعيدت');return}
  if(m==='del'){
    if(one&&one.deleted){confirmBox('حذف نهائي؟','ستُحذف «'+one.title+'» ولا يمكن استعادتها.','حذف نهائي',()=>{if(openId===one.id)closeDetail();hardDrop('t',one.id)});return}
    const bs=ids.map(i=>clone(S.t[i]));for(const id of ids)softDelete(id);if(ids.includes(openId))closeDetail();
    toast(ids.length>1?'نُقلت '+tasksN(ids.length)+' إلى المحذوفات':'حُذفت «'+bs[0].title+'»',()=>bs.forEach(b=>put('t',b)));return}
}
function datePick(fn,val){
  const m=modal({title:'اختر التاريخ',body:`<input class="inp" type="date" id="dpIn" value="${esc(val||today())}">`,foot:`<button class="btn pri" data-y>تم</button><button class="btn" data-n>إلغاء</button>`});
  m.querySelector('[data-y]').onclick=()=>{const v=m.querySelector('#dpIn').value;m.close();if(v)fn(v)};m.querySelector('[data-n]').onclick=()=>m.close();
}
function moveDialog(ids){
  const nums=pnums();
  const opts=[['company','co',L('company')],['all','stack',L('all')],['personal','user',L('personal')],['family','home',L('family')]];
  const m=modal({title:'نقل '+(ids.length>1?tasksN(ids.length):'المهمة'),body:`<div class="plist" style="max-height:none">${opts.map(([k,i,x])=>`<button class="prow" data-mv="${k}">${ic(i)}${esc(x)}</button>`).join('')}${projects().map(p=>`<button class="prow" data-mv="p:${esc(p.id)}"><span class="dot" style="background:${esc(p.color)}"></span>${esc(p.name)}<span class="pc">#${nums[p.id]}</span></button>`).join('')}</div>`});
  m.addEventListener('click',e=>{const b=e.target.closest('[data-mv]');if(!b)return;const v=b.dataset.mv;m.close();
    for(const id of ids)edit(id,x=>{if(v.startsWith('p:')){x.scope='some';x.pids=[v.slice(2)]}else{x.scope=v;x.pids=[]}if(v==='all')x.mode=x.mode||'each'},'نُقلت إلى '+(v.startsWith('p:')?pname(v.slice(2)):L(v)));
    toast('نُقلت إلى '+(v.startsWith('p:')?pname(v.slice(2)):L(v)))});
}

/* ---------- التحديد المتعدد ---------- */
function renderSelbar(){
  document.querySelector('.selbar')?.remove();if(!UI.sel)return;
  const d=document.createElement('div');d.className='selbar';const n=UI.sel.size;
  d.innerHTML=`<b>${n?'محدد: '+n:'اختر مهاماً'}</b>${n?`<button class="btn" data-bulk="toggle">${ic('check')}إنجاز</button><button class="btn" data-bulk="date">${ic('cal')}تاريخ</button><button class="btn" data-bulk="pri">${ic('flag')}أولوية</button><button class="btn" data-bulk="st">${ic('clock')}حالة</button><button class="btn" data-bulk="move">${ic('move')}نقل</button><button class="btn" data-bulk="arch">${ic('archive')}</button><button class="btn del" data-bulk="del">${ic('trash')}</button>`:''}<button class="btn" data-bulk="all">الكل</button><button class="btn" data-bulk="x">${ic('x')}</button>`;
  document.body.appendChild(d);
  d.onclick=e=>{const b=e.target.closest('[data-bulk]');if(!b)return;const k=b.dataset.bulk;const ids=[...UI.sel];
    if(k==='x'){UI.sel=null;render();return}
    if(k==='all'){$$('#content [data-id]').forEach(r=>UI.sel.add(r.dataset.id));render();return}
    if(k==='date'){popMenu(b,`<div class="mt">الموعد</div><button data-m="due:${today()}">اليوم</button><button data-m="due:${addD(today(),1)}">غداً</button><button data-m="due:${addD(weekStart(today()),7)}">الأسبوع القادم</button><button data-m="pickdate">تاريخ…</button><button data-m="due:">بلا موعد</button>`,m=>{applyTaskAction(ids,m);UI.sel=null;render()});return}
    if(k==='pri'){popMenu(b,[4,3,2,1,0].map(p=>`<button data-m="pri:${p}">${esc(PRI(p))}</button>`).join(''),m=>{applyTaskAction(ids,m);UI.sel=null;render()});return}
    if(k==='st'){popMenu(b,ST_KEYS.filter(s=>s!=='done').map(s=>`<button data-m="st:${s}">${esc(L(s))}</button>`).join(''),m=>{applyTaskAction(ids,m);UI.sel=null;render()});return}
    applyTaskAction(ids,k);UI.sel=null;render()};
}

/* ---------- السحب والإفلات ---------- */
let drag=null,lpT=null;
document.addEventListener('pointerdown',e=>{
  const g=e.target.closest('[data-grip]');if(!g||e.button>0)return;
  const item=g.closest('[data-id]'),box=item.parentElement;
  e.preventDefault();
  if(box.dataset.nodrag){toast(box.closest('.side')?'المشاريع المؤرشفة لا تُرتب':ui.sort!=='manual'?'السحب متاح مع «ترتيبي اليدوي»':'الترتيب هنا حسب الموعد');return}
  drag={item,box,x0:e.clientX,y0:e.clientY,moved:false,board:!!box.dataset.col,kind:box.dataset.kind==='p'?'p':'t'};
});
/* الضغط المطوّل على الجوال يفتح الإجراءات السريعة */
document.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch')return;const r=e.target.closest('.row,.card');if(!r||e.target.closest('[data-grip],.chk,.ring,.selbox'))return;
  const x0=e.clientX,y0=e.clientY;clearTimeout(lpT);
  lpT=setTimeout(()=>{lpT='fired';navigator.vibrate?.(15);const b=r.querySelector('.rmore');if(b)rowMenu(b)},520);
  const cancel=ev=>{if(ev.type==='pointermove'&&Math.hypot(ev.clientX-x0,ev.clientY-y0)<10)return;if(lpT!=='fired')clearTimeout(lpT);removeEventListener('pointermove',cancel);removeEventListener('pointerup',cancel);removeEventListener('pointercancel',cancel)};
  addEventListener('pointermove',cancel);addEventListener('pointerup',cancel);addEventListener('pointercancel',cancel);
});
document.addEventListener('contextmenu',e=>{const r=e.target.closest('.row,.card');if(r&&!e.target.closest('input,textarea')){e.preventDefault();const b=r.querySelector('.rmore');if(b&&lpT!=='fired')rowMenu(b)}});
document.addEventListener('click',e=>{if(lpT==='fired'){lpT=null;e.preventDefault();e.stopPropagation()}},true);
function startGhost(e){
  const{item}=drag;const r=item.getBoundingClientRect();
  const gh=item.cloneNode(true);gh.classList.add('ghost');
  gh.style.width=r.width+'px';gh.style.left=r.left+'px';gh.style.top=r.top+'px';document.body.appendChild(gh);
  item.classList.add('dragging');Object.assign(drag,{gh,dx:e.clientX-r.left,dy:e.clientY-r.top,moved:true});
}
document.addEventListener('pointermove',e=>{
  if(!drag)return;e.preventDefault();
  if(!drag.moved){if(Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<6)return;
    /* حركة أفقية تبدأ عند الحافة اليمنى في الجوال هي سحب لفتح القائمة الجانبية، لا لترتيب المهام */
    if(isPhone()&&!drag.board&&drag.x0>innerWidth-56&&Math.abs(e.clientX-drag.x0)>Math.abs(e.clientY-drag.y0)*1.2){drag=null;return}
    startGhost(e)}
  drag.gh.style.top=(e.clientY-drag.dy)+'px';drag.gh.style.left=(e.clientX-drag.dx)+'px';
  const sc=drag.kind==='p'?$('#side'):null;
  if(sc){const r=sc.getBoundingClientRect();if(e.clientY<r.top+60)sc.scrollTop-=10;else if(e.clientY>r.bottom-60)sc.scrollTop+=10}
  else if(e.clientY<90)scrollBy(0,-12);else if(e.clientY>innerHeight-90)scrollBy(0,12);
  if(drag.board){const bd=drag.box.closest('.board');if(bd){const r=bd.getBoundingClientRect();if(e.clientX<r.left+40)bd.scrollLeft-=14;else if(e.clientX>r.right-40)bd.scrollLeft+=14}}
  const el=document.elementFromPoint(e.clientX,e.clientY);if(!el)return;
  const box=drag.board?(el.closest('[data-col]')||el.closest('.col')?.querySelector('[data-col]')):el.closest('[data-drop]');
  if(!box||(!drag.board&&box!==drag.box))return;
  const over=el.closest('[data-id]');
  if(over&&over!==drag.item&&box.contains(over)){const r=over.getBoundingClientRect();box.insertBefore(drag.item,e.clientY<r.top+r.height/2?over:over.nextSibling)}
  else if(!over&&drag.item.parentElement!==box)box.appendChild(drag.item);
},{passive:false});
function endDrag(cancel){
  const d=drag;drag=null;if(!d||!d.moved)return;
  d.gh.remove();d.item.classList.remove('dragging');
  if(cancel){render();return}
  const{item,board,kind}=d;const box=item.parentElement,id=item.dataset.id,pid=item.dataset.pid||null;
  const sib=el=>{while(el&&!el.dataset?.id)el=el.previousElementSibling;return el};
  const nsib=el=>{while(el&&!el.dataset?.id)el=el.nextElementSibling;return el};
  const prev=sib(item.previousElementSibling)?.dataset.id,next=nsib(item.nextElementSibling)?.dataset.id;
  const O=x=>x?S[kind][x]?.order:null;const po=O(prev),no=O(next);
  const order=po!=null&&no!=null?(po+no)/2:po!=null?po+1:no!=null?no-1:Date.now();
  if(kind==='p'){put('p',{...S.p[id],order});return}
  if(board){const st=box.dataset.col;const cur=statusIn(S.t[id],pid);edit(id,t=>t.order=order,null,true);if(cur!==st){const c=setStatus(id,st,pid);if(st==='done')toast('أُنجزت «'+S.t[id].title+'»'+(c?'، وأُنشئت التالية':''))}else render()}
  else edit(id,t=>t.order=order);
}
document.addEventListener('pointerup',()=>endDrag(false));
document.addEventListener('pointercancel',()=>endDrag(true));

/* ---------- الأحداث ---------- */
function rowMenu(btn){
  const row=btn.closest('[data-id]');const id=row.dataset.id,pid=row.dataset.pid||null;const t=S.t[id];if(!t)return;
  popMenu(btn,taskMenuHtml(t,pid,!!row.closest('.cards')),m=>{
    if(m==='toggle'){const was=doneIn(t,pid);const before=clone(t);const c=setDone(id,pid,!was);if(!was)toast('أُنجزت «'+t.title+'»',()=>{if(c)hardDrop('t',c);put('t',before)});return}
    applyTaskAction([id],m,pid)});
}
function noteBusy(){return noteGuard()}
document.addEventListener('click',e=>{
  const set=e.target.closest('[data-set]');if(set){ui.setTab=set.dataset.set;ui.setOpen=true;saveUi()}
  const a=e.target.closest('[data-act]');if(!a)return;const act=a.dataset.act;
  const row=a.closest('[data-id]');const id=row?.dataset.id,pid=row?.dataset.pid||null;
  if(act==='toggle'){const t=S.t[id];const was=doneIn(t,pid);const before=clone(t);const c=setDone(id,pid,!was);if(!was)toast('أُنجزت «'+t.title+'»'+(c&&S.t[c]?'، والتالية '+dueLabel(S.t[c]).x:''),()=>{if(c)hardDrop('t',c);put('t',before)});return}
  if(act==='rowmenu'){rowMenu(a);return}
  if(act==='selrow'){if(e.target.tagName!=='INPUT')e.preventDefault();UI.sel.has(id)?UI.sel.delete(id):UI.sel.add(id);render();return}
  if(act==='selmode'){UI.sel=UI.sel?null:new Set();render();return}
  if(act==='open'){openDetail(id,pid);return}
  if(act==='close'){closeDetail();render();return}
  if(act==='menu'){if(isPhone())$('#side').classList.toggle('open');else{ui.sideHidden=!ui.sideHidden;saveUi();render()}return}
  if(act==='layout'){ui.layout[ui.view]=a.dataset.v;saveUi();render();return}
  if(act==='showdone'){ui.showDone[ui.view]=!ui.showDone[ui.view];saveUi();render();return}
  if(act==='newproj'){projectDialog();return}
  if(act==='editproj'){if(ui.view.startsWith('p-')){const p=S.p[ui.view.slice(2)];if(p)projectDialog(p)}else labelDialog(ui.view);return}
  if(act==='ptab'){ui.ptab[ui.view.slice(2)]=a.dataset.v;saveUi();render();return}
  if(act==='search'){openSearch();return}
  if(act==='syncinfo'){syncDialog();return}
  if(act==='login'){login();return}
  if(act==='seed'){seed();return}
  if(act==='import'){importDialog();return}
  if(act==='blank'){putMeta({started:true});render();projectDialog();return}
  if(act==='install'){if(installEvt){installEvt.prompt();installEvt.userChoice.finally(()=>{installEvt=null;$('#instBtn').hidden=true})}return}
  if(act==='setback'){ui.setOpen=false;saveUi();render();scrollTo(0,0);return}
  if(act==='ftoggle'){ui.fOpen=!ui.fOpen;saveUi();render();return}
  if(act==='fclear'){Object.assign(F,{q:'',due:'all',pri:0,st:'all',per:'',pid:''});render();return}
  if(act==='savedf'){savedFilters(a);return}
  if(act==='morerows'){const k=a.dataset.v;moreRows[k]=(moreRows[k]||PAGE)+PAGE*2;render();return}
  if(act==='dashcfg'){ui.setTab='dash';ui.setOpen=true;ui.setKeep=true;saveUi();location.hash='settings';return}
  if(act==='opennote'){location.hash='n-'+a.dataset.id;return}
  if(act==='newnote'){const n=newNote({scope:a.dataset.scope||'company',pids:a.dataset.pid?[a.dataset.pid]:[],kind:a.dataset.kind||'note'});location.hash='n-'+n.id;return}
  if(act==='revwk'){const v=+a.dataset.v;ui.revOff=v===0?0:(ui.revOff||0)+v;revPick=null;saveUi();render();return}
  if(act==='revpick'){revPick=revPick===a.dataset.v||!a.dataset.v?null:a.dataset.v;render();return}
  if(act==='dec'){decide(a.closest('.dec').dataset.id,a.dataset.v,a);return}
  if(act==='emptytrash'){const ts=allTasks().filter(t=>t.deleted),ns=allNotes().filter(n=>n.deleted);confirmBox('تفريغ المحذوفات؟','ستُحذف '+[ts.length?tasksN(ts.length):'',ns.length?ns.length+(ns.length===1?' ملاحظة':' من الملاحظات'):''].filter(Boolean).join(' و')+' نهائياً.','حذف نهائي',()=>{for(const t of ts)hardDrop('t',t.id);for(const n of ns)hardDrop('n',n.id);toast('فُرّغت المحذوفات')});return}
  if(act==='follow'){followDialog(a.dataset.v);return}
  if(act==='bknow'){saveBackup();return}
  if(act==='bklater'){backupLater();render();return}
  if(act==='reopen'){location.reload();return}
  if(act==='famlostok'){store.famLost='';renderSync();return}
  if(act==='nrestore'){const n=S.n[a.closest('[data-nid]').dataset.nid];if(n){editN(n.id,x=>delete x.deleted);toast('استُعيدت الملاحظة',null,()=>{location.hash='n-'+n.id})}return}
  if(act==='npurge'){const n=S.n[a.closest('[data-nid]').dataset.nid];if(n)confirmBox('حذف نهائي؟','ستُحذف «'+(n.title||'بلا عنوان')+'» ولا يمكن استعادتها.','حذف نهائي',()=>hardDrop('n',n.id));return}
  if(act==='archold'){const old=allTasks().filter(t=>live(t)&&isClosed(t)&&(t.doneAt||0)<Date.now()-90*864e5);for(const t of old)edit(t.id,x=>x.archived=Date.now(),'أُرشفت',true);render();toast('أُرشفت '+tasksN(old.length));return}
  if(act==='joinfam'){import('./store.js').then(s=>s.joinFamily(a.dataset.v)).then(()=>toast('انضممت إلى مساحة العائلة')).catch(er=>toast('تعذر الانضمام: '+(er.code||'')));return}
  if(act==='kpiwait'){F.st='waiting'}
  if(!openId)return;const t=S.t[openId];if(!t)return;
  if(act==='dmenu'){popMenu(a,`<button data-m="move">${ic('move')}نقل إلى…</button><button data-m="dup">${ic('copy')}نسخ المهمة</button>${t.deleted||t.archived?`<button data-m="restore">${ic('undo')}استعادة</button>`:`<button data-m="arch">${ic('archive')}أرشفة</button>`}<hr><button data-m="del" class="del">${ic('trash')}${t.deleted?'حذف نهائي':'حذف'}</button>`,m=>{
    const id2=openId;if(m==='restore'){applyTaskAction([id2],'restore');renderDetail();return}if(m==='arch'){closeDetail();applyTaskAction([id2],'arch');return}if(m==='del'){if(!t.deleted)closeDetail();applyTaskAction([id2],'del');return}applyTaskAction([id2],m,openPid)});return}
  if(act==='dquick'){const v=a.dataset.v;recEdit(x=>{x.due=v;if(!v)x.time='';if(x.status==='postponed'&&v)x.status='new'},v?'الموعد: '+fDM.format(parseD(v)):'أُزيل الموعد');renderDetail();return}
  if(act==='recscope'){ui.recScope=a.dataset.v;saveUi();renderDetail();return}
  if(act==='dstatus'){const before=clone(t);const c=setStatus(openId,a.dataset.v,openPid);if(c){closeDetail();render();toast('أُنجزت «'+t.title+'»، وأُنشئت التالية',()=>{hardDrop('t',c);put('t',before)},()=>openDetail(c))}else renderDetail();return}
  if(act==='drep'){const v=a.dataset.v;recEdit(x=>{x.rep=v;if(v&&!x.due)x.due=today();if(v&&!x.ser)x.ser=x.id;if(v==='days'&&!x.repDays?.length)x.repDays=[parseD(x.due||today()).getDay()];if(v==='every'){x.repN=x.repN||2;x.repU=x.repU||'d'}},'التكرار: '+REP[v]);renderDetail();return}
  if(act==='drepday'){const d=+a.dataset.v;recEdit(x=>{const s=new Set(x.repDays||[]);s.has(d)?s.delete(d):s.add(d);x.repDays=[...s].sort();if(!x.repDays.length)x.repDays=[d]});renderDetail();return}
  if(act==='dscope'){const v=a.dataset.v;recEdit(x=>{x.scope=v;if(v==='some'&&!(x.pids||[]).length&&openPid)x.pids=[openPid];if(v!=='some')x.pids=[]},'النطاق: '+(v==='some'?'مشاريع محددة':L(v)));renderDetail();return}
  if(act==='dmode'){edit(openId,x=>{x.mode=a.dataset.v;x.doneAt=isDone(x)?(x.doneAt||Date.now()):null},a.dataset.v==='once'?'الإنجاز: مرة واحدة للجميع':'الإنجاز: لكل مشروع على حدة');renderDetail();return}
  if(act==='aadd'){recEdit(x=>{x.appr=[...(x.appr||[]),{id:a.dataset.v,ok:false}]},'أُضيف للاعتماد: '+(person(a.dataset.v)?.name||''));renderDetail();return}
  if(act==='arm'){recEdit(x=>{x.appr=(x.appr||[]).filter(y=>y.id!==a.dataset.v)});renderDetail();return}
  if(act==='aok'){const p2=a.dataset.v;const was=(t.appr||[]).find(y=>y.id===p2)?.ok;let all=false;
    edit(openId,x=>{x.appr=(x.appr||[]).map(y=>y.id===p2?{...y,ok:!y.ok}:y);all=x.appr.filter(y=>person(y.id)).every(y=>y.ok)},(was?'أُلغي اعتماد: ':'اعتمد: ')+(person(p2)?.name||''));
    if(all&&!was){edit(openId,()=>{},'اكتمل الاعتماد',true);toast('اكتمل الاعتماد على «'+t.title+'»')}renderDetail();return}
  if(act==='pown'){recEdit(x=>x.owner=a.dataset.v,'المسؤول: '+(person(a.dataset.v)?.name||''));renderDetail();return}
  if(act==='prm'){recEdit(x=>x.ppl=(x.ppl||[]).filter(i=>i!==a.dataset.v));renderDetail();return}
  if(act==='dpri'){recEdit(x=>x.pri=+a.dataset.v,'الأولوية: '+PRI(+a.dataset.v));renderDetail();return}
  if(act==='drem'){const m=+a.dataset.v;recEdit(x=>{const s=new Set(x.rem||[]);s.has(m)?s.delete(m):s.add(m);x.rem=[...s];if(!x.due&&x.rem.length)x.due=today()});renderDetail();return}
  if(act==='dremc'){promptBox('تذكير مخصص','كم دقيقة قبل الموعد؟','',v=>{const m=parseInt(nd(v),10);if(m>0){recEdit(x=>{x.rem=[...new Set([...(x.rem||[]),m])];if(!x.due)x.due=today()});renderDetail()}},{type:'number',ph:'مثلاً: 120'});return}
  if(act==='sdel'){recEdit(x=>x.steps=x.steps.filter(s=>s.id!==a.dataset.s));renderDetail();return}
  if(act==='ladd'){addLinkFromInput();return}
  if(act==='lrm'){const i=+a.dataset.v;recEdit(x=>x.links=(x.links||[]).filter((_,j)=>j!==i));renderDetail();return}
  if(act==='ddup'){applyTaskAction([openId],'dup');return}
  if(act==='darch'){const id2=openId;closeDetail();applyTaskAction([id2],'arch');return}
  if(act==='drestore'){restore(openId);renderDetail();return}
  if(act==='ddel'){const id2=openId;if(!t.deleted)closeDetail();applyTaskAction([id2],'del');return}
});
function addLinkFromInput(){const i=$('#dLink');let u=i.value.trim();if(!u)return;i.value='';if(!/^https?:\/\//i.test(u))u='https://'+u;try{const x=new URL(u);recEdit(t=>t.links=[...(t.links||[]),{u:x.href,n:x.hostname+(x.pathname.length>1?x.pathname.slice(0,30):'')}],'أُضيف رابط');renderDetail()}catch(e){toast('الرابط غير صحيح')}}
function decide(id,v,btn){
  const t=S.t[id];if(!t)return;const wk=weekStart(today());
  if(v==='carry'){edit(id,x=>{x.due=addD(wk,7+(x.due?((parseD(x.due).getDay()+1)%7):0));x.rv=wk;if(x.status==='postponed')x.status='new'},'رُحّلت للأسبوع القادم');toast('رُحّلت للأسبوع القادم');return}
  if(v==='date'){datePick(d=>{edit(id,x=>{x.due=d;x.rv=wk;if(x.status==='postponed')x.status='new'},'أُعيدت جدولتها: '+fDM.format(parseD(d)))},t.due);return}
  if(v==='keep'){edit(id,x=>x.rv=wk,'رُوجعت وبقيت كما هي');return}
  if(v==='cancel'){edit(id,x=>{x.status='cancelled';x.doneAt=Date.now();x.rv=wk},'أُلغيت في المراجعة');toast('أُلغيت «'+t.title+'»');return}
  if(v==='assign'){const P=people();popMenu(btn,(P.length?P.map(p=>`<button data-m="${esc(p.id)}">${ic('user')}${esc(p.name)}</button>`).join(''):'<div class="mt">لا أشخاص بعد</div>')+'<hr><button data-m="__new">'+ic('plus')+'شخص جديد…</button>',m=>{
    const go=pp=>{if(!pp)return;edit(id,x=>{x.owner=pp.id;x.status='waiting';x.waitFor=pp.name;x.rv=wk},'حُوّلت إلى '+pp.name);toast('حُوّلت إلى '+pp.name)};
    if(m==='__new')promptBox('شخص جديد','الاسم','',n=>go(addPerson(n)));else go(person(m))});return}
}
document.addEventListener('change',e=>{
  const el=e.target;
  if(['fdue','fpri','fst','fper','fpid','fsort'].includes(el.id)){
    if(el.id==='fdue')F.due=el.value;if(el.id==='fpri')F.pri=+el.value;if(el.id==='fst')F.st=el.value;if(el.id==='fper')F.per=el.value;if(el.id==='fpid')F.pid=el.value;if(el.id==='fsort'){ui.sort=el.value;saveUi()}
    render();return}
  if(!openId||!el.closest('#detail'))return;
  if(el.dataset.act==='dpick'){const v=el.value;recEdit(x=>{const s=new Set(x.pids||[]);el.checked?s.add(v):s.delete(v);x.pids=[...s]},(el.checked?'أُضيف مشروع: ':'أُزيل مشروع: ')+pname(v));renderDetail();return}
  if(el.dataset.act==='dpdone'){const c=setDone(openId,el.value,el.checked);if(c){closeDetail();render();toast('اكتملت في كل المشاريع، وأُنشئت التالية',null,()=>openDetail(c))}else renderDetail();return}
  if(el.dataset.act==='sdone'){edit(openId,x=>x.steps=x.steps.map(s=>s.id===el.dataset.s?{...s,d:el.checked}:s));renderDetail();return}
  if(el.classList.contains('stxt')){recEdit(x=>x.steps=x.steps.map(s=>s.id===el.dataset.s?{...s,t:el.value}:s));return}
  if(el.id==='dTitle'){const v=el.value.trim();if(v&&v!==S.t[openId].title)recEdit(x=>x.title=v,'العنوان: '+v);return}
  if(el.id==='dNotes'){recEdit(x=>x.notes=el.value);return}
  if(el.id==='dWait'){edit(openId,x=>x.waitFor=el.value.trim());return}
  if(el.id==='dSec'){recEdit(x=>x.sec=el.value.trim());return}
  if(el.id==='dDue'){edit(openId,x=>{x.due=el.value;if(x.status==='postponed'&&el.value)x.status='new'},el.value?'الموعد: '+fDM.format(parseD(el.value)):'أُزيل الموعد');renderDetail();return}
  if(el.id==='dStart'){edit(openId,x=>x.start=el.value);return}
  if(el.id==='dTime'){recEdit(x=>{x.time=el.value;if(el.value&&!x.due)x.due=today()});renderDetail();return}
  if(el.id==='dType'){recEdit(x=>x.type=el.value==='appt'?'appt':'',el.value==='appt'?'صارت موعداً':'صارت مهمة');renderDetail();return}
  if(el.id==='dOwner'){recEdit(x=>x.owner=el.value,el.value?'المسؤول: '+(person(el.value)?.name||''):'أُزيل المسؤول');renderDetail();return}
  if(el.id==='dRemEvery'){recEdit(x=>x.remEvery=el.checked?60:0);return}
  if(el.id==='dRepN'||el.id==='dRepU'){const n=Math.max(1,parseInt(nd($('#dRepN').value),10)||1),u=$('#dRepU').value;recEdit(x=>{x.repN=n;x.repU=u});renderDetail();return}
});
document.addEventListener('input',e=>{if(e.target.id==='fq'){F.q=e.target.value;render()}});
document.addEventListener('keydown',e=>{
  const tg=e.target,typing=tg.closest?.('input,textarea,select,[contenteditable]');
  if(tg.id==='dStep'&&e.key==='Enter'){const v=tg.value.trim();if(!v)return;e.preventDefault();tg.value='';recEdit(x=>x.steps=[...(x.steps||[]),{id:nid(),t:v,d:false}]);renderDetail();setTimeout(()=>$('#dStep')?.focus(),0);return}
  if(tg.id==='dTitle'&&e.key==='Enter'){e.preventDefault();tg.blur();return}
  if(tg.id==='dLink'&&e.key==='Enter'){e.preventDefault();addLinkFromInput();return}
  if(tg.id==='dPerson'&&e.key==='Enter'){e.preventDefault();const p=addPerson(tg.value);if(!p)return;tg.value='';if(!(S.t[openId].ppl||[]).includes(p.id))recEdit(x=>{x.ppl=[...(x.ppl||[]),p.id];if(!x.owner)x.owner=p.id},'أُضيف: '+p.name);renderDetail();setTimeout(()=>$('#dPerson')?.focus(),0);return}
  if(e.key==='Escape'){if(document.querySelector('.menu')){closeMenu();return}if(document.querySelector('.gsearch')){document.querySelector('.gsearch').remove();return}if(document.querySelector('.modal')){document.querySelector('.modal').close?.()||document.querySelector('.modal').remove();return}if(openId){closeDetail();render();return}if(UI.sel){UI.sel=null;render();return}$('#side').classList.remove('open');return}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch();return}
  if(typing||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='/'){e.preventDefault();openSearch();return}
  if(e.key==='n'||e.key==='ى'||e.key==='ن'){if(!$('#qa').hidden){e.preventDefault();ui.qaMode='task';saveUi();renderQaMode();qIn.focus()}return}
  if(e.key==='m'){if(!$('#qa').hidden){e.preventDefault();ui.qaMode='note';saveUi();renderQaMode();qIn.focus()}return}
  if(e.key==='?'){shortcutsHelp();return}
  const map={'1':'home','2':'today','3':'planned','4':'cal','5':'all','6':'notes','7':'review'};
  if(map[e.key]){location.hash=map[e.key];return}
  if(e.key==='['){ui.sideHidden=!ui.sideHidden;saveUi();render()}
});
function shortcutsHelp(){
  const k=[['N','مهمة جديدة'],['M','ملاحظة جديدة'],['/ أو Ctrl+K','بحث شامل'],['1 – 7','التنقل بين الشاشات'],['[','إظهار وإخفاء القائمة'],['Esc','إغلاق'],['زر الفأرة الأيمن','الإجراءات السريعة على المهمة'],['?','هذه القائمة']];
  modal({title:'اختصارات لوحة المفاتيح',body:`<div class="facts" style="display:grid;grid-template-columns:auto 1fr;gap:10px 16px">${k.map(([a,b])=>`<span class="kbd">${esc(a)}</span><span>${esc(b)}</span>`).join('')}</div>`});
}
function labelDialog(v){
  const k=['company','general','personal'].includes(v)?v:'general';
  promptBox('تعديل الاسم',C.L_NAMES[k],L(k),val=>{const labels={...(S.meta.labels||{})};if(val&&val!==DEF_L[k])labels[k]=val;else delete labels[k];putMeta({labels});render()},{ph:DEF_L[k]});
}
function savedFilters(btn){
  const sv=S.meta.filters||[];
  popMenu(btn,`<div class="mt">الفلاتر المحفوظة</div>${sv.map((f,i)=>`<div class="mi" style="padding:0"><button data-m="ap:${i}" style="flex:1">${ic('tag')}${esc(f.name)}</button><button data-m="rm:${i}" style="width:40px;justify-content:center" aria-label="حذف">${ic('x')}</button></div>`).join('')||'<div class="mt" style="font-weight:400">لا يوجد. اضبط الفلاتر ثم احفظها هنا.</div>'}<hr><button data-m="save" ${fActive()?'':'disabled style="opacity:.5"'}>${ic('plus')}حفظ الفلاتر الحالية</button>`,m=>{
    if(m==='save'){promptBox('حفظ الفلتر','اسم الفلتر','',n=>{if(!n)return;putMeta({filters:[...sv,{name:n,view:ui.view,F:{...F},sort:ui.sort}]});toast('حُفظ الفلتر «'+n+'»');render()},{ph:'مثلاً: عاجل لبرج الأعمال'});return}
    const [k,i]=m.split(':');const f=sv[+i];if(!f)return;
    if(k==='rm'){putMeta({filters:sv.filter((_,j)=>j!==+i)});render();return}
    Object.assign(F,{q:'',due:'all',pri:0,st:'all',per:'',pid:''},f.F);if(f.sort)ui.sort=f.sort;if(f.view&&viewInfo(f.view))location.hash=f.view;render()});
}

/* ---------- الإضافة السريعة ---------- */
const qIn=$('#qaIn');
function renderQaMode(){
  $$('[data-qm]').forEach(b=>{const on=b.dataset.qm===ui.qaMode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  qIn.placeholder=ui.qaMode==='note'?'اكتب ملاحظة أو فكرة… السطر الأول عنوانها':(isPhone()?'مهمة جديدة…':'أضف مهمة… مثلاً: اتصل بالمورد غداً 10 صباحاً #2 عاجل');
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-qm]');if(!b)return;ui.qaMode=b.dataset.qm;saveUi();renderQaMode();preview();qIn.focus()});
function viewDefaults(){
  const v=ui.view;
  if(v.startsWith('p-'))return{scope:'some',pids:[v.slice(2)]};
  if(v==='general')return{scope:'all',mode:'each'};
  if(v==='personal')return{scope:'personal'};
  if(v==='family')return{scope:'family'};
  if(v==='today')return{scope:'company',due:today()};
  return{scope:'company'};
}
function quickToTask(r){
  const o={...viewDefaults(),title:r.title};
  if(r.tags.length){
    if(r.tags.some(x=>x.scope==='all')){o.scope='all';o.mode='each';o.pids=[]}
    else if(r.tags.some(x=>x.pid)){o.scope='some';o.pids=[...new Set(r.tags.filter(x=>x.pid).map(x=>x.pid))];o.mode='each'}
    else{const s=r.tags.find(x=>x.scope);if(s){o.scope=s.scope;o.pids=[]}}
  }else if(r.forced){Object.assign(o,r.forced)}
  if(r.due)o.due=r.due;if(r.time)o.time=r.time;if(r.pri)o.pri=r.pri;if(r.rep){o.rep=r.rep;if(r.repN){o.repN=r.repN;o.repU=r.repU}if(r.repDays)o.repDays=r.repDays}if(r.type)o.type=r.type;
  if(r.time&&!o.rem)o.rem=S.meta.defRem===false?[]:[0];
  return o;
}
UI.quickToTask=quickToTask;
let qForced=null,qWarned='',qAns={},qAsked='';
const parseQ=v=>{const r=C.applyAnswers(parseQuick(v),qAns);r.forced=qForced;return r};
const openAsks=r=>(r.ask||[]).filter(a=>!a.done);
function preview(){
  const v=qIn.value.trim();if(!v){$('#qprev').innerHTML='';return}
  if(ui.qaMode==='note'){$('#qprev').innerHTML=`<span class="chip pill">${ic('note')}ملاحظة في ${esc(scopeText(viewDefaults())[2])}</span>`;return}
  const r=parseQ(v);const o=quickToTask(r);const ch=[`<span class="chip pill">${scopeChip(o)}</span>`];
  if(o.type==='appt')ch.push(`<span class="chip pill">${ic('clock')}موعد</span>`);
  const dl=dueLabel(o);if(dl)ch.push(`<span class="chip pill ${dl.c}">${ic('cal')}${esc(dl.x)}</span>`);
  if(o.pri)ch.push(`<span class="chip pill p${o.pri}">${ic('flag')}${esc(PRI(o.pri))}</span>`);
  if(o.rep)ch.push(`<span class="chip pill">${ic('rep')}${esc(repText(o))}</span>`);
  if(r.ppl)ch.push(`<span class="chip pill">${ic('user')}${esc(r.ppl.map(x=>x.id?person(x.id).name:x.name+' (جديد)').join('، '))}</span>`);
  if(r.bad)ch.push(`<span class="chip pill late">لا يوجد مشروع «${esc(r.bad)}»</span>`);
  if(!r.tags.length&&!qForced)for(const s of r.sug.slice(0,3))ch.push(`<span class="chip pill sug" data-sug='${esc(JSON.stringify(s.pid?{scope:'some',pids:[s.pid]}:{scope:s.scope}))}'>هل تقصد ${esc(s.t)}؟</span>`);
  if(qForced)ch.push(`<button class="chip pill" data-unsug>${ic('x')}إلغاء الاقتراح</button>`);
  ch.push(askChips(r,qAns));
  $('#qprev').innerHTML=ch.join('');
}
document.addEventListener('pointerdown',e=>{const an=e.target.closest('#qprev [data-ans]');if(an){e.preventDefault();qAns={...qAns,[an.dataset.ans]:an.dataset.v};preview();qIn.focus();return}const s=e.target.closest('[data-sug]');if(s){e.preventDefault();qForced=JSON.parse(s.dataset.sug);preview();qIn.focus()}const u=e.target.closest('[data-unsug]');if(u){e.preventDefault();qForced=null;preview()}});
let acItems=[],acIdx=0,acTok=null;
function hideAc(){$('#ac').hidden=true;acItems=[];acTok=null;$('#qprev').style.visibility=''}
function showAc(){
  if(ui.qaMode==='note'){hideAc();return}
  const pos=qIn.selectionStart??qIn.value.length;const before=qIn.value.slice(0,pos);
  const m=before.match(/(^|\s)([#@])([^\s#@]*)$/);if(!m){hideAc();return}
  const sym=m[2],q=nd(m[3]),k=norm(q);acTok={start:pos-m[3].length-1,end:pos};
  let it=[];
  if(sym==='#'){
    const nums=pnums();
    it=[{t:L('company'),ins:'#'+L('company').replace(/\s+/g,'_'),i:'co'},{t:L('all'),ins:'#الكل',i:'stack'},{t:L('personal'),ins:'#شخصي',i:'user'},{t:L('family'),ins:'#عائلة',i:'home'}]
      .filter(x=>!k||norm(x.t).startsWith(k)||(k==='كل'&&x.i==='stack'))
      .concat(projects().filter(p=>!k||String(nums[p.id]).startsWith(q)||norm(p.name).startsWith(k)||p.name.split(/\s+/).some(w=>norm(w).startsWith(k))||initials(p.name).startsWith(k)||norm(p.name).includes(k))
        .map(p=>({t:p.name,ins:'#'+nums[p.id],dot:p.color,n:nums[p.id]})));
    if(/^\d+$/.test(q))it.sort((a,b)=>(b.n===+q)-(a.n===+q));
  }else{
    it=people().filter(p=>!k||norm(p.name).startsWith(k)||norm(p.name).includes(k)).map(p=>({t:p.name,ins:'@'+p.name.replace(/\s+/g,'_'),i:'user'}));
    if(q&&!people().some(p=>norm(p.name)===k))it.push({t:'إضافة «'+q.replace(/_/g,' ')+'» كشخص جديد',ins:'@'+q,i:'plus'});
  }
  it=it.slice(0,8);acItems=it;acIdx=0;
  const box=$('#ac');
  if(!it.length){box.innerHTML=`<div class="hint">${sym==='#'?'لا يوجد مشروع بهذا الاسم أو الرقم':'اكتب اسم الشخص'}</div>`;box.hidden=false;return}
  box.innerHTML=it.map((x,i)=>`<button type="button" data-ac="${i}" class="${i===0?'on':''}">${x.dot?`<span class="dot" style="background:${esc(x.dot)}"></span>`:ic(x.i)}<span>${esc(x.t)}</span>${x.n?`<span class="k">#${x.n}</span>`:''}</button>`).join('')+(sym==='#'?'<div class="hint">اكتب رقم المشروع أو أول حروفه</div>':'');
  box.hidden=false;$('#qprev').style.visibility='hidden';
}
function pickAc(i){
  const x=acItems[i];if(!x||!acTok)return;const v=qIn.value;
  qIn.value=v.slice(0,acTok.start)+x.ins+' '+v.slice(acTok.end).replace(/^\s+/,'');const c=acTok.start+x.ins.length+1;qIn.focus();qIn.setSelectionRange(c,c);hideAc();preview();
}
$('#ac').addEventListener('pointerdown',e=>{const b=e.target.closest('[data-ac]');if(!b)return;e.preventDefault();pickAc(+b.dataset.ac)});
qIn.addEventListener('input',()=>{if(!qIn.value.trim()){qForced=null;qAns={}}qWarned='';preview();showAc()});
qIn.addEventListener('keydown',e=>{
  if($('#ac').hidden||!acItems.length){if(e.key==='Escape'){hideAc();qIn.blur()}return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();acIdx=(acIdx+(e.key==='ArrowDown'?1:-1)+acItems.length)%acItems.length;$$('#ac [data-ac]').forEach((b,i)=>b.classList.toggle('on',i===acIdx))}
  else if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();const x=acItems[acIdx],q=acTok?nd(qIn.value.slice(acTok.start+1,acTok.end)):'';
    const exact=e.key==='Enter'&&q&&x&&(String(x.n)===q||norm(x.t)===norm(q.replace(/_/g,' ')));pickAc(acIdx);if(exact)$('#qa').requestSubmit()}
  else if(e.key==='Escape'){e.preventDefault();hideAc()}
});
qIn.addEventListener('blur',()=>setTimeout(hideAc,150));
$('#qa').addEventListener('submit',e=>{
  e.preventDefault();const v=qIn.value.trim();if(!v)return;hideAc();
  if(ui.qaMode==='note'){const lines=v.split(/\n/);const d=viewDefaults();const n=newNote({title:lines[0].slice(0,120),html:'',scope:d.scope==='all'?'company':d.scope,pids:d.pids||[]});qIn.value='';preview();toast('حُفظت الملاحظة',()=>hardDrop('n',n.id),()=>{location.hash='n-'+n.id});return}
  const r=parseQ(v);if(!r.title){toast('اكتب عنوان المهمة');return}
  const pend=openAsks(r);if(pend.length&&qAsked!==v){qAsked=v;preview();toast(pend[0].q+' اختر من الشريط، أو اضغط إضافة مرة أخرى للحفظ كما هو.');return}
  if(r.bad&&qWarned!==v){qWarned=v;toast('لا يوجد مشروع «'+r.bad+'». اختر من القائمة، أو اضغط إضافة مرة أخرى للحفظ دون مشروع.');return}
  const o=quickToTask(r);if(o.scope==='some'&&!o.pids.length)o.scope='company';
  if(r.ppl){const ap=[];for(const x of r.ppl){const p=x.id?person(x.id):addPerson(x.name);if(p&&!ap.includes(p.id))ap.push(p.id)}o.ppl=ap;o.owner=ap[0]}
  const t=newTask({...o,order:-Date.now()/1e3});qIn.value='';qForced=null;qWarned='';qAns={};qAsked='';preview();
  const shown=sectionsFor(ui.view).secs.some(s=>s.ts.some(x=>x.id===t.id))||ui.view==='home';
  toast((shown?'أُضيفت «'+t.title+'»':'أُضيفت إلى '+scopeText(t)[2]),()=>hardDrop('t',t.id),()=>openDetail(t.id,ui.view.startsWith('p-')?ui.view.slice(2):null));
});

/* ---------- التنقل ---------- */
function route(){
  const h=decodeURIComponent(location.hash.slice(1));
  if(h&&viewInfo(h)){if(ui.view!==h){UI.sel=null;revPick=null}ui.view=h}
  saveUi();$('#side').classList.remove('open');if(innerWidth<1280||!openId)closeDetail();window.scrollTo(0,0);render();
}
addEventListener('hashchange',()=>{backGuard=false;route()});

/* ---------- زر الرجوع في الجوال ----------
   كل طبقة تُفتح فوق الصفحة (قائمة، نافذة، بحث، قائمة جانبية، تفاصيل مهمة، قسم في الإعدادات)
   تضيف خطوة في سجل المتصفح، فيغلقها زر الرجوع بدل الخروج من التطبيق. */
let backGuard=false,backSkip=false,backQ=false;
const layerOpen=()=>!!(document.querySelector('.menu,.modal,.gsearch')||$('#side').classList.contains('open')||openId||(ui.view==='settings'&&ui.setOpen));
function closeTopLayer(){
  if(document.querySelector('.menu')){closeMenu();return true}
  const ms=[...document.querySelectorAll('.modal:not([data-menu-scrim])')];if(ms.length){const m=ms[ms.length-1];m.close?m.close():m.remove();return true}
  const g=document.querySelector('.gsearch');if(g){g.remove();return true}
  if($('#side').classList.contains('open')){$('#side').classList.remove('open');return true}
  if(openId){closeDetail();return true}
  if(ui.view==='settings'&&ui.setOpen){ui.setOpen=false;saveUi();render();scrollTo(0,0);return true}
  return false;
}
function syncBack(){backQ=false;
  if(!isPhone())return;
  const open=layerOpen();
  if(open&&!backGuard){history.pushState({mtg:1},'');backGuard=true}
  else if(!open&&backGuard){backGuard=false;if(history.state?.mtg){backSkip=true;history.back()}}
}
const queueBack=()=>{if(!backQ){backQ=true;setTimeout(syncBack,0)}};
new MutationObserver(queueBack).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
addEventListener('popstate',()=>{
  if(backSkip){backSkip=false;return}
  /* خطوة فارغة بقيت من طبقة أُغلقت بالتنقل إلى صفحة أخرى: نتخطاها حتى لا يحتاج الرجوع ضغطتين */
  if(!backGuard){if(isPhone()&&history.state?.mtg&&!layerOpen()){backSkip=true;history.back()}return}
  backGuard=false;closeTopLayer();queueBack();
});
document.addEventListener('click',e=>{if(e.target.closest('.side a'))$('#side').classList.remove('open')});
addEventListener('scroll',()=>$('#top').classList.toggle('sc',scrollY>4),{passive:true});
/* سحب الشاشة من الحافة اليمنى يفتح القائمة الجانبية وهي تتبع الإصبع، وسحبها إلى اليمين يغلقها */
(()=>{const EDGE=56;let st=null;const side=()=>$('#side');
  const end=()=>{if(!st)return;const s=side(),need=Math.min(70,st.w*.3);s.style.transition='';s.style.transform='';
    if(st.lock==='x'){if(!st.open&&st.dx<-need)s.classList.add('open');else if(st.open&&st.dx>need)s.classList.remove('open')}st=null};
  const move=e=>{if(!st)return;const t=e.touches[0],dx=t.clientX-st.x,dy=t.clientY-st.y;
    if(st.lock===null){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;st.lock=Math.abs(dx)>Math.abs(dy)*1.2?'x':'y';if(st.lock==='y'){st=null;return}side().style.transition='none'}
    if(e.cancelable)e.preventDefault();st.dx=dx;const off=Math.min(st.w*1.05,Math.max(0,st.open?dx:st.w+dx));side().style.transform=`translateX(${off}px)`};
  addEventListener('touchstart',e=>{st=null;if(!isPhone()||e.touches.length!==1||store.mode==='signedout')return;const t=e.touches[0],s=side(),open=s.classList.contains('open');
    if(document.querySelector('.menu,.modal,.gsearch')||openId)return;
    if(!open&&(t.clientX<innerWidth-EDGE||e.target.closest('.fpanel,.tabs,.ntb,input,textarea,[contenteditable]')))return;
    if(open&&!(s.contains(e.target)||e.target.closest('.sscrim')))return;
    st={x:t.clientX,y:t.clientY,open,dx:0,lock:null,w:s.offsetWidth};
    /* أحداث اللمس تصل دائماً للعنصر الذي بدأت عليه، حتى لو أُعيد رسم الصفحة تحته، لا للصفحة */
    const el=e.target,off=()=>{el.removeEventListener('touchmove',move);el.removeEventListener('touchend',off);el.removeEventListener('touchcancel',off);end()};
    el.addEventListener('touchmove',move,{passive:false});el.addEventListener('touchend',off);el.addEventListener('touchcancel',off)},{passive:true});
})();
addEventListener('online',()=>syncRender());addEventListener('offline',()=>syncRender());
let rzT;addEventListener('resize',()=>{clearTimeout(rzT);rzT=setTimeout(()=>{renderQaMode();if(openId)renderDetail()},200)});
let installEvt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;$('#instBtn').hidden=false});
addEventListener('appinstalled',()=>{installEvt=null;$('#instBtn').hidden=true;toast('ثُبّت التطبيق على هذا الجهاز')});
if('serviceWorker' in navigator&&!/[?&]nosw/.test(location.search)){
  /* عند اكتمال تنزيل نسخة جديدة يُعاد تحميل الصفحة مرة واحدة. إن كنت تكتب أو أمامك نافذة مفتوحة ننتظر حتى تنتهي، ولو انتقلت لتطبيق آخر؛ والنسخة الجديدة تظهر على أي حال عند الفتح التالي */
  let hadSW=!!navigator.serviceWorker.controller,due=false;
  const busy=()=>noteGuard()||typing()||!!openId||!!qIn.value.trim()||!!document.querySelector('.modal,.menu')||!!document.activeElement?.closest?.('#detail input,#detail textarea');
  const swap=()=>{if(due&&!busy()){due=false;location.reload()}};
  /* أول تثبيت لا يحتاج إعادة تحميل، وما بعده نسخة جديدة */
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!hadSW){hadSW=true;return}if(due)return;due=true;swap();setInterval(swap,3000)});
  document.addEventListener('visibilitychange',()=>setTimeout(swap,300));
  addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{r.update().catch(()=>{});document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})}).catch(()=>{}));
}
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.open){location.hash='today';setTimeout(()=>openDetail(e.data.open),100)}});

/* حذف نهائي تلقائي لما مضى عليه ٣٠ يوماً في المحذوفات */
function purgeTrash(){if(store.mode!=='db'||!store.ready)return;const lim=Date.now()-30*864e5;for(const t of allTasks())if(t.deleted&&t.deleted<lim)hardDrop('t',t.id);for(const n of allNotes())if(n.deleted&&n.deleted<lim)hardDrop('n',n.id)}

loadLocal();
const h0=decodeURIComponent(location.hash.slice(1));if(h0&&viewInfo(h0))ui.view=h0;
render();
let purged=false;
/* تحديثات المزامنة تُجمع في رسمة واحدة، وتنتظر رفع الإصبع: لو رُسمت الصفحة أثناء اللمس لاستُبدل الزر تحته وضاعت الضغطة أو السحبة */
let held=0,syncDue=false,syncT=0;
const holding=()=>held&&Date.now()-held<4000;
/* وحقل يُكتب فيه داخل الصفحة لا يُستبدل حتى يخرج منه المؤشر، وإلا ضاع النص وأُغلقت لوحة المفاتيح */
const typing=()=>{const a=document.activeElement;return!!a&&$('#content').contains(a)&&a.matches('input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]')};
const syncRender=()=>{syncDue=true;if(!syncT)syncT=setTimeout(function go(){if(holding()||typing()){if(typing())renderSync();syncT=setTimeout(go,holding()?120:400);return}syncT=0;if(syncDue){syncDue=false;render()}},16)};
UI.syncRender=syncRender;
addEventListener('pointerdown',()=>{held=Date.now()},true);
for(const t of ['pointerup','touchend','touchcancel'])addEventListener(t,e=>{if(!e.touches?.length)setTimeout(()=>{held=0},60)},true);
addEventListener('pointercancel',e=>{if(e.pointerType!=='touch')held=0},true);
connect(()=>{pushStart();syncRender();if(!purged&&store.ready){purged=true;setTimeout(purgeTrash,3000)}});
startReminders();
const oid=new URLSearchParams(location.search).get('open');if(oid){
  /* الفتح من الإشعار: قد تتأخر البيانات على جوال بطيء أو قبل الدخول */
  const t0=Date.now();const go=()=>{if(S.t[oid]&&store.ready){if(!openId)openDetail(oid);return}if(Date.now()-t0<6e4)setTimeout(go,300)};setTimeout(go,300)}
export {match,sortT,sectionsFor,viewInfo,closeDetail,renderDetail};
/* التطبيق المفتوح منذ الأمس: تتحدث «اليوم» و«متأخرة» عند تغيّر التاريخ أو العودة للتطبيق */
let shownDay=today();
const dayTick=()=>{if(!document.hidden&&today()!==shownDay){shownDay=today();syncRender()}};
setInterval(dayTick,60000);document.addEventListener('visibilitychange',dayTick);
takeShared();
window.__started?.();
