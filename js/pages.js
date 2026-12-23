/* مهامي: التقويم والملاحظات والعائلة والإعدادات والبحث والتذكيرات */
import {$,$$,esc,ic,nid,clone,S,ui,F,L,DEF_L,L_NAMES,saveUi,today,addD,addM,diffD,parseD,ymd,pad,fW,fWs,fDM,fDMs,fFull,fMY,fTime,ago,tasksN,weekStart,
  projects,pname,pnums,people,person,allTasks,live,pidsOf,isMulti,isDone,isClosed,isOpen,doneIn,inProject,isLate,pri,PRI,
  put,hardDrop,putMeta,edit,addLog,addPerson,newTask,REP,repText,occurrences,scopeText,scopeChip,dueLabel,parseQuick,applyAnswers,norm,nd,
  newNote,editN,allNotes,liveN,noteText,PSTAT,COLORS,openTasks,normTask,ST_KEYS,remKey,remBase,reminderBody} from './core.js';
import {store,updateFamName,canPurge,retryFailed,dropFailed,login,logout,createFamily,inviteFamily,uninvite,leaveFamily,removeMember,wipeAll} from './store.js';
import {UI,toast,modal,confirmBox,promptBox,popMenu,rowHtml,sanitize,isPhone} from './ui.js';
import {noteCard,DASH,dashCfg,sortT,askChips} from './shared.js';
import {push,pushHtml,pushLogout,pushEnable,pushDisable,pushTest,followDialog} from './extra.js';

/* =================== التقويم =================== */
function evItems(from,to){
  const out=[];const T=today();
  for(const t of allTasks()){if(!live(t)||!t.due)continue;
    if(t.due>=from&&t.due<=to)out.push({t,d:t.due,ghost:false});
    for(const d of occurrences(t,from,to))out.push({t,d,ghost:true});}
  return out.sort((a,b)=>(a.d+(a.t.time||'99')).localeCompare(b.d+(b.t.time||'99')));
}
const evColor=t=>t.scope==='some'&&pidsOf(t).length===1?S.p[pidsOf(t)[0]].color:t.scope==='family'?'var(--warn)':t.scope==='personal'?'var(--vio)':t.scope==='all'?'var(--vio)':'var(--ink2)';
function evHtml(e,full){const t=e.t,dn=isClosed(t);return `<div class="ev ${e.ghost?'gh':''} ${dn?'dn2':''} ${!e.ghost&&isLate(t)?'late':''} ${t.type==='appt'?'appt':''}" style="--ec:${evColor(t)}" data-id="${esc(t.id)}" data-act="open" title="${esc(t.title)}">${t.time&&full!==false?esc(fTime(t.time))+' ':''}${esc(t.title)}${e.ghost?' ↻':''}</div>`}
export function calendarHtml(){
  const mode=ui.calMode||'month';const T=today();let cd=ui.calDate||T;
  const modes=[['month','شهر'],['week','أسبوع'],['day','يوم'],['agenda','قائمة']];
  let title='',body='';
  if(mode==='month'){
    const d=parseD(cd);const first=ymd(new Date(d.getFullYear(),d.getMonth(),1));const start=weekStart(first);const last=ymd(new Date(d.getFullYear(),d.getMonth()+1,0));
    const end=addD(weekStart(last),6);const evs=evItems(start,end);const by={};for(const e of evs)(by[e.d]=by[e.d]||[]).push(e);
    title=fMY.format(d);const ph=isPhone(),max=3;const sel=ui.calSel&&ui.calSel>=start&&ui.calSel<=end?ui.calSel:(T>=first&&T<=last?T:first);
    let cells='';for(let x=start;x<=end;x=addD(x,1)){const es=by[x]||[];const out=parseD(x).getMonth()!==d.getMonth();
      cells+=`<div class="day ${out?'out':''} ${x===T?'tod':''} ${ph&&x===sel?'sel':''}" data-act="calday" data-v="${x}" ${ph?`role="button" tabindex="0" aria-label="${parseD(x).getDate()} — ${esc(fFull.format(parseD(x)))}، ${es.length} عنصر"`:`title="${esc(fFull.format(parseD(x)))}"`}><span class="dn">${parseD(x).getDate()}</span>${ph?(es.length?`<span class="dots">${es.slice(0,4).map(e=>`<i style="--ec:${evColor(e.t)}" class="${e.ghost?'gh':''}"></i>`).join('')}</span>`:''):es.slice(0,max).map(e=>evHtml(e,true)).join('')+(es.length>max?`<span class="more-ev">+${es.length-max}</span>`:'')}</div>`}
    body=`<div class="month ${ph?'mdots':''}">${[6,0,1,2,3,4,5].map(i=>`<div class="wd">${esc(fWs.format(new Date(2024,0,7+i)))}</div>`).join('')}${cells}</div>`;
    if(ph){const es=by[sel]||[];body+=`<div class="dayh ${sel===T?'tod':''}" style="display:flex;align-items:center;gap:8px;margin:12px 0 8px"><span style="flex:1">${sel===T?'اليوم · ':''}${esc(fFull.format(parseD(sel)))}</span><button class="btn sm" data-act="caladd" data-v="${sel}">${ic('plus')}إضافة</button></div>${es.length?`<div class="list" data-nodrag="1">${es.map(e=>e.ghost?`<div class="row" style="opacity:.6"><span class="chk">${ic('rep')}</span><div class="rbody" data-act="open" data-id="${esc(e.t.id)}"><div class="rt">${esc(e.t.title)}</div><div class="meta"><span class="chip">تكرار متوقع ${e.t.time?'· '+esc(fTime(e.t.time)):''}</span></div></div></div>`:rowHtml(e.t,null,{nodrag:1})).join('')}</div>`:'<div class="empty" style="padding:14px">لا شيء في هذا اليوم.</div>'}`}
  }else if(mode==='week'){
    const ws=weekStart(cd);const we=addD(ws,6);const evs=evItems(ws,we);title=fDM.format(parseD(ws))+' – '+fDM.format(parseD(we));
    body=`<div class="week">${[0,1,2,3,4,5,6].map(i=>{const x=addD(ws,i);const es=evs.filter(e=>e.d===x);return `<div class="wcol ${x===T?'tod':''}"><h4><span>${esc(fW.format(parseD(x)))}</span><span>${parseD(x).getDate()}</span></h4><div class="evs">${es.map(e=>evHtml(e)).join('')}</div><button class="addd" data-act="caladd" data-v="${x}">+ إضافة</button></div>`}).join('')}</div>`;
  }else if(mode==='day'){
    const evs=evItems(cd,cd);title=fFull.format(parseD(cd));
    const allDay=evs.filter(e=>!e.t.time);const hrs=[];for(let h=6;h<=23;h++)hrs.push(h);
    body=`${allDay.length?`<div class="sec"><h2>طوال اليوم</h2><div class="list" data-nodrag="1">${allDay.map(e=>rowHtml(e.t,null,{nodrag:1})).join('')}</div></div>`:''}
<div class="tl">${hrs.map(h=>{const es=evs.filter(e=>e.t.time&&+e.t.time.slice(0,2)===h);return `<div class="h">${esc(fTime(pad(h)+':00'))}</div><div class="s">${es.map(e=>evHtml(e)).join('')}</div>`}).join('')}</div>
<div class="btns" style="margin-top:10px"><button class="btn sm" data-act="caladd" data-v="${cd}">${ic('plus')}إضافة في هذا اليوم</button></div>`;
  }else{
    const evs=evItems(T,addD(T,45));title='الأيام الخمسة والأربعون القادمة';
    const late=openTasks().filter(t=>t.due&&t.due<T);
    const days=[...new Set(evs.map(e=>e.d))];
    body=`<div class="agenda">${late.length?`<div class="dayh" style="color:var(--bad)">متأخرة (${late.length})</div><div class="list" data-nodrag="1">${late.map(t=>rowHtml(t,null,{nodrag:1})).join('')}</div>`:''}${days.map(d=>`<div class="dayh ${d===T?'tod':''}">${d===T?'اليوم · ':diffD(d,T)===1?'غداً · ':''}${esc(fFull.format(parseD(d)))}</div><div class="list" data-nodrag="1">${evs.filter(e=>e.d===d).map(e=>e.ghost?`<div class="row" style="opacity:.6"><span class="chk">${ic('rep')}</span><div class="rbody" data-act="open" data-id="${esc(e.t.id)}"><div class="rt">${esc(e.t.title)}</div><div class="meta"><span class="chip">تكرار متوقع ${e.t.time?'· '+esc(fTime(e.t.time)):''}</span></div></div></div>`:rowHtml(e.t,null,{nodrag:1})).join('')}</div>`).join('')||'<div class="empty">لا مواعيد قادمة.</div>'}</div>`;
  }
  return `<div class="calbar"><div class="seg">${modes.map(([k,x])=>`<button data-act="calmode" data-v="${k}" class="${mode===k?'on':''}">${x}</button>`).join('')}</div>
${mode!=='agenda'?`<button class="icb" data-act="calnav" data-v="-1" aria-label="السابق">${ic('chevr')}</button><button class="btn sm" data-act="calnav" data-v="0">اليوم</button><button class="icb" data-act="calnav" data-v="1" aria-label="التالي">${ic('chev')}</button>`:''}<b>${esc(title)}</b></div>${body}
<p class="note" style="margin-top:10px">${ic('rep','i').replace('class="i"','class="i" style="width:14px;height:14px;vertical-align:-2px"')} العناصر المنقطة تكرارات متوقعة للمهام المتكررة، وتُنشأ فعلياً عند إنجاز السابقة.</p>`;
}
function calNav(v){
  const mode=ui.calMode||'month';let cd=ui.calDate||today();
  if(v===0){cd=today();ui.calSel=cd}else if(mode==='month')cd=addM(cd,v);else if(mode==='week')cd=addD(cd,7*v);else cd=addD(cd,v);
  ui.calDate=cd;saveUi();UI.render();
}
/* الإضافة من التقويم: النافذة تبقى مفتوحة لإضافة عدة مهام لليوم نفسه، وتفهم ما يفهمه شريط الإضافة السريعة */
function addOnDate(d){
  const m=modal({title:'إضافة في '+fFull.format(parseD(d)),body:`<input class="inp" id="cdIn" aria-label="عنوان المهمة" placeholder="مثلاً: اجتماع مع المقاول 10 صباحاً #2" enterkeyhint="done"><div class="qprev" id="cdAsk" style="position:static"></div><div class="opts"><button class="opt on" data-ty="">مهمة</button><button class="opt" data-ty="appt">موعد</button></div><div class="plist" id="cdList" aria-live="polite" hidden></div>`,foot:`<button class="btn pri" data-y>إضافة</button><button class="btn" data-n>إغلاق</button>`});
  let ty='',ans={},asked='';m.querySelectorAll('[data-ty]').forEach(b=>b.onclick=()=>{ty=b.dataset.ty;m.querySelectorAll('[data-ty]').forEach(x=>x.classList.toggle('on',x===b))});
  const i=m.querySelector('#cdIn'),box=m.querySelector('#cdAsk'),list=m.querySelector('#cdList');setTimeout(()=>i.focus(),50);
  /* اليوم محدد من التقويم، فلا نسأل عن التاريخ */
  const parse=()=>{const r=applyAnswers(parseQuick(i.value.trim()),ans);r.ask=(r.ask||[]).filter(a=>!['day','date','nth'].includes(a.id));return r};
  const show=()=>{box.innerHTML=i.value.trim()?askChips(parse(),ans):''};
  i.oninput=()=>{if(!i.value.trim())ans={};asked='';show()};
  box.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-ans]');if(!b)return;e.preventDefault();ans={...ans,[b.dataset.ans]:b.dataset.v};show();i.focus()});
  const go=()=>{const v=i.value.trim();if(!v){i.focus();return}const r=parse();
    const open=r.ask.find(a=>!a.done);if(open&&asked!==v){asked=v;show();toast(open.q+' اختر، أو اضغط إضافة مرة أخرى للحفظ كما هو.');return}
    const o={...UI.quickToTask(r),title:r.title||v,due:d};if(ty)o.type=ty;if(o.scope==='some'&&!o.pids?.length)o.scope='company';
    if(r.ppl){const ap=[];for(const x of r.ppl){const p=x.id?person(x.id):addPerson(x.name);if(p&&!ap.includes(p.id))ap.push(p.id)}o.ppl=ap;o.owner=ap[0]}
    const t=newTask(o);i.value='';ans={};asked='';show();i.focus();
    list.hidden=false;list.insertAdjacentHTML('afterbegin',`<div class="prow">${ic('check')}<span style="flex:1;min-width:0">${esc(t.title)}${t.time?' · '+esc(fTime(t.time)):''}</span></div>`)};
  m.querySelector('[data-y]').onclick=go;m.querySelector('[data-n]').onclick=()=>m.close();i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};
}

/* =================== الملاحظات =================== */
let nFilter={q:'',scope:'',tag:''};
export function notesHtml(){
  const all=allNotes().filter(liveN);
  const tags=[...new Set(all.flatMap(n=>n.tags||[]))].sort();
  let ns=all.filter(n=>(!nFilter.scope||(nFilter.scope.startsWith('p:')?n.scope==='some'&&(n.pids||[]).includes(nFilter.scope.slice(2)):n.scope===nFilter.scope))&&(!nFilter.tag||(n.tags||[]).includes(nFilter.tag))&&(!nFilter.q||norm(noteText(n)+' '+(n.tags||[]).join(' ')).includes(norm(nFilter.q))));
  ns.sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0)||(b.updatedAt||0)-(a.updatedAt||0));
  const pinned=ns.filter(n=>n.pinned),rest=ns.filter(n=>!n.pinned);
  const o=(v,x)=>`<option value="${esc(v)}" ${nFilter.scope===v?'selected':''}>${esc(x)}</option>`;
  return `<div class="filters" style="margin-top:8px"><label class="search"><svg class="i"><use href="#i-search"/></svg><input id="nq" type="search" placeholder="بحث في الملاحظات" value="${esc(nFilter.q)}"></label>
<select class="fsel ${nFilter.scope?'on':''}" id="nscope" aria-label="نطاق الملاحظات">${o('','كل الملاحظات')}${o('company',L('company'))}${o('personal',L('personal'))}${o('family',L('family'))}${projects().map(p=>o('p:'+p.id,p.name)).join('')}</select>
${tags.length?`<select class="fsel ${nFilter.tag?'on':''}" id="ntag" aria-label="الوسم"><option value="">كل الوسوم</option>${tags.map(t=>`<option ${nFilter.tag===t?'selected':''}>${esc(t)}</option>`).join('')}</select>`:''}
<button class="btn sm" data-act="newnote" data-kind="list">${ic('cl')}قائمة تحقق جديدة</button>
${allNotes().some(n=>n.archived&&!n.deleted)?`<button class="btn sm ghost-b" data-act="narchived">${ic('archive')}المؤرشفة</button>`:''}</div>
${pinned.length?`<div class="sec"><h2>${ic('pin')}المثبتة</h2></div><div class="notes-g">${pinned.map(noteCard).join('')}</div>`:''}
${rest.length?`${pinned.length?'<div class="sec"><h2>الأخرى</h2></div>':''}<div class="notes-g">${rest.map(noteCard).join('')}</div>`:pinned.length?'':`<div class="empty">${ic('note')}${nFilter.q||nFilter.scope||nFilter.tag?'لا نتائج.':'لا ملاحظات بعد. بدّل الشريط إلى «ملاحظة» أو اضغط زر الإضافة.'}</div>`}`;
}
export function noteEditorHtml(n){
  const nums=pnums();
  const sc=n.scope==='some'?'p:'+((n.pids||[])[0]||''):n.scope;
  const o=(v,x)=>`<option value="${esc(v)}" ${sc===v?'selected':''}>${esc(x)}</option>`;
  const linked=n.taskId&&S.t[n.taskId];
  const rel=allTasks().filter(t=>t.noteId===n.id&&live(t));
  const list=n.kind==='list';
  return `<div class="ned" data-nid="${esc(n.id)}" data-kind="${esc(n.kind||'note')}">
<div class="nmeta"><a href="#notes" class="btn sm ghost-b">${ic('chevr')}الملاحظات</a><span class="nsaved" id="nSaved">${n.updatedAt?'حُفظت '+ago(n.updatedAt):''}</span>
<button class="icb ${n.pinned?'on':''}" data-act="npin" aria-label="${n.pinned?'إلغاء التثبيت':'تثبيت'}" title="${n.pinned?'إلغاء التثبيت':'تثبيت'}">${ic('pin')}</button><button class="icb" data-act="nmenu" aria-label="المزيد">${ic('more')}</button></div>
<input class="ntitle" id="nTitle" value="${esc(n.title)}" placeholder="${list?'اسم القائمة، مثلاً: مقاضي الأسبوع':'العنوان'}" aria-label="العنوان">
<div class="nmeta"><select class="fsel" id="nScope" aria-label="مرتبطة بـ">${o('company',L('company'))}${o('personal',L('personal'))}${o('family',L('family'))}${projects().map(p=>o('p:'+p.id,'#'+nums[p.id]+' '+p.name)).join('')}</select>
<input class="fsel" id="nTags" value="${esc((n.tags||[]).join('، '))}" placeholder="وسوم، تفصل بفاصلة" style="min-width:160px" aria-label="الوسوم">
${linked?`<button class="chip pill" data-act="open" data-id="${esc(n.taskId)}">${ic('check')}${esc(S.t[n.taskId].title)}</button>`:''}</div>
${list?`<div class="litems" id="lItems">${(n.items||[]).map(i=>`<div class="step ${i.d?'sd':''}" data-li="${esc(i.id)}"><input type="checkbox" data-act="lcheck" ${i.d?'checked':''} aria-label="تم"><input type="text" class="ltxt" value="${esc(i.t)}" aria-label="العنصر">${i.d&&i.by?`<span class="lby">${esc(i.by)}</span>`:''}<button class="icb" data-act="ldel" aria-label="حذف">${ic('x')}</button></div>`).join('')}
<div class="step"><span class="icb">${ic('plus')}</span><input type="text" id="lNew" placeholder="أضف عنصراً ثم إدخال" enterkeyhint="done"></div></div>
<div class="btns" style="margin-top:10px">${(n.items||[]).some(i=>i.d)?`<button class="btn sm" data-act="lclear">${ic('trash')}حذف المشترى (${(n.items||[]).filter(i=>i.d).length})</button><button class="btn sm" data-act="lreset">${ic('undo')}إعادة القائمة كلها</button>`:''}</div>`
:`<div class="ntb" role="toolbar" aria-label="التنسيق"><button data-fmt="h2" title="عنوان">${ic('h')}عنوان</button><button data-fmt="h3" title="عنوان فرعي">${ic('h')}فرعي</button><button data-fmt="bold" title="عريض">${ic('bold')}</button><button data-fmt="ul" title="قائمة نقطية">${ic('list')}</button><button data-fmt="ol" title="قائمة مرقمة">${ic('ol')}</button><button data-fmt="cl" title="قائمة تحقق">${ic('cl')}</button><button data-fmt="link" title="رابط">${ic('link')}</button><button data-fmt="p" title="نص عادي">نص</button><span class="sp"></span><button data-act="n2t" title="حوّل النص المحدد أو عناصر قائمة التحقق إلى مهام">${ic('check')}إلى مهام</button></div>
<div class="nbody" id="nBody" contenteditable="true" data-ph="اكتب هنا… استخدم شريط التنسيق للعناوين والقوائم وقوائم التحقق" aria-label="محتوى الملاحظة">${sanitize(n.html)}</div>`}
${rel.length?`<div class="sec"><h2>مهام أُنشئت من هذه الملاحظة <span class="c">${rel.length}</span></h2><div class="list" data-nodrag="1">${rel.map(t=>rowHtml(t,null,{nodrag:1})).join('')}</div></div>`:''}
</div>`;
}
let nSaveT=null,curNote=null,nDirty=false;
export const noteGuard=(()=>ui.view.startsWith('n-')&&!!document.activeElement?.closest?.('.ned')&&document.activeElement.matches('#nBody,#nTitle,#nTags,.ltxt,#lNew'));
function flushNote(){
  clearTimeout(nSaveT);nSaveT=null;const id=curNote;if(!id||!S.n[id]||!nDirty)return;nDirty=false;
  const b=$('#nBody'),ti=$('#nTitle');if(!ti)return;
  const html=b?sanitize(b.innerHTML):S.n[id].html;const title=ti.value.trim();
  const n=S.n[id];if(n.html===html&&n.title===title)return;
  editN(id,x=>{x.html=html;x.title=title},true);const s=$('#nSaved');if(s)s.textContent='حُفظت الآن';
}
addEventListener('hashchange',()=>{if(curNote&&!location.hash.startsWith('#n-'+curNote)){flushNote();const n=S.n[curNote];if(n&&!n.title&&!noteText(n).trim()&&!(n.items||[]).length&&canPurge(n))hardDrop('n',n.id);curNote=null}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushNote()});
addEventListener('pagehide',flushNote);
export function refreshNote(id){
  const n=S.n[id];const b=$('#nBody'),ti=$('#nTitle');if(!n||nDirty)return;
  if(b&&document.activeElement!==b&&sanitize(b.innerHTML)!==sanitize(n.html))b.innerHTML=sanitize(n.html);
  if(ti&&document.activeElement!==ti&&ti.value!==(n.title||''))ti.value=n.title||'';
}
export function bindNoteEditor(el,id){
  curNote=id;const n=S.n[id];
  const b=el.querySelector('#nBody'),ti=el.querySelector('#nTitle');
  nDirty=false;const soon=()=>{nDirty=true;const s=$('#nSaved');if(s)s.textContent='جارٍ الحفظ…';clearTimeout(nSaveT);nSaveT=setTimeout(flushNote,700)};
  ti.addEventListener('input',soon);ti.addEventListener('blur',()=>{flushNote();const h=$('#vTitle');if(h)h.textContent=ti.value.trim()||'ملاحظة'});
  if(!n.title&&!n.html&&!(n.items||[]).length)setTimeout(()=>ti.focus(),30);
  if(b){
    b.addEventListener('input',soon);b.addEventListener('blur',()=>{flushNote()});
    b.addEventListener('click',e=>{const li=e.target.closest('ul.cl li');if(!li)return;const r=li.getBoundingClientRect();const x=e.clientX;if(x>r.right-26){li.classList.toggle('ck');nDirty=true;flushNote()}});
    b.addEventListener('paste',e=>{e.preventDefault();const t=(e.clipboardData||window.clipboardData).getData('text/plain');document.execCommand('insertText',false,t)});
    b.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){const s=getSelection();const li=s.anchorNode&&(s.anchorNode.nodeType===1?s.anchorNode:s.anchorNode.parentElement).closest('ul.cl li');if(li)setTimeout(()=>{const s2=getSelection();const l2=s2.anchorNode&&(s2.anchorNode.nodeType===1?s2.anchorNode:s2.anchorNode.parentElement).closest('ul.cl li');l2?.classList.remove('ck')},0)}});
    let rng=null;const keepR=()=>{const s=getSelection();if(s.rangeCount&&b.contains(s.anchorNode))rng=s.getRangeAt(0).cloneRange()};
    b.addEventListener('keyup',keepR);b.addEventListener('mouseup',keepR);b.addEventListener('input',keepR);
    el.querySelector('.ntb').addEventListener('mousedown',e=>{if(e.target.closest('[data-fmt]'))e.preventDefault()});
    el.querySelector('.ntb').addEventListener('click',e=>{const f=e.target.closest('[data-fmt]')?.dataset.fmt;if(!f)return;
      if(document.activeElement!==b){b.focus();if(rng){const s=getSelection();s.removeAllRanges();s.addRange(rng)}}
      if(f==='h2'||f==='h3'||f==='p')document.execCommand('formatBlock',false,f==='p'?'div':f);
      else if(f==='bold')document.execCommand('bold');
      else if(f==='ul'||f==='cl'){document.execCommand('insertUnorderedList');const s=getSelection();const ul=s.anchorNode&&(s.anchorNode.nodeType===1?s.anchorNode:s.anchorNode.parentElement).closest('ul');if(ul){if(f==='cl')ul.className='cl';else ul.removeAttribute('class')}}
      else if(f==='ol')document.execCommand('insertOrderedList');
      else if(f==='link'){const u=prompt('الرابط');if(u&&/^https?:\/\//i.test(u.trim()))document.execCommand('createLink',false,u.trim());else if(u)toast('اكتب رابطاً يبدأ بـ https://')}
      {const s2=getSelection();if(s2.rangeCount&&s2.isCollapsed&&s2.anchorOffset===0){const nn=s2.anchorNode;const blk=(nn.nodeType===1?nn:nn.parentElement).closest('li,h2,h3,div');if(blk&&blk!==b&&b.contains(blk)&&blk.textContent){const r=document.createRange();r.selectNodeContents(blk);r.collapse(false);s2.removeAllRanges();s2.addRange(r)}}}
      soon()});
  }
  el.querySelector('#nScope').addEventListener('change',e=>{const v=e.target.value;editN(id,x=>{if(v.startsWith('p:')){x.scope='some';x.pids=[v.slice(2)]}else{x.scope=v;x.pids=[]}});toast('رُبطت الملاحظة بـ '+(v.startsWith('p:')?pname(v.slice(2)):L(v)))});
  el.querySelector('#nTags').addEventListener('change',e=>{const tags=[...new Set(e.target.value.split(/[،,]/).map(s=>s.trim()).filter(Boolean))].slice(0,12);editN(id,x=>x.tags=tags,true)});
  const ln=el.querySelector('#lNew');
  if(ln){ln.addEventListener('keydown',e=>{if(e.key!=='Enter')return;e.preventDefault();const v=ln.value.trim();if(!v)return;editN(id,x=>x.items=[...(x.items||[]),{id:nid(),t:v,d:false}]);ln.value='';setTimeout(()=>$('#lNew')?.focus(),0)});
    el.querySelector('#lItems').addEventListener('change',e=>{const r=e.target.closest('[data-li]');if(!r)return;const iid=r.dataset.li;
      if(e.target.dataset.act==='lcheck'){const who=(S.meta?.nick||'').trim()||(store.user?.displayName||'').split(' ')[0];editN(id,x=>x.items=x.items.map(i=>i.id===iid?{...i,d:e.target.checked,by:e.target.checked?who:''}:i))}
      else if(e.target.classList.contains('ltxt')){const v=e.target.value.trim();editN(id,x=>x.items=v?x.items.map(i=>i.id===iid?{...i,t:v}:i):x.items.filter(i=>i.id!==iid))}});}
}
export function noteToTasks(id){
  const n=S.n[id];if(!n)return;flushNote();
  const sel=String(getSelection()||'').trim();let lines=[];
  if(sel&&$('#nBody')?.contains(getSelection().anchorNode))lines=sel.split(/\n+/);
  else{const t=document.createElement('div');t.innerHTML=sanitize(n.html);const cl=[...t.querySelectorAll('ul.cl li:not(.ck)')];lines=(cl.length?cl:[...t.querySelectorAll('li')]).map(l=>l.textContent)}
  lines=lines.map(s=>s.replace(/^[\s\-•*☐☑\d.)]+/,'').trim()).filter(Boolean).slice(0,40);
  if(!lines.length){toast('حدد نصاً في الملاحظة، أو أضف قائمة تحقق، ثم اضغط «إلى مهام»');return}
  const m=modal({title:'إنشاء '+tasksN(lines.length),body:`<p class="note" style="margin:0">ستُنشأ هذه المهام مرتبطة بالملاحظة وفي نطاقها (${esc(scopeText(n)[2])}). يمكنك تعديل النصوص؛ وتُفهم التواريخ و# و@ كما في الإضافة السريعة.</p><textarea class="inp" id="n2tTx" rows="${Math.min(10,lines.length+1)}">${esc(lines.join('\n'))}</textarea>`,foot:`<button class="btn pri" data-y>إنشاء المهام</button><button class="btn" data-n>إلغاء</button>`});
  m.querySelector('[data-n]').onclick=()=>m.close();
  m.querySelector('[data-y]').onclick=()=>{const ls=m.querySelector('#n2tTx').value.split('\n').map(s=>s.trim()).filter(Boolean);let k=0;
    for(const l of ls){const r=parseQuick(l);const o={title:r.title||l,scope:n.scope==='some'?'some':n.scope,pids:n.pids||[],noteId:n.id,notes:'من ملاحظة: '+(n.title||'بلا عنوان')};
      if(r.due)o.due=r.due;if(r.time){o.time=r.time;o.rem=[0]}if(r.pri)o.pri=r.pri;if(r.rep)o.rep=r.rep;
      const tg=r.tags.find(x=>x.pid);if(tg){o.scope='some';o.pids=r.tags.filter(x=>x.pid).map(x=>x.pid)}else{const s=r.tags.find(x=>x.scope);if(s){o.scope=s.scope;o.pids=[]}}
      newTask({...o,order:Date.now()/1e3+k++})}
    m.close();toast('أُنشئت '+tasksN(ls.length)+' من الملاحظة');UI.forceNote=true;UI.render()};
}

/* =================== العائلة =================== */
export function familyHtml(){
  const tab=ui.famTab||'tasks';const T=today();
  const tabs=[['tasks','المهام'],['lists','قوائم التسوق'],['notes','الملاحظات'],['members','الأعضاء والمشاركة']];
  const head=`<nav class="tabs">${tabs.map(([k,x])=>`<button data-act="famtab" data-v="${k}" class="${tab===k?'on':''}">${x}</button>`).join('')}</nav>`;
  const shared=store.fam?`<div class="banner info" style="margin:10px 0 0">${ic('users')}<span>مساحة مشتركة: ${esc(store.fam.name)} · ${(store.fam.members||[]).length} عضو</span></div>`:tab!=='members'&&store.mode==='db'?`<div class="banner info" style="margin:10px 0 0">${ic('users')}<span>هذه المساحة خاصة بك الآن. شاركها مع أفراد العائلة ليروا المهام والقوائم.</span><button class="btn sm" data-act="famtab" data-v="members">مشاركة</button></div>`:'';
  if(tab==='tasks'){
    const O=allTasks().filter(t=>live(t)&&t.scope==='family');const open=O.filter(t=>!isClosed(t));
    const g=[['متأخرة',open.filter(t=>t.due&&t.due<T),1],['اليوم',open.filter(t=>t.due===T)],['القادمة',open.filter(t=>t.due&&t.due>T).sort((a,b)=>a.due.localeCompare(b.due))],['بلا موعد',sortT(open.filter(t=>!t.due))]];
    const done=O.filter(isClosed).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0)).slice(0,15);
    return head+shared+(open.length?g.filter(x=>x[1].length).map(([h,ts,hot])=>`<div class="sec"><h2 class="${hot?'hot':''}">${h} <span class="c">${ts.length}</span></h2><div class="list" data-nodrag="1">${ts.map(t=>rowHtml(t,null,{nodrag:1,noScope:1})).join('')}</div></div>`).join(''):`<div class="empty">${ic('home')}لا مهام عائلية. اكتبها في الشريط، مثلاً: «شراء مستلزمات المنزل يوم الخميس @أم_محمد».</div>`)
      +(done.length?`<div class="sec"><h2>أُنجزت مؤخراً</h2><div class="list" data-nodrag="1">${done.map(t=>rowHtml(t,null,{nodrag:1,noScope:1})).join('')}</div></div>`:'');
  }
  if(tab==='lists'){const ls=allNotes().filter(n=>liveN(n)&&n.scope==='family'&&n.kind==='list');
    return head+shared+`<div class="btns" style="margin-top:12px"><button class="btn sm pri" data-act="newnote" data-scope="family" data-kind="list">${ic('plus')}قائمة جديدة</button></div>`+(ls.length?`<div class="notes-g">${ls.map(noteCard).join('')}</div>`:`<div class="empty">${ic('cart')}لا قوائم تسوق بعد.</div>`)}
  if(tab==='notes'){const ns=allNotes().filter(n=>liveN(n)&&n.scope==='family'&&n.kind!=='list');
    return head+shared+`<div class="btns" style="margin-top:12px"><button class="btn sm" data-act="newnote" data-scope="family">${ic('plus')}ملاحظة عائلية</button></div>`+(ns.length?`<div class="notes-g">${ns.map(noteCard).join('')}</div>`:`<div class="empty">${ic('note')}لا ملاحظات عائلية.</div>`)}
  /* الأعضاء */
  const f=store.fam;const meU=store.user?.uid;
  if(store.spacesErr==='permission-denied')return head+`<div class="spane" style="margin-top:12px"><h2>المشاركة تحتاج تحديث قواعد الحماية</h2><p>مهام العائلة وقوائمها تعمل الآن في حسابك. لمشاركتها مع حسابات أخرى، انشر قواعد الحماية المحدثة في Firebase مرة واحدة (الخطوات في ملف README بالمستودع)، ثم أعد فتح التطبيق.</p></div>`;
  if(!f)return head+`<div class="spane" style="margin-top:12px"><h2>شارك مساحة العائلة</h2><p>أنشئ مساحة مشتركة، ثم ادعُ أفراد العائلة بعناوين بريدهم في جوجل. يرى الأعضاء مهام العائلة وقوائمها وملاحظاتها فقط، ولا يرون مهام العمل أو مهامك الشخصية.</p>
<label class="fld" style="margin:0"><span class="lb">اسم المساحة</span><input class="inp" id="famName" value="عائلتي"></label><div class="btns"><button class="btn pri" data-act="famcreate">${ic('users')}إنشاء المساحة المشتركة</button></div>
${store.invites.length?`<h3>دعوات بانتظارك</h3>${store.invites.map(i=>`<div class="mrow"><span style="flex:1">${esc(i.name)}</span><button class="btn sm pri" data-act="joinfam" data-v="${esc(i.id)}">انضمام</button></div>`).join('')}`:''}</div>`;
  const owner=f.owner===meU;const names=f.names||{};
  const pend=(f.emails||[]).filter(e=>!Object.values(names).length||true);
  return head+`<div class="spane" style="margin-top:12px"><h2>${esc(f.name)}</h2>
<h3>الأعضاء</h3>${(f.members||[]).map(u=>`<div class="mrow"><span style="flex:1">${ic('user')} ${esc(names[u]||'عضو')}${u===f.owner?' <span class="badge">المالك</span>':''}${u===meU?' <span class="badge plan">أنت</span>':''}</span></div>`).join('')}
<h3>البريد المدعو</h3>${pend.map(e=>`<div class="mrow"><span style="flex:1;direction:ltr;text-align:right">${esc(e)}</span>${owner&&e!==(store.user?.email||'').toLowerCase()?`<button class="icb" data-act="famuninv" data-v="${esc(e)}" aria-label="إلغاء الدعوة">${ic('x')}</button>`:''}</div>`).join('')}
${owner?`<div class="mrow"><input class="inp" id="famEmail" type="email" dir="ltr" placeholder="name@gmail.com"><button class="btn" data-act="faminv">دعوة</button></div><p class="note" style="margin:0">بعد الدعوة يفتح المدعو التطبيق بحسابه في جوجل، فتظهر له رسالة الانضمام.</p>`:`<button class="btn del" data-act="famleave">مغادرة المساحة</button>`}</div>`;
}

/* =================== البحث الشامل =================== */
export function openSearch(){
  document.querySelector('.gsearch')?.remove();
  const g=document.createElement('div');g.className='gsearch';let kind='all',idx=0,res=[];
  g.innerHTML=`<div class="gbox" role="dialog" aria-label="بحث شامل"><div class="gin">${ic('search')}<input id="gq" placeholder="ابحث في المهام والمشاريع والملاحظات والأشخاص…" autocomplete="off"><button class="icb" data-gx aria-label="إغلاق">${ic('x')}</button></div>
<div class="gf">${[['all','الكل'],['t','المهام'],['a','المواعيد'],['p','المشاريع'],['n','الملاحظات'],['u','الأشخاص'],['d','تشمل المنجزة']].map(([k,x])=>`<button class="opt ${k==='all'?'on':''}" data-gk="${k}">${x}</button>`).join('')}</div><div class="gres" id="gres"></div></div>`;
  document.body.appendChild(g);const q=g.querySelector('#gq');setTimeout(()=>q.focus(),20);let withDone=false;
  const hl=(s,k)=>{const x=esc(s);if(!k)return x;const i=norm(s).indexOf(norm(k));if(i<0)return x;return esc(s.slice(0,i))+'<mark>'+esc(s.slice(i,i+k.length))+'</mark>'+esc(s.slice(i+k.length))};
  const draw=()=>{
    const k=q.value.trim(),nk=norm(k);res=[];
    const want=x=>kind==='all'||kind===x;
    if(k){
      if(want('t')||want('a'))for(const t of allTasks()){if(t.deleted||(!withDone&&isClosed(t)))continue;if(kind==='a'&&!(t.type==='appt'||t.time))continue;
        const txt=t.title+' '+(t.notes||'')+' '+(t.steps||[]).map(s=>s.t).join(' ');if(norm(txt).includes(nk))res.push({g:t.type==='appt'?'المواعيد':'المهام',i:t.type==='appt'?'clock':'check',h:hl(t.title,k),s:scopeText(t)[2]+(t.due?' · '+dueLabel(t).x:''),go:()=>UI.openDetail(t.id)})}
      if(want('p'))for(const p of projects(true))if(norm(p.name+' '+(p.desc||'')).includes(nk)||String(pnums()[p.id])===k)res.push({g:'المشاريع',i:'folder',h:hl(p.name,k),s:'#'+pnums()[p.id]+(p.archived?' · مؤرشف':''),go:()=>location.hash='p-'+p.id});
      if(want('n'))for(const n of allNotes())if(!n.deleted&&norm(noteText(n)+' '+(n.tags||[]).join(' ')).includes(nk)){const tx=noteText({html:n.html,items:n.items});const i=norm(tx).indexOf(nk);res.push({g:'الملاحظات',i:'note',h:hl(n.title||'بلا عنوان',k),s:tx.slice(Math.max(0,i-30),i+60),go:()=>location.hash='n-'+n.id})}
      if(want('u'))for(const p of people())if(norm(p.name).includes(nk)){const c=openTasks().filter(t=>t.owner===p.id||(t.ppl||[]).includes(p.id)||(t.appr||[]).some(a=>a.id===p.id)||norm(t.waitFor||'')===norm(p.name)).length;res.push({g:'الأشخاص',i:'user',h:hl(p.name,k),s:tasksN(c)+' مفتوحة',go:()=>{Object.assign(F,{q:'',due:'all',pri:0,st:'all',per:p.id,pid:''});location.hash='all'}})}
    }
    res=res.slice(0,60);idx=0;let last='';
    g.querySelector('#gres').innerHTML=k?(res.map((r,i)=>{const hh=r.g!==last?`<h4>${r.g}</h4>`:'';last=r.g;return hh+`<button data-gi="${i}" class="${i===0?'on':''}">${ic(r.i)}<span>${r.h}<small>${esc(r.s)}</small></span></button>`}).join('')||'<div class="empty">لا نتائج.</div>'):'<div class="empty">اكتب كلمة للبحث. اختصار: <span class="kbd">Ctrl+K</span> أو <span class="kbd">/</span></div>';
  };
  q.addEventListener('input',draw);draw();
  const close=()=>g.remove();
  g.addEventListener('click',e=>{if(e.target===g||e.target.closest('[data-gx]')){close();return}
    const k=e.target.closest('[data-gk]');if(k){if(k.dataset.gk==='d'){withDone=!withDone;k.classList.toggle('on',withDone)}else{kind=k.dataset.gk;g.querySelectorAll('[data-gk]').forEach(b=>b.dataset.gk!=='d'&&b.classList.toggle('on',b===k))}draw();q.focus();return}
    const b=e.target.closest('[data-gi]');if(b){close();res[+b.dataset.gi].go()}});
  q.addEventListener('keydown',e=>{const bs=g.querySelectorAll('[data-gi]');
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();idx=(idx+(e.key==='ArrowDown'?1:-1)+bs.length)%Math.max(1,bs.length);bs.forEach((b,i)=>b.classList.toggle('on',i===idx));bs[idx]?.scrollIntoView({block:'nearest'})}
    else if(e.key==='Enter'&&res[idx]){e.preventDefault();close();res[idx].go()}
    else if(e.key==='Escape'){e.preventDefault();close()}});
}

/* =================== التذكيرات =================== */
const fired=()=>{try{return JSON.parse(localStorage.getItem('mt-fired')||'{}')}catch(e){return{}}};
const notifOk=()=>'Notification' in window&&Notification.permission==='granted';
async function notify(title,body,id){
  if(notifOk()){try{const reg=await navigator.serviceWorker?.getRegistration();if(reg){await reg.showNotification(title,{body,tag:'t-'+id,data:{id},icon:'icon-192.png',badge:'icon-192.png',dir:'rtl',lang:'ar',renotify:true});return true}new Notification(title,{body,tag:'t-'+id,dir:'rtl',lang:'ar'});return true}catch(e){}}
  return false;
}
/* ما وصل من خدمة الإرسال والتطبيق مغلق يسجله عامل الخدمة في مخزن مشترك، فلا يتكرر عند الفتح */
const FIRED='mahami-fired';let got=new Set();
const firedUrl=k=>new URL('./fired/'+encodeURIComponent(k),location.href.split('?')[0].split('#')[0]).href;
async function readFired(){try{const c=await caches.open(FIRED);const ks=await c.keys();got=new Set(ks.map(r=>r.url));if(ks.length>200)for(const r of ks.slice(0,ks.length-100))c.delete(r)}catch(e){}}
async function checkReminders(){
  if(store.mode!=='db')return;await readFired();const now=Date.now();const F2=fired();let ch=false;
  for(const t of allTasks()){
    if(!isOpen(t)||!t.due||!(t.rem||[]).length)continue;
    for(const m of t.rem){
      const at=remBase(t)-m*6e4;if(now<at||now-at>6*36e5&&!t.remEvery)continue;
      let n=0;if(t.remEvery){n=Math.floor((now-at)/(t.remEvery*6e4));if(n>12)continue}
      const key=remKey(t,m,n);if(F2[key])continue;
      F2[key]=now;ch=true;if(got.has(firedUrl(key)))break;
      caches.open(FIRED).then(c=>c.put(firedUrl(key),new Response(String(now)))).catch(()=>{});
      notify(t.title,reminderBody(t,m),t.id).then(ok=>{if(!ok||!document.hidden)toast('تذكير: '+t.title,null,()=>UI.openDetail(t.id))});
      break;
    }
  }
  if(ch){for(const k in F2)if(now-F2[k]>4*864e5)delete F2[k];try{localStorage.setItem('mt-fired',JSON.stringify(F2))}catch(e){}}
}
export function startReminders(){setInterval(checkReminders,30000);setTimeout(checkReminders,4000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkReminders()})}

/* =================== الإعدادات =================== */
const SET=[['look','المظهر','palette','السمة الفاتحة أو الداكنة وكثافة القوائم'],['dash','نظرة عامة','grid','الأقسام الظاهرة في الرئيسية وترتيبها'],['labels','المسميات','edit','غيّر أسماء الأقسام حسب طريقتك'],['status','الحالات والأولويات','flag','أسماء الحالات ومستويات الأولوية'],['people','الأشخاص','users','المسؤولون ومن تنتظرهم'],['projects','المشاريع','folder','إضافة المشاريع وتعديلها وأرشفتها'],['notify','الإشعارات','bell','التذكيرات وإذن الإشعارات'],['sync','المزامنة','sync','حالة الاتصال والحفظ على الحساب'],['privacy','الحساب والخصوصية','shield','اسمك الظاهر وتسجيل الخروج وحذف البيانات'],['backup','النسخ والتصدير','save','تصدير واستيراد ونسخ احتياطي'],['help','الاختصارات والمساعدة','key','اختصارات لوحة المفاتيح ونصائح']];
export function settingsHtml(){
  const tab=ui.setTab&&SET.some(s=>s[0]===ui.setTab)?ui.setTab:'look';
  const ph=isPhone(),open=!ph||ui.setOpen;const cur=SET.find(s=>s[0]===tab);
  const nav=`<nav aria-label="أقسام الإعدادات">${SET.map(([k,x,i,d])=>`<a href="#settings" data-set="${k}" class="${open&&tab===k?'on':''}"><span class="si">${ic(i)}</span><span class="st"><b>${x}</b><small>${d}</small></span>${ph?ic('chev'):''}</a>`).join('')}</nav>`;
  if(ph&&!ui.setOpen)return `<div class="set slist">${nav}</div>`;
  return `<div class="set ${ph?'sdetail':''}">${ph?'':nav}<div class="spane" id="spane">${ph?`<button class="sback" data-act="setback">${ic('chevr')}الإعدادات</button>`:''}${pane(tab)}</div></div>`;
}
function pane(k){
  const lab=keys=>`<div class="mgrid">${keys.map(k=>`<label>${esc(L_NAMES[k])}<input class="inp" data-lab="${k}" value="${esc(S.meta.labels?.[k]||'')}" placeholder="${esc(DEF_L[k])}"></label>`).join('')}</div><div class="btns"><button class="btn pri" data-sa="savelab">حفظ</button><button class="btn" data-sa="resetlab" data-v="${keys.join(',')}">المسميات الأصلية</button></div>`;
  if(k==='look')return `<h2>المظهر</h2><div><span class="lb">السمة</span><div class="opts">${[['auto','حسب الجهاز'],['light','فاتح'],['dark','داكن']].map(([v,x])=>`<button class="opt ${ui.theme===v?'on':''}" data-sa="theme" data-v="${v}">${x}</button>`).join('')}</div></div>
<div><span class="lb">كثافة القوائم</span><div class="opts">${[['normal','مريحة'],['compact','مضغوطة']].map(([v,x])=>`<button class="opt ${(ui.density||'normal')===v?'on':''}" data-sa="density" data-v="${v}">${x}</button>`).join('')}</div></div>
<p class="note">تُحفظ إعدادات المظهر على هذا الجهاز فقط.</p>`;
  if(k==='dash'){const c=dashCfg();return `<h2>تخصيص نظرة عامة</h2><p class="note" style="margin:0">اختر الأقسام الظاهرة ورتبها بالأسهم.</p><div class="dashcfg">${c.order.map((d,i)=>`<label class="tgl"><input type="checkbox" data-dash="${d}" ${c.hidden.includes(d)?'':'checked'}><span>${esc(DASH.find(x=>x[0]===d)[1])}</span><button class="icb" data-sa="dup" data-v="${i}" aria-label="أعلى" ${i===0?'disabled':''}>▲</button><button class="icb" data-sa="ddown" data-v="${i}" aria-label="أسفل" ${i===c.order.length-1?'disabled':''}>▼</button></label>`).join('')}</div>`}
  if(k==='labels')return `<h2>الأقسام والمسميات</h2><p class="note" style="margin:0">غيّر أي مسمى حسب طريقتك، واترك الخانة فارغة للمسمى الأصلي.</p>${lab(['company','general','all','projects','personal','family'])}`;
  if(k==='status')return `<h2>الحالات والأولويات</h2><h3>الحالات</h3>${lab(['new','doing','waiting','postponed','done','cancelled'])}<h3>الأولويات</h3>${lab(['p4','p3','p2','p1','p0'])}`;
  if(k==='people')return `<h2>الأشخاص</h2><p class="note" style="margin:0">يظهرون للاختيار كمسؤولين وفي الاعتماد و«بانتظار من؟»، وتكتب @ قبل الاسم في الإضافة السريعة.</p>
<div id="pplList" style="display:grid;gap:6px">${people().map(p=>`<div class="mrow"><input class="inp" data-pp="${esc(p.id)}" value="${esc(p.name)}" aria-label="اسم الشخص"><span class="note" style="white-space:nowrap">${tasksN(openTasks().filter(t=>t.owner===p.id||(t.ppl||[]).includes(p.id)||(t.appr||[]).some(a=>a.id===p.id)).length)}</span>${openTasks().some(t=>t.owner===p.id||(t.ppl||[]).includes(p.id)||(t.appr||[]).some(a=>a.id===p.id&&!a.ok))?`<button class="icb" data-sa="ppfollow" data-v="${esc(p.id)}" aria-label="رسالة متابعة" title="رسالة متابعة">${ic('send')}</button>`:''}<button class="icb" data-sa="ppdel" data-v="${esc(p.id)}" aria-label="حذف">${ic('trash')}</button></div>`).join('')||'<p class="note">لا أشخاص بعد.</p>'}</div>
<div class="mrow"><input class="inp" id="pplNew" placeholder="أضف اسماً، مثلاً: المدير المالي"><button class="btn" data-sa="ppadd">إضافة</button></div><div class="btns"><button class="btn pri" data-sa="ppsave">حفظ الأسماء</button></div>`;
  if(k==='projects'){const nums=pnums();return `<h2>المشاريع</h2><p class="note" style="margin:0">رتب المشاريع بالسحب في القائمة الجانبية. الرقم ثابت وتكتبه بعد # في الإضافة السريعة.</p>
<div class="plist" style="max-height:none">${projects(true).map(p=>`<button class="prow" data-sa="pedit" data-v="${esc(p.id)}"><span class="pn">${nums[p.id]}</span><span class="dot" style="background:${esc(p.color)}"></span><span style="flex:1;text-align:start">${esc(p.name)}</span><span class="badge ${esc(p.status||'active')}">${p.archived?'مؤرشف':esc(PSTAT[p.status||'active'])}</span></button>`).join('')||'<p class="note" style="padding:8px">لا مشاريع.</p>'}</div><div class="btns"><button class="btn pri" data-act="newproj">${ic('plus')}مشروع جديد</button></div>`}
  if(k==='notify'){const sup='Notification' in window;const perm=sup?Notification.permission:'unsupported';
    return `<h2>الإشعارات والتذكيرات</h2>
<p>حالة الإذن على هذا الجهاز: ${perm==='granted'?'<span class="status-ok">مفعّلة</span>':perm==='denied'?'<span class="status-bad">مرفوضة</span>':perm==='unsupported'?'<span class="status-bad">غير مدعومة في هذا المتصفح</span>':'<span class="status-warn">لم تُفعّل بعد</span>'}</p>
${perm==='default'?`<div class="btns"><button class="btn pri" data-sa="nperm">${ic('bell')}تفعيل الإشعارات</button></div>`:''}
${perm==='denied'?'<p class="note">رفضت الإذن سابقاً. افتح إعدادات الموقع في المتصفح (رمز القفل بجانب العنوان) واسمح بالإشعارات، ثم أعد فتح التطبيق.</p>':''}
${perm==='granted'?`<div class="btns"><button class="btn" data-sa="ntest">إرسال إشعار تجريبي</button></div>`:''}
<label class="tgl"><input type="checkbox" id="defRem" ${S.meta.defRem===false?'':'checked'}>أضف تذكيراً عند موعد أي مهمة لها وقت</label>
<h3>كيف تعمل التذكيرات؟</h3><p class="note" style="margin:0">يرسل التطبيق التذكير من الجهاز نفسه، فيصل والتطبيق مفتوح أو يعمل في الخلفية. إذا أُغلق التطبيق تماماً يظهر التذكير الفائت فور فتحه خلال ٦ ساعات، إلا إذا فعّلت الخيار التالي وكانت خدمة الإرسال مربوطة.</p>
<h3>الإشعارات والتطبيق مغلق</h3>${pushHtml()}
<p class="note" style="margin:0">على الآيفون تعمل الإشعارات فقط بعد تثبيت التطبيق على الشاشة الرئيسية.</p>`}
  if(k==='sync'){const s=store;return `<h2>المزامنة</h2>
<dl class="facts"><dt>الحالة</dt><dd>${s.err?`<span class="status-bad">${esc(s.err)}</span>`:!navigator.onLine?'<span class="status-warn">غير متصل، والتعديلات محفوظة على الجهاز</span>':s.pend?'<span class="status-warn">جارٍ إرسال '+s.pend+' تعديل</span>':s.unsent?'<span class="status-warn">تعديلات محفوظة على الجهاز بانتظار الإرسال</span>':'<span class="status-ok">متزامن</span>'}</dd>
<dt>آخر مزامنة</dt><dd>${s.lastSync?ago(s.lastSync):'—'}</dd><dt>الحساب</dt><dd style="direction:ltr;text-align:right">${esc(s.user?.email||'')}</dd><dt>المحتوى</dt><dd>${projects(true).length} مشروع · ${tasksN(allTasks().length)} · ${allNotes().length} ملاحظة</dd>
<dt>مساحة العائلة</dt><dd>${s.fam?esc(s.fam.name)+' (مشتركة)':s.spacesErr==='permission-denied'?'في حسابك فقط، والمشاركة تحتاج تحديث قواعد الحماية':'في حسابك فقط'}</dd></dl>
${s.failed.length?`<h3 style="color:var(--bad)">تعديلات لم تُحفظ (${s.failed.length})</h3><p class="note" style="margin:0">رفضها الخادم فأُعيدت العناصر كما كانت. أعد المحاولة، أو انسخ التعديل قبل تجاهله.</p>
<div class="plist" style="max-height:none">${s.failed.slice().reverse().map(f=>`<div class="mrow"><span style="flex:1">${esc(f.title||f.key)}<br><small class="note">${ago(f.at)} · ${esc(f.code||'')}</small></span><button class="btn sm" data-sa="fretry" data-v="${esc(f.key)}">إعادة المحاولة</button><button class="btn sm" data-sa="fcopy" data-v="${esc(f.key)}">${ic('copy')}نسخ</button><button class="icb" data-sa="fdrop" data-v="${esc(f.key)}" aria-label="تجاهل">${ic('x')}</button></div>`).join('')}</div>`:''}
<h3>كيف تعمل؟</h3><p class="note" style="margin:0">كل تعديل يُحفظ فوراً على الجهاز ثم يُرسل لحسابك. بلا إنترنت يعمل التطبيق كاملاً، وتُرسل التعديلات بترتيبها عند عودة الاتصال. إذا عدّلت المهمة نفسها من جهازين يُحفظ آخر تعديل لكل خانة، فلا يضيع تعديل العنوان إن غيّرت التاريخ من الجهاز الآخر.</p>
<div class="btns"><button class="btn" data-sa="reload">${ic('sync')}إعادة تحميل التطبيق</button></div>`}
  if(k==='privacy')return `<h2>الحساب والخصوصية</h2><p>مسجل الدخول باسم <b>${esc(store.user?.displayName||'')}</b> <span style="direction:ltr;display:inline-block">${esc(store.user?.email||'')}</span>.</p>
<label><span class="lb">الاسم الظاهر في التطبيق</span><div class="mrow"><input class="inp" id="nickIn" value="${esc(S.meta.nick||'')}" placeholder="${esc((store.user?.displayName||'').split(' ')[0])}" maxlength="40"><button class="btn pri" data-sa="nick">حفظ</button></div></label><p class="note" style="margin:0">يظهر في الترحيب وفي قوائم التحقق ولأعضاء مساحة العائلة. اتركه فارغاً لاستخدام اسم حساب جوجل.</p>
<p class="note" style="margin:0">بياناتك محفوظة في قاعدة بيانات Firestore الخاصة بمشروعك، ولا يستطيع أي حساب آخر قراءتها. مساحة العائلة المشتركة يراها أعضاؤها فقط.</p>
<div class="btns"><button class="btn" data-sa="logout">تسجيل الخروج</button></div>
<h3 style="color:var(--bad)">حذف كل البيانات</h3><p class="note" style="margin:0">يحذف كل المشاريع والمهام والملاحظات من حسابك نهائياً. صدّر نسخة احتياطية أولاً.</p><div class="btns"><button class="btn del" data-sa="wipe">${ic('trash')}حذف كل بياناتي</button></div>`;
  if(k==='backup'){const smp=allTasks().filter(t=>t.sample).length+projects(true).filter(p=>p.sample).length;return `<h2>النسخ الاحتياطي والتصدير</h2>
<div class="btns"><button class="btn pri" data-sa="export">${ic('save')}تنزيل نسخة احتياطية (JSON)</button><button class="btn" data-sa="csv">${ic('save')}تصدير المهام (CSV)</button><button class="btn" data-sa="copy">${ic('copy')}نسخ البيانات</button></div>
<h3>الاستيراد</h3><p class="note" style="margin:0">من نسخة احتياطية سابقة أو من النسخة التجريبية. الاستيراد يضيف الناقص ولا يحذف شيئاً، ويسألك قبل استبدال أي عنصر عدّلته بعد تاريخ النسخة.</p><div class="btns"><button class="btn" data-act="import">استيراد بيانات</button></div>
${smp?`<h3>الأمثلة التوضيحية</h3><div class="btns"><button class="btn del" data-sa="delsample">${ic('trash')}حذف الأمثلة التوضيحية (${smp})</button></div>`:''}`}
  if(k==='help')return `<h2>الاختصارات والمساعدة</h2><div class="facts" style="display:grid;grid-template-columns:auto 1fr;gap:10px 16px">${[['N','مهمة جديدة'],['M','ملاحظة جديدة'],['/ أو Ctrl+K','بحث شامل'],['1 – 7','التنقل بين الشاشات'],['[','إظهار وإخفاء القائمة'],['Esc','إغلاق']].map(([a,b])=>`<span class="kbd">${esc(a)}</span><span>${esc(b)}</span>`).join('')}</div>
<h3>الإضافة السريعة</h3><ul class="note" style="margin:0;padding-inline-start:18px;line-height:2"><li># ثم رقم المشروع أو أول حروفه، أو #شخصي، #عائلة، #الشركة، #الكل</li><li>@ ثم اسم الشخص</li><li>اليوم، غداً، بعد يومين، بعد أسبوع، الأحد، الأسبوع القادم، 15/3</li><li>10 صباحاً، الساعة 4، 9:30 مساءً</li><li>عاجل، مهم، متوسطة، منخفضة</li><li>يومياً، كل أسبوع، كل أحد، كل شهر، سنوياً، كل يومين</li><li>تبدأ بكلمة «موعد» لتسجيل موعد</li></ul>
<h3>على الجوال</h3><p class="note" style="margin:0">اضغط مطولاً على أي مهمة لفتح الإجراءات السريعة.</p>`;
  return '';
}
export function bindSettings(el){
  el.querySelector('nav')?.addEventListener('click',e=>{const a=e.target.closest('[data-set]');if(!a)return;e.preventDefault();ui.setTab=a.dataset.set;ui.setOpen=true;saveUi();UI.render();if(isPhone())scrollTo(0,0)});
  el.querySelector('#spane')?.addEventListener('change',e=>{
    if(e.target.dataset.dash){const c=dashCfg();const k=e.target.dataset.dash;const h=new Set(c.hidden);e.target.checked?h.delete(k):h.add(k);putMeta({dash:{order:c.order,hidden:[...h]}});return}
    if(e.target.id==='defRem'){putMeta({defRem:e.target.checked});toast('حُفظ')}
  });
  el.querySelector('#spane')?.addEventListener('click',async e=>{const a=e.target.closest('[data-sa]');if(!a)return;const k=a.dataset.sa,v=a.dataset.v;
    if(k==='theme'){ui.theme=v;saveUi();document.documentElement.dataset.theme=v==='auto'?'':v;UI.render();return}
    if(k==='density'){ui.density=v;saveUi();document.documentElement.dataset.density=v;UI.render();return}
    if(k==='dup'||k==='ddown'){const c=dashCfg();const i=+v,j=k==='dup'?i-1:i+1;[c.order[i],c.order[j]]=[c.order[j],c.order[i]];putMeta({dash:c});UI.render();return}
    if(k==='savelab'){const labels={...(S.meta.labels||{})};for(const i of el.querySelectorAll('[data-lab]')){const x=i.value.trim();if(x)labels[i.dataset.lab]=x;else delete labels[i.dataset.lab]}putMeta({labels});UI.render();toast('حُفظت المسميات');return}
    if(k==='resetlab'){const labels={...(S.meta.labels||{})};for(const x of v.split(','))delete labels[x];putMeta({labels});UI.render();toast('أُعيدت المسميات الأصلية');return}
    if(k==='ppadd'||k==='ppdel'||k==='ppsave'){
      let ppl=clone(people());for(const i of el.querySelectorAll('[data-pp]')){const x=ppl.find(p=>p.id===i.dataset.pp);if(x)x.name=i.value.trim()||x.name}
      if(k==='ppdel')ppl=ppl.filter(p=>p.id!==v);
      if(k==='ppadd'){const i=el.querySelector('#pplNew');const n=i.value.trim();if(!n)return;if(!ppl.some(p=>norm(p.name)===norm(n)))ppl.push({id:nid(),name:n})}
      putMeta({people:ppl});UI.render();if(k==='ppadd')setTimeout(()=>$('#pplNew')?.focus(),0);else toast(k==='ppdel'?'حُذف الاسم':'حُفظت الأسماء');return}
    if(k==='pedit'){projectDialog(S.p[v]);return}
    if(k==='nperm'){try{const r=await Notification.requestPermission();if(r==='granted'){toast('فُعّلت الإشعارات');notify('مهامي','ستصلك التذكيرات هنا','test')}}catch(x){}UI.render();return}
    if(k==='ntest'){const ok=await notify('مهامي: إشعار تجريبي','التذكيرات تعمل على هذا الجهاز','test');toast(ok?'أُرسل الإشعار':'تعذر الإرسال');return}
    if(k==='reload'){toast('جارٍ البحث عن نسخة أحدث…');try{const r=await navigator.serviceWorker?.getRegistration();await r?.update();if(r?.installing||r?.waiting){setTimeout(()=>location.reload(),8000);return}}catch(x){}location.reload();return}
    if(k==='fretry'){retryFailed(v);UI.render();toast('أُعيدت المحاولة');return}
    if(k==='fdrop'){dropFailed(v);UI.render();return}
    if(k==='fcopy'){const f=store.failed.find(x=>x.key===v);navigator.clipboard?.writeText(JSON.stringify(f?.data||{},null,1)).then(()=>toast('نُسخ'),()=>toast('تعذر النسخ'));return}
    if(k==='nick'){const v=($('#nickIn')?.value||'').trim().slice(0,40);putMeta({nick:v});if(store.fam&&store.user)updateFamName();UI.render();toast(v?'حُفظ الاسم':'سيُستخدم اسم حساب جوجل');return}
    if(k==='pushon'){try{if(await pushEnable())toast(push.data?.pub?'فُعّلت على هذا الجهاز':'سُجّل طلبك. لن تصل حتى تُربط خدمة الإرسال.')}catch(x){toast('تعذر التفعيل: '+(x.code||x.message||''))}UI.render();return}
    if(k==='pushoff'){await pushDisable();UI.render();toast('أُوقفت على هذا الجهاز');return}
    if(k==='pushtest'){await pushTest();toast('أُرسل الطلب. أغلق التطبيق الآن وانتظر دقيقتين.');return}
    if(k==='ppfollow'){followDialog(person(a.dataset.v)?.name);return}
    if(k==='logout'){confirmBox('تسجيل الخروج؟','تبقى بياناتك محفوظة في حسابك، وتظهر عند الدخول مرة أخرى.','خروج',()=>pushLogout().finally(()=>logout()));return}
    if(k==='wipe'){const m=modal({title:'حذف كل البيانات',body:`<p style="margin:0">تُحذف كل المشاريع والمهام والملاحظات في حسابك من كل أجهزتك، ولا يمكن التراجع.${store.fam?' مهام مساحة العائلة المشتركة لا تُحذف لأنها تخص كل أعضائها.':''}</p><div class="btns"><button class="btn sm" data-bk>${ic('save')}تنزيل نسخة احتياطية أولاً</button></div><p style="margin:0">اكتب <b>احذف</b> للتأكيد.</p><input class="inp" id="wipeIn">`,foot:`<button class="btn del" data-y>حذف نهائي</button><button class="btn" data-n>إلغاء</button>`});
      m.querySelector('[data-bk]').onclick=()=>saveBackup();
      m.querySelector('[data-n]').onclick=()=>m.close();m.querySelector('[data-y]').onclick=async()=>{if(m.querySelector('#wipeIn').value.trim()!=='احذف'){toast('اكتب كلمة احذف');return}m.close();try{await wipeAll();toast('حُذفت كل البيانات');location.hash='home';UI.render()}catch(x){toast(x.code==='offline'?'الحذف يحتاج اتصالاً بالإنترنت':'تعذر الحذف: '+(x.code||''))}};return}
    if(k==='export'){saveBackup();return}
    if(k==='csv'){const rows=[['العنوان','النطاق','الحالة','الأولوية','الاستحقاق','الوقت','المسؤول','أُنشئت','أُنجزت','الوصف']];for(const t of allTasks())if(!t.deleted)rows.push([t.title,scopeText(t)[2],L(isDone(t)?'done':t.status||'new'),PRI(pri(t)),t.due||'',t.time||'',person(t.owner)?.name||'',t.createdAt?ymd(new Date(t.createdAt)):'',t.doneAt?ymd(new Date(t.doneAt)):'',(t.notes||'').replace(/\n/g,' ')]);
      const csv='﻿'+rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\n');const a2=document.createElement('a');a2.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a2.download='mahami-tasks-'+today()+'.csv';a2.click();toast('صُدّرت المهام');return}
    if(k==='copy'){try{await navigator.clipboard.writeText(JSON.stringify(exportData()));toast('نُسخت البيانات')}catch(x){toast('تعذر النسخ في هذا المتصفح')}return}
    if(k==='delsample'){for(const t of allTasks())if(t.sample)hardDrop('t',t.id);for(const p of projects(true))if(p.sample)hardDrop('p',p.id);UI.render();toast('حُذفت الأمثلة التوضيحية');return}
  });
  el.querySelector('#pplNew')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();el.querySelector('[data-sa="ppadd"]').click()}});
}
const stripI=o=>{const r={};for(const k in o)if(k[0]!=='_')r[k]=o[k];return r};
export function saveBackup(){const blob=new Blob([JSON.stringify(exportData(),null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mahami-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);putMeta({bkAt:Date.now()});UI.render();toast('نُزّلت النسخة الاحتياطية')}
function exportData(){const m=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,stripI(v)]));return{app:'mahami',v:2,at:new Date().toISOString(),p:m(S.p),t:m(S.t),n:m(S.n),meta:{labels:S.meta.labels||{},people:S.meta.people||[],filters:S.meta.filters||[],dash:S.meta.dash||null,nick:S.meta.nick||'',defRem:S.meta.defRem!==false}}}

/* =================== نوافذ عامة =================== */
export function projectDialog(p){
  const isNew=!p;const nums=pnums();const nextNum=Math.max(0,...Object.values(nums))+1;
  p=p||{id:nid(),name:'',color:COLORS[projects(true).length%COLORS.length],order:Date.now(),createdAt:Date.now(),num:nextNum,status:'active'};let col=p.color;
  const m=modal({title:isNew?'مشروع جديد':'تعديل المشروع',wide:true,body:`<label class="fld" style="margin:0"><span class="lb">اسم المشروع</span><input class="inp" id="pName" value="${esc(p.name)}" placeholder="مثلاً: برج الأعمال"></label>
<div class="grid2"><label class="fld" style="margin:0"><span class="lb">رقم المشروع (بعد # في الإضافة)</span><input class="inp" id="pNum" type="number" inputmode="numeric" min="1" value="${isNew?nextNum:nums[p.id]}"></label>
<label class="fld" style="margin:0"><span class="lb">الحالة</span><select class="inp" id="pStat">${Object.entries(PSTAT).map(([k,x])=>`<option value="${k}" ${(p.status||'active')===k?'selected':''}>${x}</option>`).join('')}</select></label>
<label class="fld" style="margin:0"><span class="lb">تاريخ البداية</span><input class="inp" type="date" id="pStart" value="${esc(p.start||'')}"></label>
<label class="fld" style="margin:0"><span class="lb">تاريخ النهاية</span><input class="inp" type="date" id="pEnd" value="${esc(p.end||'')}"></label></div>
<span class="note" id="pErr" style="color:var(--bad)"></span>
<label class="fld" style="margin:0"><span class="lb">الوصف</span><textarea class="inp" id="pDesc" rows="3" placeholder="الموقع، المالك، ملاحظات عامة…">${esc(p.desc||'')}</textarea></label>
<div><span class="lb">اللون</span><div class="sw">${COLORS.map(c=>`<button style="background:${c}" data-c="${c}" class="${c===col?'on':''}" aria-label="لون"></button>`).join('')}<input type="color" id="pCol" value="${/^#[0-9a-f]{6}$/i.test(col)?col:'#2563c9'}" aria-label="لون مخصص" title="لون مخصص"></div></div>`,
  foot:`<button class="btn pri" data-save>حفظ</button>${isNew?'':`<button class="btn" data-arc>${p.archived?'إلغاء الأرشفة':'أرشفة'}</button><button class="btn del" data-del>حذف</button>`}`});
  const nm=m.querySelector('#pName');
  const setCol=c=>{col=c;m.querySelectorAll('[data-c]').forEach(x=>x.classList.toggle('on',x.dataset.c===c))};
  m.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>setCol(b.dataset.c));m.querySelector('#pCol').oninput=e=>setCol(e.target.value);
  const save=()=>{const n=nm.value.trim();if(!n){nm.focus();return}
    const num=parseInt(nd(m.querySelector('#pNum').value),10);const er=m.querySelector('#pErr');
    if(!(num>0)){er.textContent='اكتب رقماً صحيحاً أكبر من صفر';return}
    const other=Object.values(S.p).find(x=>x.id!==p.id&&pnums()[x.id]===num);if(other){er.textContent='الرقم '+num+' مستخدم لمشروع «'+other.name+'»';return}
    const st=m.querySelector('#pStart').value,en=m.querySelector('#pEnd').value;if(st&&en&&en<st){er.textContent='تاريخ النهاية قبل البداية';return}
    put('p',{...p,name:n,color:col,num,status:m.querySelector('#pStat').value,start:st,end:en,desc:m.querySelector('#pDesc').value.trim()});m.close();if(isNew&&ui.view!=='settings')location.hash='p-'+p.id;else if(isNew)toast('أُضيف «'+n+'»',null,()=>{location.hash='p-'+p.id});else toast('حُفظ المشروع')};
  m.querySelector('[data-save]').onclick=save;nm.onkeydown=e=>{if(e.key==='Enter')save()};
  m.querySelector('[data-arc]')?.addEventListener('click',()=>{put('p',{...p,archived:!p.archived});m.close();toast(p.archived?'أُعيد المشروع':'أُرشف المشروع')});
  m.querySelector('[data-del]')?.addEventListener('click',()=>{m.close();
    const own=allTasks().filter(t=>t.scope==='some'&&(t.pids||[]).length===1&&t.pids[0]===p.id);
    confirmBox('حذف المشروع؟','سيُحذف «'+p.name+'» وتنتقل '+tasksN(own.length)+' خاصة به إلى المحذوفات. المهام العامة تبقى للمشاريع الأخرى. يمكنك التراجع خلال ثوانٍ فقط؛ اختر «أرشفة» إن أردت الاحتفاظ بالمشروع وسجله.','حذف',()=>{
      const shared=allTasks().filter(t=>t.scope==='some'&&(t.pids||[]).includes(p.id)&&!own.includes(t)),bk=clone(S.p[p.id]);
      for(const t of own)edit(t.id,x=>x.deleted=Date.now(),'حُذف مشروع «'+p.name+'»',true);
      for(const t of shared)edit(t.id,x=>{x.pids=x.pids.filter(i=>i!==p.id)},null,true);
      hardDrop('p',p.id);location.hash='home';
      toast('حُذف «'+p.name+'»',()=>{put('p',bk,true);
        for(const t of own)if(S.t[t.id]?.deleted)edit(t.id,x=>{delete x.deleted},'استُعيد المشروع',true);
        for(const t of shared)if(S.t[t.id])edit(t.id,x=>{if(x.scope==='some'&&!x.pids.includes(p.id))x.pids=[...x.pids,p.id]},null,true);
        UI.render();toast('استُعيد المشروع ومهامه')})})});
}
export function importDialog(){
  const m=modal({title:'استيراد بيانات',body:`<p class="note" style="margin:0">اختر ملف نسخة احتياطية، أو الصق النص المنسوخ من «نسخ البيانات».</p><input type="file" accept=".json,application/json" id="impF" class="inp" style="padding:8px">
<textarea class="inp" id="impTx" rows="5" dir="ltr" placeholder="أو الصق هنا"></textarea><span class="note" id="impErr" style="color:var(--bad)"></span>`,foot:`<button class="btn pri" data-go>استيراد</button><button class="btn" data-n>إلغاء</button>`});
  m.querySelector('[data-n]').onclick=()=>m.close();
  m.querySelector('#impF').onchange=async e=>{const f=e.target.files[0];if(f)m.querySelector('#impTx').value=await f.text()};
  m.querySelector('[data-go]').onclick=()=>{
    const er=m.querySelector('#impErr');let j;try{j=JSON.parse(m.querySelector('#impTx').value)}catch(e){er.textContent='النص أو الملف غير صالح.';return}
    if(!j||typeof j.p!=='object'||typeof j.t!=='object'||!j.p||!j.t){er.textContent='لا يحتوي بيانات مهامي.';return}
    const okId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,60}$/.test(x);
    const ps=Object.values(j.p).filter(x=>x&&okId(x.id)&&typeof x.name==='string');
    const ts=Object.values(j.t).filter(x=>x&&okId(x.id)&&typeof x.title==='string');
    const ns=Object.values(j.n||{}).filter(x=>x&&okId(x.id));
    /* مقارنة الملف بما في الحساب: لا يُستبدل عنصر أحدث بنسخة أقدم إلا باختيارك */
    const arr=['steps','links','pids','ppl','log','appr','rem','items','tags','repDays'];
    const prep=(k,x)=>{const o=stripI(x);for(const f of arr)if(f in o&&!Array.isArray(o[f]))delete o[f];if(k==='t')return normTask(o);if(k==='n'){o.html=sanitize(o.html||'');if(o.kind==='list')o.items=o.items||[]}return o};
    const all=[...ps.map(x=>['p',prep('p',x)]),...ts.map(x=>['t',prep('t',x)]),...ns.map(x=>['n',prep('n',x)])];
    const flat=o=>{const{updatedAt,cby,...r}=stripI(o);return JSON.stringify(Object.keys(r).sort().map(q=>[q,r[q]]))};
    const fresh=all.filter(([k,o])=>!S[k][o.id]),diff=all.filter(([k,o])=>S[k][o.id]&&flat(S[k][o.id])!==flat(o));
    const newer=diff.filter(([k,o])=>(S[k][o.id].updatedAt||0)>=(o.updatedAt||0)),older=diff.filter(x=>!newer.includes(x));
    const run=list=>{
      const back=list.map(([k,o])=>[k,o.id,S[k][o.id]?clone(S[k][o.id]):null]);
      for(const[k,o]of list)put(k,o,1);
      const jm=j.meta||{};const pp=[...people()];for(const x of Array.isArray(jm.people)?jm.people:[])if(x&&okId(x.id)&&typeof x.name==='string'&&!pp.some(y=>y.id===x.id))pp.push({id:x.id,name:x.name});
      const labels={...(S.meta.labels||{})};for(const[k,v]of Object.entries(jm.labels||{}))if(DEF_L[k]&&typeof v==='string'&&!labels[k])labels[k]=v;
      const m2={started:true,people:pp,labels};if(!S.meta.filters?.length&&Array.isArray(jm.filters)&&jm.filters.length)m2.filters=jm.filters;if(!S.meta.dash&&jm.dash&&typeof jm.dash==='object')m2.dash=jm.dash;if(!S.meta.nick&&typeof jm.nick==='string'&&jm.nick)m2.nick=jm.nick.slice(0,40);if(S.meta.defRem===undefined&&jm.defRem===false)m2.defRem=false;
      putMeta(m2);m.close();UI.render();
      const c=k=>list.filter(x=>x[0]===k).length;
      toast(list.length?'استُورد '+[c('p')?c('p')+' مشروع':'',c('t')?tasksN(c('t')):'',c('n')?c('n')+' ملاحظة':''].filter(Boolean).join(' و'):'كل ما في الملف موجود لديك، ولم يتغير شيء',list.length?()=>{for(const[k,id,o]of back)if(o)put(k,o,1);else if(S[k][id])hardDrop(k,id);UI.render();toast('أُلغي الاستيراد')}:null)};
    if(!newer.length){run([...fresh,...older]);return}
    m.querySelector('.mb-body').innerHTML=`<p style="margin:0">في الملف <b>${fresh.length}</b> عنصر جديد، و<b>${newer.length}</b> عنصر عدّلته لديك بعد تاريخ هذه النسخة.</p><div class="plist" style="max-height:180px">${newer.slice(0,30).map(([k,o])=>{const c=S[k][o.id];return `<div class="prow"><span style="flex:1;min-width:0">${esc(c.title||c.name||'بلا عنوان')}${c.deleted?' <small class="note">(في المحذوفات)</small>':''}</span></div>`}).join('')}</div><p class="note" style="margin:0">ماذا نفعل بهذه العناصر؟</p>`;
    m.querySelector('.mf').innerHTML=`<button class="btn pri" data-keep>أبقِ الأحدث لديّ</button><button class="btn" data-over>استبدلها بما في الملف</button><button class="btn" data-n>إلغاء</button>`;
    m.querySelector('[data-keep]').onclick=()=>run([...fresh,...older]);m.querySelector('[data-over]').onclick=()=>run([...fresh,...diff]);m.querySelector('[data-n]').onclick=()=>m.close();
  };
}
export function syncDialog(){ui.setTab='sync';ui.setOpen=true;ui.setKeep=true;saveUi();location.hash='settings';UI.render()}
export function loginHtml(){
  return `<div class="welcome"><img class="wlogo" src="icon.svg" alt="مهامي"><h2>مهامك ومشاريعك وعائلتك في مكان واحد</h2>
<p>سجّل الدخول بحساب جوجل لتظهر مهامك وملاحظاتك على جوالك وكمبيوترك وتبقى متزامنة، حتى دون إنترنت.</p>
<div class="btns"><button class="btn gbtn" data-act="login"><svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>الدخول بحساب جوجل</button></div>
<p class="note">بياناتك محفوظة في حسابك ولا يستطيع أحد غيرك الاطلاع عليها.</p></div>`;
}
export function welcomeHtml(){
  return `<div class="welcome"><h2>رتّب مهام الشركة والمشاريع والعائلة في مكان واحد</h2>
<p>لكل مهمة نطاق واضح، فتعرف دائماً لمن تتبع وأين تتابعها.</p>
<div class="scopes"><div><b>${ic('co')}${esc(L('company'))}</b><p>مهام إدارية لا تتبع أي مشروع.</p></div><div><b>${ic('stack')}عدة مشاريع</b><p>تكتبها مرة لكل المشاريع أو لمشاريع تختارها، وتنجزها لكل مشروع على حدة أو مرة واحدة.</p></div><div><b>${ic('folder')}مشروع محدد</b><p>مهمة تخص مشروعاً واحداً فقط.</p></div></div>
<div class="btns"><button class="btn pri" data-act="import">استيراد بياناتي</button><button class="btn" data-act="seed">ابدأ بأمثلة توضيحية</button><button class="btn" data-act="blank">ابدأ بصفحة فارغة</button></div>
<p class="note">الأمثلة التوضيحية تُحذف بضغطة من الإعدادات متى شئت.</p></div>`;
}
export function seed(){
  const T=today(),d=n=>addD(T,n),now=Date.now();
  const P=[['برج الأعمال','#2563c9'],['مجمع النخيل السكني','#18865a'],['منصة العملاء الإلكترونية','#7a4fd8'],['معرض الربيع','#dd7a12']].map(([name,color],i)=>({id:nid(),name,color,order:i,num:i+1,createdAt:now+i,status:'active',sample:true}));
  P.forEach(p=>put('p',p,1));const[a,b,c,e]=P.map(p=>p.id);let o=0;
  const T0=x=>{const t={id:nid(),title:'',notes:'',scope:'company',pids:[],mode:'each',done:false,doneP:{},status:'new',waitFor:'',pri:0,pv:2,due:'',time:'',steps:[],order:o++,createdAt:now-864e5*3,log:[{at:now-864e5*3,x:'أُنشئت'}],sample:true,...x};put('t',t,1)};
  T0({title:'اعتماد رواتب الشهر',due:T,time:'11:00',pri:4,rem:[0]});
  T0({title:'تجديد السجل التجاري',due:d(3),pri:3,steps:[{id:'s1',t:'سداد الرسوم',d:true},{id:'s2',t:'تحديث بيانات المفوضين',d:false}]});
  T0({title:'متابعة عرض شركة التأمين الطبي',status:'waiting',waitFor:'شركة التأمين',due:d(2)});
  T0({title:'اجتماع الإدارة الشهري',due:d(6),time:'10:00',type:'appt',rep:'monthly',ser:'smp1'});
  T0({title:'رفع التقرير الشهري لكل مشروع',scope:'all',mode:'each',due:d(2),pri:3,doneP:{[a]:true,[c]:true}});
  T0({title:'زيارة الموقع ومراجعة السلامة',scope:'some',pids:[a,b],mode:'each',due:d(1),time:'08:00'});
  T0({title:'اعتماد عينات الواجهات',scope:'some',pids:[a],due:d(-2),pri:4,sec:'التصميم'});
  T0({title:'استلام المخططات المعدلة من الاستشاري',scope:'some',pids:[a],status:'waiting',waitFor:'الاستشاري',sec:'التصميم'});
  T0({title:'طلب عروض أسعار المصاعد',scope:'some',pids:[a],status:'doing',due:d(4),sec:'المشتريات'});
  T0({title:'توقيع عقد المقاول الفرعي',scope:'some',pids:[b],due:T,time:'13:00',pri:3});
  T0({title:'مراجعة تصاميم الشاشات',scope:'some',pids:[c],status:'doing',steps:[{id:'s1',t:'الرئيسية',d:true},{id:'s2',t:'الدفع',d:false}]});
  T0({title:'حجز جناح المعرض',scope:'some',pids:[e],done:true,status:'done',doneAt:now-864e5*2});
  T0({title:'تجديد اشتراك النادي',scope:'personal',due:d(5)});
  T0({title:'شراء مستلزمات المدرسة',scope:'family',due:d(4)});
  put('n',{id:nid(),title:'أفكار اجتماع المقاولين',html:'<h3>نقاط النقاش</h3><ul class="cl"><li>مراجعة الجدول الزمني</li><li>اعتماد المواد قبل التوريد</li></ul>',kind:'note',scope:'some',pids:[a],tags:['اجتماعات'],pinned:true,createdAt:now,sample:true},1);
  put('n',{id:nid(),title:'مقاضي الأسبوع',kind:'list',items:[{id:'i1',t:'خبز',d:false},{id:'i2',t:'حليب',d:true},{id:'i3',t:'فواكه',d:false}],scope:'family',pids:[],tags:[],createdAt:now,sample:true},1);
  putMeta({started:true});UI.render();
}

/* =================== أحداث الصفحات =================== */
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-act]');if(!a)return;const act=a.dataset.act;
  if(act==='calmode'){ui.calMode=a.dataset.v;saveUi();UI.render();return}
  if(act==='calnav'){calNav(+a.dataset.v);return}
  if(act==='calday'){if(e.target.closest('.ev'))return;if(isPhone()&&(ui.calMode||'month')==='month'){if(ui.calSel===a.dataset.v){ui.calMode='day';ui.calDate=a.dataset.v}else ui.calSel=a.dataset.v;saveUi();UI.render();return}if(ui.calMode==='month'){ui.calMode='day';ui.calDate=a.dataset.v;saveUi();UI.render()}return}
  if(act==='caladd'){addOnDate(a.dataset.v);return}
  if(act==='famtab'){ui.famTab=a.dataset.v;saveUi();UI.render();return}
  if(act==='famcreate'){const n=$('#famName')?.value.trim()||'العائلة';createFamily(n).then(()=>toast('أُنشئت المساحة المشتركة، وتنتقل مهام العائلة إليها')).catch(x=>{toast(x.code==='permission-denied'?'تحتاج نشر قواعد الحماية المحدثة أولاً':'تعذر الإنشاء: '+(x.code||''));store.spacesErr=x.code;UI.render()});return}
  if(act==='faminv'){const i=$('#famEmail');const v=i.value.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)){toast('اكتب بريداً صحيحاً');return}inviteFamily(v).then(()=>{toast('أُرسلت الدعوة إلى '+v);UI.render()}).catch(x=>toast('تعذر: '+(x.code||'')));return}
  if(act==='famuninv'){uninvite(a.dataset.v).then(()=>UI.render());return}
  if(act==='famleave'){confirmBox('مغادرة المساحة؟','لن ترى مهام العائلة المشتركة بعد المغادرة.','مغادرة',()=>leaveFamily().then(()=>toast('غادرت المساحة')));return}
  if(act==='narchived'){const ns=allNotes().filter(n=>n.archived&&!n.deleted);const m=modal({title:'الملاحظات المؤرشفة',body:`<div class="plist" style="max-height:none">${ns.map(n=>`<div class="prow"><span style="flex:1">${esc(n.title||'بلا عنوان')}</span><button class="btn sm" data-un="${esc(n.id)}">استعادة</button></div>`).join('')}</div>`});m.addEventListener('click',ev=>{const b=ev.target.closest('[data-un]');if(b){editN(b.dataset.un,x=>delete x.archived);m.close();toast('استُعيدت الملاحظة')}});return}
  const nid2=ui.view.startsWith('n-')?ui.view.slice(2):null;if(!nid2)return;const n=S.n[nid2];if(!n)return;
  if(act==='npin'){flushNote();editN(nid2,x=>x.pinned=!x.pinned,true);a.classList.toggle('on',!!S.n[nid2].pinned);toast(S.n[nid2].pinned?'ثُبّتت الملاحظة':'أُلغي التثبيت');return}
  if(act==='n2t'){noteToTasks(nid2);return}
  if(act==='ldel'){const iid=a.closest('[data-li]').dataset.li;editN(nid2,x=>x.items=x.items.filter(i=>i.id!==iid));return}
  if(act==='lclear'){editN(nid2,x=>x.items=x.items.filter(i=>!i.d));toast('حُذفت العناصر المشتراة');return}
  if(act==='lreset'){editN(nid2,x=>x.items=x.items.map(i=>({...i,d:false,by:''})));return}
  if(act==='nmenu'){flushNote();popMenu(a,`<button data-m="task">${ic('check')}إنشاء مهمة من الملاحظة</button>${n.kind==='list'?'':`<button data-m="n2t">${ic('cl')}تحويل عناصرها إلى مهام</button>`}<button data-m="dup">${ic('copy')}نسخ</button><button data-m="arch">${ic('archive')}أرشفة</button><hr><button data-m="del" class="del">${ic('trash')}حذف</button>`,m=>{
    if(m==='task'){const t=newTask({title:n.title||'مهمة من ملاحظة',notes:noteText({html:n.html,items:n.items}).trim().slice(0,2000),scope:n.scope,pids:n.pids||[],noteId:n.id});editN(nid2,x=>x.taskId=t.id,true);UI.openDetail(t.id);return}
    if(m==='n2t'){noteToTasks(nid2);return}
    if(m==='dup'){const c=newNote({...clone(n),id:nid(),title:(n.title||'')+' (نسخة)',createdAt:Date.now()});location.hash='n-'+c.id;return}
    if(m==='arch'){editN(nid2,x=>x.archived=Date.now());location.hash='notes';toast('أُرشفت الملاحظة',()=>editN(nid2,x=>delete x.archived));return}
    if(m==='del'){curNote=null;editN(nid2,x=>x.deleted=Date.now());location.hash='notes';toast('نُقلت الملاحظة إلى المحذوفات',()=>editN(nid2,x=>delete x.deleted))}});return}
});
document.addEventListener('input',e=>{if(e.target.id==='nq'){nFilter.q=e.target.value;const p=e.target.selectionStart;UI.render();const i=$('#nq');if(i){i.focus();i.setSelectionRange(p,p)}}});
document.addEventListener('change',e=>{if(e.target.id==='nscope'){nFilter.scope=e.target.value;UI.render()}if(e.target.id==='ntag'){nFilter.tag=e.target.value;UI.render()}});
